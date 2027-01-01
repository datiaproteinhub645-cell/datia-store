/* every fixed shop text. Admin edits them; the shop swaps the words only, so font and size stay */
(()=>{const T=`Fuel your|next level.|Genuine supplements, ready bundles and simple recipes. Order in minutes on WhatsApp.|Shop the stacks|Shop by goal|Recipes|Order again|Share store|Request item|Cart|Home|Shop|Goals|Nutrition|Bestsellers|Bundles|All products|All|Add to cart|Quick add|Choose flavour|Add bundle to cart|Out of stock|Ingredient & macro transparency|Protein calculator|Weight (kg)|Build muscle|Lose fat|Stay fit|Beginner|Calculate|Copy invite link|Supplement facts|Flavours|Reviews|No reviews yet.|Write a review|Share|Close|Your cart|Delivery|Discount code|Apply|Full name|Phone|Delivery address|Notes (optional)|Place Order|Your details are saved on this phone for next time.|Clear|Request an item|Tell us what you need and we will reply on WhatsApp.|Your name|Item you want|Cancel|Send request|Get offers on WhatsApp|New flavours and deals. No spam.|Your phone number|Join|Search products or categories|No products match. Try another word or category.|Can't find it?|Request this item`.split('|');
const key=t=>'tx_'+t.replace(/[^a-z0-9]+/gi,'_');
if(/admin/.test(location.pathname)){
 const add=()=>{const s=document.querySelector('textarea[name=slots]'),f=s?.closest('form');if(!f||f.querySelector('.txed'))return;
  const now=window.dump?.().settings||{},d=document.createElement('details');d.className='txed';d.innerHTML='<summary>Edit website texts</summary><p class="mut">Leave a box empty to keep the original.</p>';
  for(const t of T){const l=document.createElement('label'),i=document.createElement('input');l.textContent=t;i.name=key(t);i.placeholder=t;i.value=now[key(t)]||'';d.append(l,i)}
  s.after(d)};
 new MutationObserver(add).observe(document.documentElement,{childList:true,subtree:true});return}
const map=()=>window.TX||{},sub=base=>{const k=base.trim(),v=T.includes(k)&&String(map()[key(k)]||'').trim();return v?base.replace(k,()=>v):base};
const text=n=>{if(/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode?.nodeName))return;const cur=n.nodeValue,base=n._set===cur?n._o:cur,nv=sub(base);n._o=base;n._set=nv;if(nv!==cur)n.nodeValue=nv};
const ph=e=>{const cur=e.placeholder,base=e._set===cur?e._o:cur,nv=sub(base);e._o=base;e._set=nv;if(nv!==cur)e.placeholder=nv};
const walk=r=>{if(r.nodeType===3)return text(r);if(r.nodeType!==1)return;if(r.placeholder)ph(r);r.querySelectorAll('[placeholder]').forEach(ph);const w=document.createTreeWalker(r,4);while(w.nextNode())text(w.currentNode)};
addEventListener('tx',()=>walk(document.body));
new MutationObserver(ms=>ms.forEach(m=>m.type==='characterData'?text(m.target):m.addedNodes.forEach(walk))).observe(document.documentElement,{childList:true,subtree:true,characterData:true})})();
