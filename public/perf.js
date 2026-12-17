(()=>{
const $=id=>document.getElementById(id),box=document.querySelector('.screen');
const svg=p=>`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${p}</svg>`)}")`;
const PLAY=svg('<path d="M7 4l13 8-13 8z"/>'),PAUSE=svg('<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>');
const css=document.createElement('style');
css.textContent=`#play,#pause,.fsbar [aria-label=Play],.fsbar [aria-label=Pause]{display:none!important}
.pp::before,.flash::before{content:'';display:block;width:26px;height:26px;margin:auto;background:currentColor;-webkit-mask:${PLAY} center/contain no-repeat;mask:${PLAY} center/contain no-repeat}
.pp[data-on]::before,.flash[data-on]::before{-webkit-mask-image:${PAUSE};mask-image:${PAUSE}}
.player .pp{width:64px;border:0;background:var(--pop);color:#21133d}.pp{order:-1;transition:transform .12s}.pp:active{transform:scale(.88)}
.pp.bump::before{animation:bump .3s ease-out}@keyframes bump{from{transform:scale(.3) rotate(-30deg);opacity:0}}
.screen{position:relative}.screen:fullscreen,.screen.faux{position:fixed}
.flash{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px;display:flex;border-radius:50%;background:#000a;color:#fff;pointer-events:none;opacity:0;z-index:85}
.flash::before{width:40px;height:40px}.flash.go{animation:flash .65s ease-out}
@keyframes flash{0%{opacity:1;transform:scale(.6)}100%{opacity:0;transform:scale(1.5)}}
#bgLayer{position:fixed;inset:0;z-index:-1;background:center/cover no-repeat;pointer-events:none;transition:opacity .3s}
.fly{will-change:transform,opacity}`;
document.head.append(css);
// one YouTube-style play/pause button
const make=parent=>{const b=document.createElement('button');b.type='button';b.className='pp';parent.prepend(b);return b};
const buttons=[make($('play').parentNode),make(document.querySelector('.fsbar'))];
const flash=document.createElement('span');flash.className='flash';box.append(flash);
let shown,wait=0;
const restart=(e,c)=>{e.classList.remove(c);void e.offsetWidth;e.classList.add(c)};
function show(on,animate){
  if(on===shown)return;shown=on;
  for(const b of buttons){b.toggleAttribute('data-on',on);b.setAttribute('aria-label',on?'Pause':'Play');if(animate)restart(b,'bump')}
  if(animate){flash.toggleAttribute('data-on',!on);restart(flash,'go')}
}
show(!!st?.on);
for(const b of buttons)b.onclick=()=>{const on=!shown;$(on?'play':'pause').click();show(on,true);wait=Date.now()+1500};
io_.on('state',()=>{wait=0;show(!!st?.on,!$('left').hidden)});
setInterval(()=>{if(Date.now()>wait)show(!!st?.on)},300);
// emojis appear at once, without waiting for the server
const mine={};
const me=()=>currentUsers.find(u=>u.id===myId)?.name;
function fly(emoji,name){
  if(document.querySelectorAll('.fly').length>20)return;
  const e=document.createElement('span'),n=document.createElement('small');e.className='fly';e.textContent=emoji;n.className='emoji-name';n.textContent=name;e.append(n);e.style.left=Math.random()*85+'%';document.body.append(e);setTimeout(()=>e.remove(),2500);
}
for(const b of $('react').children){const emoji=b.textContent.trim();b.onclick=()=>{if(!joined)return;fly(emoji,me()||'You');if(io_.connected){(mine[emoji]||=[]).push(Date.now());io_.emit('react',emoji)}}}
io_.off('react');io_.on('react',r=>{const q=mine[r.emoji]||[];while(q.length&&Date.now()-q[0]>8000)q.shift();if(r.name===me()&&q.length){q.shift();return}fly(r.emoji,r.name)});
// lighter background layer and visible upload status
const layer=document.createElement('div');layer.id='bgLayer';document.body.prepend(layer);
window.applyBackgroundImage=data=>{layer.style.backgroundImage=data?`linear-gradient(#100b20a8,#100b20b8),url("${data}")`:''};
const input=$('backgroundImage'),note=document.createElement('small');input.closest('.card').append(note);
input.addEventListener('change',()=>{if(input.files[0])note.textContent='Uploading picture…';setTimeout(()=>input.value='',0)});
io_.on('background-image',()=>note.textContent='Background updated.');
io_.on('approval-status',r=>note.textContent=r.message);
})();
