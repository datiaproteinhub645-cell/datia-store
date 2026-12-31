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
