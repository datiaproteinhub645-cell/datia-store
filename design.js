/* shimmer until each photo arrives */
for(const ev of ['load','error'])document.addEventListener(ev,e=>{if(e.target.tagName==='IMG')e.target.classList.add('on')},true);
/* admin: everything in one file */
document.addEventListener('click',e=>{if(!e.target.closest('[data-backup]'))return;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({saved:new Date().toISOString(),...window.dump?.()},null,2)],{type:'application/json'}));
 a.download='datia-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});

/* rubber band, resistance and card stretch at the top and bottom of the page */
(()=>{if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
let y0=null,x0=0,edge=0,el=null;const root=document.documentElement;
const atTop=()=>scrollY<=0,atEnd=()=>innerHeight+scrollY>=root.scrollHeight-1;
const release=()=>{y0=null;if(!edge)return;edge=0;root.classList.remove('pulling');el.style.translate='';root.style.removeProperty('--st')};
addEventListener('touchstart',e=>{el=document.querySelector('main');y0=null;
 if(!el||e.touches.length>1||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select'))return;
 x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
addEventListener('touchmove',e=>{if(y0===null)return;if(e.touches.length>1)return release();
 const t=e.touches[0],dy=t.clientY-y0;
 if(!edge){if(Math.abs(t.clientX-x0)>Math.abs(dy)){y0=null;return}
  if(dy>0&&atTop())edge=1;else if(dy<0&&atEnd())edge=-1;else return;y0=t.clientY;root.classList.add('pulling');return}
 const pull=Math.max(0,(t.clientY-y0)*edge);
 /* resistance: the further you pull, the less it moves (limit 96px) */
 const d=96*(1-Math.exp(-pull/220));
 el.style.translate=`0 ${d*edge}px`;root.style.setProperty('--st',1+d/1600);
 if(e.cancelable)e.preventDefault()},{passive:false});
addEventListener('touchend',release);addEventListener('touchcancel',release);
})();

/* admin: weekly backup reminder */
(()=>{if(!/admin/.test(location.pathname))return;const read=()=>{try{return +localStorage.bk||0}catch{return 0}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-backup]');if(b){try{localStorage.bk=Date.now()}catch{}b.textContent='Download all data'}});
const t=setInterval(()=>{const b=document.querySelector('[data-backup]');if(b&&b.offsetHeight){clearInterval(t);if(Date.now()-read()>6048e5)b.textContent='Backup due: download'}},2000)})();

/* shop: endless product list, phone autofill */
addEventListener('DOMContentLoaded',()=>{const list=document.querySelector('#list');if(!list)return;
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);e.target.click()}}),{rootMargin:'600px'});
const watch=()=>{const m=list.querySelector('[data-more]');if(m)io.observe(m)};new MutationObserver(watch).observe(list,{childList:true});watch();
for(const[n,v]of[['name','name'],['phone','tel'],['address','street-address']])document.querySelector(`#co [name=${n}]`)?.setAttribute('autocomplete',v);
document.querySelector('#co [name=phone]')?.setAttribute('inputmode','tel')});

/* shop: search button that opens into a box, on Home and Shop */
addEventListener('DOMContentLoaded',()=>{const q=document.querySelector('#q'),cart=document.querySelector('[data-cart]'),head=cart?.parentElement;if(!q||!head)return;
const w=document.createElement('div');w.className='xs';
w.innerHTML='<input type="search" placeholder="Search products or categories" aria-label="Search" enterkeyhint="search"><button type="button" aria-label="Search" aria-expanded="false"></button>';const ICON='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';w.lastChild.innerHTML=ICON;
if(getComputedStyle(head).position==='static')head.style.position='relative';cart.before(w);const[i,b]=w.children;
const send=v=>{q.value=v;q.dispatchEvent(new Event('input'))};
const set=o=>{w.classList.toggle('open',o);b.innerHTML=o?'✕':ICON;b.setAttribute('aria-expanded',o);if(o)i.focus();else{i.value='';send('')}};
b.onclick=()=>set(!w.classList.contains('open'));
i.oninput=()=>{if(i.value&&location.hash!=='#shop')location.hash='shop';send(i.value)};
i.onkeydown=e=>{if(e.key==='Escape')set(false);if(e.key==='Enter')i.blur()};
const view=()=>{const show=['','#','#home','#shop'].includes(location.hash);w.hidden=!show;if(!show&&w.classList.contains('open'))set(false)};
q.addEventListener('input',()=>document.body.classList.toggle('searching',!!q.value.trim()));addEventListener('hashchange',view);view()});

/* shop: life. cards rise in once, product flies to cart, cart bumps */
(()=>{const list=document.querySelector('#list');if(!list||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
const seen=new Set(),ease='cubic-bezier(.22,1.2,.36,1)';
const io=new IntersectionObserver(es=>es.filter(e=>e.isIntersecting).forEach((e,n)=>{io.unobserve(e.target);e.target.animate([{opacity:0,translate:'0 32px'},{opacity:1,translate:'0 0'}],{duration:500,delay:Math.min(n,5)*80,easing:ease,fill:'backwards'})}),{threshold:.1});
const watch=()=>document.querySelectorAll('main .card').forEach(c=>{const b=c.querySelector('[data-add],[data-quick]'),id=(c.closest('[id]')?.id||'')+(b?.dataset.add||b?.dataset.quick||'');if(!seen.has(id)){seen.add(id);io.observe(c)}});
new MutationObserver(watch).observe(document.querySelector('main'),{childList:true,subtree:true});watch();
document.addEventListener('click',e=>{const b=e.target.closest('[data-add],[data-quick]'),img=b?.closest('.card,.hcard,#gbox')?.querySelector('img'),cart=document.querySelector('[data-cart]');if(!img||!cart||b.disabled||b.textContent.includes('flavour'))return;
 const a=img.getBoundingClientRect(),z=cart.getBoundingClientRect(),f=img.cloneNode();f.removeAttribute('id');f.removeAttribute('data-g');f.className='fly';
 f.style.cssText=`left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;(b.closest('dialog')||document.body).append(f);
 f.animate([{transform:'none',opacity:1},{transform:`translate(${z.left+z.width/2-a.left-a.width/2}px,${z.top+z.height/2-a.top-a.height/2}px) scale(.1) rotate(20deg)`,opacity:.4}],{duration:650,easing:'cubic-bezier(.5,-.2,.7,1)'}).onfinish=()=>f.remove()},true);
const cc=document.querySelector('[data-cc]');if(cc)new MutationObserver(()=>cc.closest('[data-cart]').animate([{scale:1},{scale:1.25},{scale:.95},{scale:1}],{duration:450,delay:550})).observe(cc,{childList:true,characterData:true,subtree:true})})();

/* home: photo banner, new photo every 7 seconds with a reveal */
(()=>{const head=document.querySelector('[data-cart]')?.parentElement;if(!head||!document.querySelector('#list'))return;
const box=document.createElement('div');box.className='slides';box.hidden=true;head.after(box);
let L=[],n=0,timer,key='';
const home=()=>['','#','#home'].includes(location.hash);
const src=u=>u.replace(/(res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d)/,'$1f_auto,q_auto,c_limit,w_1200/');
const dots=()=>box.querySelectorAll('i').forEach((d,i)=>d.classList.toggle('on',i===n));
const go=i=>{const im=new Image;im.alt='';im.onload=()=>{n=i;box.insertBefore(im,box.querySelector('nav'));dots();
  const done=()=>box.querySelectorAll('img').forEach(x=>x!==im&&x.compareDocumentPosition(im)&4&&x.remove());
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return done();
  im.animate([{clipPath:'circle(0% at 85% 85%)',scale:1.15},{clipPath:'circle(150% at 85% 85%)',scale:1}],{duration:1100,easing:'cubic-bezier(.65,0,.25,1)'}).onfinish=done};im.src=src(L[i])};
const play=()=>{clearInterval(timer);if(L.length>1)timer=setInterval(()=>{if(!document.hidden&&home())go((n+1)%L.length)},7000)};
const view=()=>{box.hidden=!home()||!L.length};
addEventListener('tx',()=>{const raw=String(window.TX?.slides||'');if(raw===key)return;key=raw;L=raw.split('\n').map(x=>x.trim()).filter(x=>/^(https:\/\/|data:image\/)\S+$/.test(x));n=0;
 box.innerHTML='<nav></nav>';L.forEach((_,i)=>{const d=document.createElement('i');d.onclick=()=>{go(i);play()};if(L.length>1)box.firstChild.append(d)});if(L.length){go(0);play()}view()});
addEventListener('hashchange',view)})();
