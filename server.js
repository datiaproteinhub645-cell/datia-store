const express=require('express'),Database=require('better-sqlite3'),bcrypt=require('bcryptjs'),multer=require('multer'),crypto=require('crypto'),fs=require('fs'),path=require('path');
const ROOT=__dirname,DATA=process.env.DATA_DIR||path.join(ROOT,'data'),UP=path.join(DATA,'uploads');
fs.mkdirSync(UP,{recursive:true});
const db=new Database(path.join(DATA,'store.db'));
db.exec(`CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT NOT NULL,category TEXT DEFAULT '',price REAL NOT NULL,stock INTEGER DEFAULT 0,image TEXT DEFAULT '',pinned INTEGER DEFAULT 0,sold INTEGER DEFAULT 0,description TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS bundles(id INTEGER PRIMARY KEY,name TEXT,price REAL,items TEXT,description TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS recipes(id INTEGER PRIMARY KEY,title TEXT,image TEXT DEFAULT '',protein REAL,calories REAL,carbs REAL,fats REAL,servings TEXT DEFAULT '',ingredients TEXT,steps TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,name TEXT,phone TEXT,address TEXT,notes TEXT,items TEXT,total REAL,status TEXT DEFAULT 'New',created TEXT);
CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY,name TEXT,phone TEXT,item TEXT,created TEXT);`);
try{db.exec("ALTER TABLE orders ADD COLUMN reserved TEXT DEFAULT '[]'")}catch{}
db.exec("UPDATE orders SET status='Awaiting WhatsApp' WHERE status='New'");
for(const c of['pkey','ip','email'])try{db.exec(`ALTER TABLE orders ADD COLUMN ${c} TEXT`)}catch{}
db.exec("CREATE TABLE IF NOT EXISTS blocked(pkey TEXT PRIMARY KEY,note TEXT,created TEXT)");
const norm10=p=>String(p).replace(/\D/g,'').slice(-10);
const isBlocked=k=>!!db.prepare('SELECT 1 FROM blocked WHERE pkey=?').get(k);
const J=JSON.stringify,P=s=>{try{return JSON.parse(s)}catch{return[]}};
const kget=(k,d='')=>{const r=db.prepare('SELECT v FROM kv WHERE k=?').get(k);return r?r.v:d};
const kset=(k,v)=>db.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k,String(v));
const err=(res,m,c=400)=>res.status(c).json({error:m});
const num=v=>{v=Number(v);return Number.isFinite(v)&&v>=0?v:null};
const str=(v,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
const money=n=>Math.round(n*100)/100;
if(!kget('pw')){const pw=process.env.ADMIN_PASSWORD||crypto.randomBytes(6).toString('hex');kset('pw',bcrypt.hashSync(pw,10));console.log('\n*** FIRST ADMIN PASSWORD: '+pw+'  (change it in Admin > Settings) ***\n')}
function cleanProduct(p){const e=[];if(!p||typeof p!=='object')return{e:['not an object']};
const name=str(p.name,120),price=num(p.price),stock=Number.isInteger(+p.stock)&&+p.stock>=0&&p.stock!==''&&p.stock!==null?+p.stock:null;
if(!name)e.push('name is required');if(price===null||p.price==='')e.push('price must be a number 0 or more');if(stock===null)e.push('stock must be a whole number 0 or more');
return{e,v:{name,price,stock,category:str(p.category,60),image:str(p.image,500),description:str(p.description,500),pinned:p.bestseller||p.pinned?1:0}}}
function runImport(list,dry){const errors=[],rows=[];
if(!Array.isArray(list)||!list.length||list.length>2000)return{errors:['The file must contain a "products" list with 1 to 2000 items.'],rows};
list.forEach((p,i)=>{const r=cleanProduct(p);r.e.length?errors.push(`Item ${i+1}${p&&p.name?` (${p.name})`:''}: ${r.e.join('; ')}`):rows.push(r.v)});
if(!dry&&!errors.length)db.transaction(()=>rows.forEach(v=>{const ex=db.prepare('SELECT id FROM products WHERE lower(name)=lower(?)').get(v.name);
if(ex)db.prepare('UPDATE products SET category=@category,price=@price,stock=@stock,image=@image,description=@description,pinned=@pinned WHERE id=@id').run({...v,id:ex.id});
else db.prepare('INSERT INTO products(name,category,price,stock,image,description,pinned) VALUES(@name,@category,@price,@stock,@image,@description,@pinned)').run(v)}))();
return{errors,rows}}
if(!kget('seeded')&&!db.prepare('SELECT 1 FROM products').get()){
const sd=require('./sample-data.json'),r=runImport(require('./public/products.json').products,false);if(r.errors.length)console.log(r.errors);
sd.bundles.forEach(b=>db.prepare('INSERT INTO bundles(name,price,items,description) VALUES(?,?,?,?)').run(b.name,b.price,J(b.items),b.description));
sd.recipes.forEach(x=>db.prepare('INSERT INTO recipes(title,protein,calories,carbs,fats,servings,ingredients,steps) VALUES(?,?,?,?,?,?,?,?)').run(x.title,x.protein,x.calories,x.carbs,x.fats,x.servings,J(x.ingredients),J(x.steps)));kset('seeded',1)}
const settings=()=>({name:kget('name','Your Store Name'),whatsapp:kget('whatsapp'),threshold:+kget('threshold',5),currency:kget('currency','₹'),logo:kget('logo')||(fs.existsSync(path.join(ROOT,'public/logo.png'))?'/logo.png':''),v:kget('logov','0'),maxPerPhone:+kget('maxPerPhone',3),maxPerIp:+kget('maxPerIp',5),pins:kget('pins').split(',').filter(Boolean)});
const wa=m=>{const n=kget('whatsapp').replace(/\D/g,'');return n?`https://wa.me/${n}?text=${encodeURIComponent(m)}`:''};
const app=express();app.set('trust proxy',1);app.use(express.json({limit:'2mb'}));
app.use('/uploads',express.static(UP,{setHeaders:r=>r.setHeader('Content-Security-Policy',"script-src 'none'")}));
app.use(express.static(path.join(ROOT,'public')));
app.get('/admin',(q,r)=>r.sendFile(path.join(ROOT,'public/admin.html')));
/* ---------- public API ---------- */
app.get('/api/store',(q,r)=>{const s=settings();delete s.whatsapp;delete s.maxPerPhone;delete s.maxPerIp;s.pins=s.pins.length>0;s.otp=OTP_ON;r.json(s)});
const pub=(p,t)=>({id:p.id,name:p.name,category:p.category,price:p.price,image:p.image,description:p.description,inStock:p.stock>0,low:p.stock>0&&p.stock<=t?p.stock:null});
app.get('/api/products',(q,r)=>{const t=settings().threshold,all=db.prepare('SELECT * FROM products ORDER BY name').all();
const best=all.filter(p=>p.stock>0&&(p.pinned||p.sold>0)).sort((a,b)=>b.pinned-a.pinned||b.sold-a.sold).slice(0,8).map(p=>p.id);r.json({products:all.map(p=>pub(p,t)),best})});
app.get('/api/bundles',(q,r)=>r.json(db.prepare('SELECT * FROM bundles ORDER BY id').all().map(b=>{
const items=P(b.items).map(i=>{const p=db.prepare('SELECT * FROM products WHERE id=?').get(i.id);return p&&{id:p.id,name:p.name,price:p.price,qty:i.qty,ok:p.stock>=i.qty}}).filter(Boolean);
const full=items.reduce((s,i)=>s+i.price*i.qty,0);return{id:b.id,name:b.name,description:b.description,price:b.price,items,full,savings:Math.max(0,full-b.price),available:items.length>0&&items.every(i=>i.ok)}})));
const rec=x=>({...x,ingredients:P(x.ingredients),steps:P(x.steps)});
app.get('/api/recipes',(q,r)=>r.json(db.prepare('SELECT * FROM recipes ORDER BY id DESC').all().map(rec)));
const PH=/^\+?[\d\s-]{7,16}$/;
const OTP_ON=!!process.env.SMTP_HOST||process.env.EMAIL_OTP==='1';
const EM=/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
const otps=new Map(),toks=new Map(),hits=new Map(),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
setInterval(()=>{const n=Date.now();for(const m of[otps,toks])for(const[k,v]of m)if(v.exp<n)m.delete(k)},6e4).unref();
let mailer;
async function sendMail(to,subject,text){const e=process.env;if(!e.SMTP_HOST){console.log(`[EMAIL OTP DEV MODE - no SMTP set] to ${to}: ${text}`);return}
mailer=mailer||require('nodemailer').createTransport({host:e.SMTP_HOST,port:+(e.SMTP_PORT||587),secure:e.SMTP_PORT==='465',auth:{user:e.SMTP_USER,pass:e.SMTP_PASS}});
await mailer.sendMail({from:e.SMTP_FROM||e.SMTP_USER,to,subject,text})}
app.post('/api/otp/send',async(req,res)=>{const email=str((req.body||{}).email,100).toLowerCase();if(!EM.test(email))return err(res,'Enter a valid email address');
const now=Date.now(),h=(hits.get(email)||[]).filter(x=>x>now-36e5),ik='ip'+req.ip,ih=(hits.get(ik)||[]).filter(x=>x>now-36e5);
if(h.length&&now-h[h.length-1]<45e3)return err(res,'Please wait a moment before requesting another code',429);
if(h.length>=5||ih.length>=20)return err(res,'Too many requests. Try again later.',429);
const code=String(crypto.randomInt(0,1e6)).padStart(6,'0'),nm=settings().name;
try{await sendMail(email,`${code} is your ${nm} verification code`,`${code} is your ${nm} order verification code. It is valid for 5 minutes. If you did not ask for it, ignore this email.`)}catch(e){console.error(e.message);return err(res,'Could not send the email. Check the address and try again.',502)}
hits.set(email,[...h,now]);hits.set(ik,[...ih,now]);otps.set(email,{h:sha(code),exp:now+3e5,left:5});res.json({ok:1})});
app.post('/api/otp/verify',(req,res)=>{const b=req.body||{},n=str(b.email,100).toLowerCase(),o=otps.get(n);
if(!o||o.exp<Date.now())return err(res,'Code expired. Request a new one.');
if(--o.left<0){otps.delete(n);return err(res,'Too many wrong attempts. Request a new code.')}
if(sha(String(b.code||'').trim())!==o.h)return err(res,'Wrong code');
otps.delete(n);const t=crypto.randomBytes(16).toString('hex');toks.set(t,{n,exp:Date.now()+6e5});res.json({token:t})});
const otpOk=(email,t)=>{if(!OTP_ON)return true;const k=toks.get(String(t));return !!k&&k.n===String(email).toLowerCase()&&k.exp>Date.now()};
app.post('/api/orders',(req,res)=>{const b=req.body||{},name=str(b.name,80),phone=str(b.phone,20),notes=str(b.notes,300),pin=str(b.pin,6),email=str(b.email,100).toLowerCase(),pkey=norm10(phone);let address=str(b.address,300);
if(name.length<2)return err(res,'Enter your name');if(!PH.test(phone))return err(res,'Enter a valid phone number');if(address.length<5)return err(res,'Enter your delivery address');
const st=settings();
if(st.pins.length){if(!/^\d{6}$/.test(pin))return err(res,'Enter your 6-digit pin code');if(!st.pins.some(p=>pin.startsWith(p)))return err(res,"Sorry, we don't deliver to that pin code yet");address+=', PIN '+pin}
if(isBlocked(pkey))return err(res,"We can't take this order right now. Please contact us on WhatsApp.");
const day=new Date(Date.now()-864e5).toISOString(),cnt=(col,v)=>db.prepare(`SELECT COUNT(*) c FROM orders WHERE ${col}=? AND created>? AND status!='Cancelled'`).get(v,day).c;
if(st.maxPerPhone&&cnt('pkey',pkey)>=st.maxPerPhone)return err(res,'You have reached the daily order limit. Please contact us on WhatsApp.');
if(st.maxPerIp&&cnt('ip',req.ip)>=st.maxPerIp)return err(res,'Too many orders from this device today. Please contact us on WhatsApp.');
if(OTP_ON&&!EM.test(email))return err(res,'Enter a valid email address');
if(!otpOk(email,b.token))return err(res,'Please verify your email with the code first');
if(!Array.isArray(b.items)||!b.items.length||b.items.length>50)return err(res,'Your cart is empty');
try{const out=db.transaction(()=>{const need=new Map(),lines=[];let total=0;
for(const it of b.items){const qty=Number(it.qty),id=Number(it.id);if(!Number.isInteger(qty)||qty<1||qty>50||!Number.isInteger(id))throw new Error('Invalid cart item');
if(it.type==='b'){const bd=db.prepare('SELECT * FROM bundles WHERE id=?').get(id);if(!bd)throw new Error('A bundle is no longer available');for(const i of P(bd.items))need.set(i.id,(need.get(i.id)||0)+i.qty*qty);lines.push({name:bd.name+' (bundle)',qty,price:bd.price});total+=bd.price*qty}
else{const p=db.prepare('SELECT * FROM products WHERE id=?').get(id);if(!p)throw new Error('A product is no longer available');need.set(id,(need.get(id)||0)+qty);lines.push({name:p.name,qty,price:p.price});total+=p.price*qty}}
for(const [id,q] of need){const p=db.prepare('SELECT * FROM products WHERE id=?').get(id);if(!p||p.stock<=0)throw new Error(`${p?p.name:'An item'} is out of stock`);if(p.stock<q)throw new Error(`Only ${p.stock} of ${p.name} available`)}
for(const [id,q] of need)db.prepare('UPDATE products SET stock=stock-?,sold=sold+? WHERE id=?').run(q,q,id);
total=money(total);const id=db.prepare('INSERT INTO orders(name,phone,address,notes,items,total,created,status,reserved,pkey,ip,email) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(name,phone,address,notes,J(lines),total,new Date().toISOString(),'Awaiting WhatsApp',J([...need]),pkey,req.ip,email).lastInsertRowid;
return{id,total,lines}})();
toks.delete(String(b.token));
const s=settings(),c=s.currency;
const msg=`*New order from ${s.name}*\nOrder ID: #${out.id}\n\nName: ${name}\nPhone: ${phone}\nAddress: ${address}\n`+(notes?`Notes: ${notes}\n`:'')+`\nItems:\n${out.lines.map(l=>`- ${l.name} x${l.qty} = ${c}${money(l.price*l.qty)}`).join('\n')}\n\n*Total: ${c}${out.total}*`;
res.json({id:out.id,wa:wa(msg)})}catch(e){err(res,e.message)}});
app.post('/api/requests',(req,res)=>{const b=req.body||{},name=str(b.name,80),phone=str(b.phone,20),item=str(b.item,200);
if(name.length<2||!PH.test(phone)||item.length<2)return err(res,'Please enter your name, a valid phone number and the item you want');
db.prepare('INSERT INTO requests(name,phone,item,created) VALUES(?,?,?,?)').run(name,phone,item,new Date().toISOString());
res.json({wa:wa(`*Item request - ${settings().name}*\nName: ${name}\nPhone: ${phone}\nItem wanted: ${item}`)})});
/* ---------- admin auth ---------- */
const sess=new Map(),tries=new Map();
const sid=req=>((req.headers.cookie||'').split(/;\s*/).find(c=>c.startsWith('sid='))||'').slice(4);
app.post('/api/admin/login',(req,res)=>{const t=tries.get(req.ip)||{n:0,r:0};if(Date.now()>t.r)Object.assign(t,{n:0,r:Date.now()+9e5});
if(t.n>=8)return err(res,'Too many attempts. Try again in 15 minutes.',429);
if(!bcrypt.compareSync(String((req.body||{}).password||''),kget('pw'))){t.n++;tries.set(req.ip,t);return err(res,'Wrong password',401)}
const id=crypto.randomBytes(24).toString('hex');sess.set(id,Date.now()+432e5);
res.setHeader('Set-Cookie',`sid=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`+(process.env.NODE_ENV==='production'?'; Secure':''));res.json({ok:1})});
app.use('/api/admin',(req,res,next)=>{const s=sess.get(sid(req));if(s&&s>Date.now()){sess.set(sid(req),Date.now()+432e5);return next()}err(res,'Please log in',401)});
app.post('/api/admin/logout',(q,r)=>{sess.delete(sid(q));r.setHeader('Set-Cookie','sid=; Max-Age=0; Path=/');r.json({ok:1})});
app.post('/api/admin/password',(q,r)=>{const b=q.body||{};if(!bcrypt.compareSync(String(b.cur||''),kget('pw')))return err(r,'Current password is wrong');
if(String(b.nw||'').length<8)return err(r,'New password must be at least 8 characters');kset('pw',bcrypt.hashSync(String(b.nw),10));sess.clear();r.json({ok:1})});
/* ---------- uploads & settings ---------- */
const TY={'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp','image/svg+xml':'.svg'};
const up=multer({storage:multer.diskStorage({destination:UP,filename:(q,f,cb)=>cb(null,Date.now()+'-'+crypto.randomBytes(3).toString('hex')+TY[f.mimetype])}),limits:{fileSize:3e6},fileFilter:(q,f,cb)=>cb(null,!!TY[f.mimetype])});
const BADF='Upload a PNG, JPG, WebP or SVG image (max 3 MB)';
app.post('/api/admin/upload',up.single('file'),(q,r)=>q.file?r.json({url:'/uploads/'+q.file.filename}):err(r,BADF));
app.post('/api/admin/logo',up.single('file'),(q,r)=>{if(!q.file)return err(r,BADF);kset('logo','/uploads/'+q.file.filename);kset('logov',Date.now());r.json({ok:1})});
app.delete('/api/admin/logo',(q,r)=>{kset('logo','');kset('logov',Date.now());r.json({ok:1})});
app.get('/api/admin/settings',(q,r)=>{const s=settings();s.whatsapp=s.whatsapp?'+'+s.whatsapp:'';s.pins=s.pins.join(', ');r.json(s)});
app.put('/api/admin/settings',(q,r)=>{const b=q.body||{},name=str(b.name,60),w=String(b.whatsapp||'').replace(/[\s()-]/g,'').replace(/^\+/,''),th=Number(b.threshold);
if(!name)return err(r,'Store name is required');if(w&&!/^\d{7,15}$/.test(w))return err(r,'WhatsApp number must include the country code, e.g. +919876543210');
if(!Number.isInteger(th)||th<0)return err(r,'Low-stock threshold must be a whole number');
const mp=Number(b.maxPerPhone),mi=Number(b.maxPerIp),pins=String(b.pins||'').split(/[\s,]+/).filter(Boolean);
if(!Number.isInteger(mp)||mp<0||!Number.isInteger(mi)||mi<0)return err(r,'Order limits must be whole numbers (0 means no limit)');
if(pins.some(p=>!/^\d{3,6}$/.test(p)))return err(r,'Pin codes must be 3 to 6 digits, separated by commas');
kset('name',name);kset('whatsapp',w);kset('threshold',th);kset('currency',str(b.currency,4)||'₹');kset('maxPerPhone',mp);kset('maxPerIp',mi);kset('pins',pins.join(','));r.json({ok:1})});
/* ---------- products ---------- */
app.get('/api/admin/products',(q,r)=>r.json(db.prepare('SELECT * FROM products ORDER BY name').all()));
app.post('/api/admin/products/import',(q,r)=>r.json(runImport((q.body||{}).products,q.query.dry==='1')));
app.post('/api/admin/products',(q,r)=>{const c=cleanProduct(q.body);if(c.e.length)return err(r,c.e.join('; '));
r.json({id:db.prepare('INSERT INTO products(name,category,price,stock,image,description,pinned) VALUES(@name,@category,@price,@stock,@image,@description,@pinned)').run(c.v).lastInsertRowid})});
app.put('/api/admin/products/:id/stock',(q,r)=>{const s=Number((q.body||{}).stock);if(!Number.isInteger(s)||s<0)return err(r,'Stock must be a whole number 0 or more');
db.prepare('UPDATE products SET stock=? WHERE id=?').run(s,+q.params.id);r.json({ok:1})});
app.put('/api/admin/products/:id',(q,r)=>{const c=cleanProduct(q.body);if(c.e.length)return err(r,c.e.join('; '));
db.prepare('UPDATE products SET name=@name,category=@category,price=@price,stock=@stock,image=@image,description=@description,pinned=@pinned WHERE id=@id').run({...c.v,id:+q.params.id});r.json({ok:1})});
app.delete('/api/admin/products/:id',(q,r)=>{const id=+q.params.id;if(db.prepare('SELECT items FROM bundles').all().some(b=>P(b.items).some(i=>i.id===id)))return err(r,'This product is used in a bundle. Remove it from the bundle first.');
db.prepare('DELETE FROM products WHERE id=?').run(id);r.json({ok:1})});
/* ---------- orders & requests ---------- */
const ST=['Awaiting WhatsApp','Confirmed','Delivered','Cancelled'];
function setStatus(id,s){db.transaction(()=>{const o=db.prepare('SELECT * FROM orders WHERE id=?').get(id);if(!o)throw new Error('Order not found');if(o.status===s)return;const res=P(o.reserved);
if(s==='Cancelled')for(const[p,q] of res)db.prepare('UPDATE products SET stock=stock+?,sold=MAX(sold-?,0) WHERE id=?').run(q,q,p);
if(o.status==='Cancelled'){for(const[p,q] of res){const x=db.prepare('SELECT name,stock FROM products WHERE id=?').get(p);if(x&&x.stock<q)throw new Error('Not enough stock of '+x.name+' to reopen this order')}
for(const[p,q] of res)db.prepare('UPDATE products SET stock=stock-?,sold=sold+? WHERE id=?').run(q,q,p)}
db.prepare('UPDATE orders SET status=? WHERE id=?').run(s,id)})()}
const HOLD=+(process.env.ORDER_HOLD_MINUTES||240);
setInterval(()=>{if(!HOLD)return;try{for(const o of db.prepare("SELECT id FROM orders WHERE status='Awaiting WhatsApp' AND created<?").all(new Date(Date.now()-HOLD*6e4).toISOString()))setStatus(o.id,'Cancelled')}catch(e){console.error(e.message)}},6e4).unref();
app.get('/api/admin/orders',(q,r)=>r.json(db.prepare('SELECT * FROM orders ORDER BY id DESC').all().map(o=>({...o,items:P(o.items)}))));
app.put('/api/admin/orders/:id',(q,r)=>{const s=(q.body||{}).status;if(!ST.includes(s))return err(r,'Invalid status');try{setStatus(+q.params.id,s);r.json({ok:1})}catch(e){err(r,e.message)}});
app.get('/api/admin/blocked',(q,r)=>r.json(db.prepare('SELECT * FROM blocked ORDER BY created DESC').all()));
app.post('/api/admin/blocked',(q,r)=>{const b=q.body||{},k=norm10(b.phone||'');if(k.length<7)return err(r,'Enter a valid phone number');db.prepare('INSERT OR REPLACE INTO blocked VALUES(?,?,?)').run(k,str(b.note,100),new Date().toISOString());r.json({ok:1})});
app.delete('/api/admin/blocked/:k',(q,r)=>{db.prepare('DELETE FROM blocked WHERE pkey=?').run(q.params.k);r.json({ok:1})});
app.get('/api/admin/requests',(q,r)=>r.json(db.prepare('SELECT * FROM requests ORDER BY id DESC').all()));
/* ---------- bundles ---------- */
const cleanBundle=b=>{b=b||{};const name=str(b.name,80),price=num(b.price),items=Array.isArray(b.items)?b.items.map(i=>({id:+i.id,qty:+i.qty})):[];
if(!name||price===null||b.price===''||!items.length||items.some(i=>!Number.isInteger(i.qty)||i.qty<1||!db.prepare('SELECT 1 FROM products WHERE id=?').get(i.id)))return null;return[name,price,J(items),str(b.description,300)]};
const BE='Bundle needs a name, a price and at least one valid product with quantity 1 or more';
app.get('/api/admin/bundles',(q,r)=>r.json(db.prepare('SELECT * FROM bundles ORDER BY id').all().map(b=>({...b,items:P(b.items)}))));
app.post('/api/admin/bundles',(q,r)=>{const c=cleanBundle(q.body);if(!c)return err(r,BE);db.prepare('INSERT INTO bundles(name,price,items,description) VALUES(?,?,?,?)').run(...c);r.json({ok:1})});
app.put('/api/admin/bundles/:id',(q,r)=>{const c=cleanBundle(q.body);if(!c)return err(r,BE);db.prepare('UPDATE bundles SET name=?,price=?,items=?,description=? WHERE id=?').run(...c,+q.params.id);r.json({ok:1})});
app.delete('/api/admin/bundles/:id',(q,r)=>{db.prepare('DELETE FROM bundles WHERE id=?').run(+q.params.id);r.json({ok:1})});
/* ---------- recipes ---------- */
const lines=a=>(Array.isArray(a)?a:[]).map(x=>str(String(x),300)).filter(Boolean);
const cleanRecipe=b=>{b=b||{};const title=str(b.title,120),protein=num(b.protein),o=k=>b[k]===''||b[k]==null?null:num(b[k]),ing=lines(b.ingredients),steps=lines(b.steps);
if(!title||protein===null||b.protein===''||!ing.length||!steps.length)return null;return[title,str(b.image,500),protein,o('calories'),o('carbs'),o('fats'),str(b.servings,60),J(ing),J(steps)]};
const RE_='Recipe needs a title, protein (grams), at least one ingredient and at least one step';
app.post('/api/admin/recipes',(q,r)=>{const c=cleanRecipe(q.body);if(!c)return err(r,RE_);db.prepare('INSERT INTO recipes(title,image,protein,calories,carbs,fats,servings,ingredients,steps) VALUES(?,?,?,?,?,?,?,?,?)').run(...c);r.json({ok:1})});
app.put('/api/admin/recipes/:id',(q,r)=>{const c=cleanRecipe(q.body);if(!c)return err(r,RE_);db.prepare('UPDATE recipes SET title=?,image=?,protein=?,calories=?,carbs=?,fats=?,servings=?,ingredients=?,steps=? WHERE id=?').run(...c,+q.params.id);r.json({ok:1})});
app.delete('/api/admin/recipes/:id',(q,r)=>{db.prepare('DELETE FROM recipes WHERE id=?').run(+q.params.id);r.json({ok:1})});
app.use('/api',(q,r)=>err(r,'Not found',404));
app.use((e,q,r,n)=>err(r,e.code==='LIMIT_FILE_SIZE'?BADF:'Invalid request'));
app.listen(process.env.PORT||3000,()=>console.log('Store running on http://localhost:'+(process.env.PORT||3000)));
