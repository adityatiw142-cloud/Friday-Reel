(()=>{
const $=id=>document.getElementById(id);
let visibility='private';
io_.on('join-approved',r=>visibility=r.visibility);
const oldComplete=completeJoin;
completeJoin=r=>{visibility=r.visibility||visibility;oldComplete(r)};
// public rooms: the link carries the code. private rooms: the code is typed by hand
$('copy').onclick=async()=>{
  const link=location.origin+location.pathname+(visibility==='public'?'#join='+room:'');
  try{await navigator.clipboard.writeText(link);say(visibility==='public'?'Public link copied. Friends just open it.':'Link copied. Send the room code separately.')}catch{say(link)}
};
const ICONS=['🦊','🐼','🐯','🐸','🐵','🦁','🐨','🐙'],NAMES=['Fox','Panda','Tiger','Frog','Monkey','Lion','Koala','Octopus'];
const iconFor=n=>{const i=NAMES.findIndex(x=>n.startsWith(x+' '));return ICONS[i>=0?i:[...n].reduce((a,c)=>a+c.codePointAt(0),0)%ICONS.length]};
renderJoinRequests=()=>{
  const box=$('joinRequests'),list=$('joinRequestList');list.replaceChildren();box.hidden=!pendingJoinRequests.size;
  for(const [id,m] of pendingJoinRequests){
    const row=document.createElement('div'),who=document.createElement('span');row.className='join-request';who.textContent=iconFor(m.name)+' '+m.name+' wants to join';row.append(who);
    for(const [label,approve] of [['Accept',true],['Decline',false]]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{io_.emit('join-decision',{id,approve});pendingJoinRequests.delete(id);renderJoinRequests()};row.append(b)}
    list.append(row);
  }
};
if((window.linkCode||'').startsWith('join=')){
  const code=window.linkCode.slice(5),i=Math.floor(Math.random()*NAMES.length);
  let name;try{name=localStorage.getItem('streamco_name')}catch{}
  name||=NAMES[i]+' '+Math.floor(1000+Math.random()*9000);
  try{localStorage.setItem('streamco_name',name)}catch{}
  $('name').value=name;$('joinCode').value=code;lobbyMode(true);say('Asking the host to let you in as '+iconFor(name)+' '+name+'…');enterRoom();
}
// smooth dragging for the floating call box
const dock=$('callDock');
dock.addEventListener('pointerdown',e=>{
  if(e.target.closest('button'))return;e.stopPropagation();e.preventDefault();
  const r=dock.getBoundingClientRect();let dx=0,dy=0,frame=0;
  Object.assign(dock.style,{left:r.left+'px',top:r.top+'px',right:'auto',bottom:'auto',transform:'none'});
  dock.setPointerCapture(e.pointerId);
  const clamp=(v,min,max)=>Math.min(Math.max(v,min),max);
  const move=m=>{dx=clamp(m.clientX-e.clientX,-r.left,innerWidth-r.right);dy=clamp(m.clientY-e.clientY,-r.top,innerHeight-r.bottom);frame||=requestAnimationFrame(()=>{frame=0;dock.style.transform=`translate3d(${dx}px,${dy}px,0)`})};
  const end=()=>{cancelAnimationFrame(frame);Object.assign(dock.style,{left:r.left+dx+'px',top:r.top+dy+'px',transform:'none'});dock.removeEventListener('pointermove',move);dock.removeEventListener('pointerup',end);dock.removeEventListener('pointercancel',end)};
  dock.addEventListener('pointermove',move);dock.addEventListener('pointerup',end);dock.addEventListener('pointercancel',end);
},true);
const css=document.createElement('style');css.textContent='#callDock{backdrop-filter:none;transition:none;cursor:grab;will-change:transform}';document.head.append(css);
})();

function linkOnlyView(){
  if((window.linkCode||'').startsWith('join=')){
    const el=id=>document.getElementById(id),pass=el('joinPass').parentNode;
    const only=on=>{for(const e of [document.querySelector('.tabs'),el('joinCode').parentNode,pass])e.hidden=on};
    only(true);
    new MutationObserver(()=>{if(el('status').textContent.includes('right password')){pass.hidden=false;pass.open=true}}).observe(el('status'),{childList:true});
    el('leaveParty').addEventListener('click',()=>only(false));
    io_.on('room-removed',()=>only(false));
  }
};linkOnlyView();
