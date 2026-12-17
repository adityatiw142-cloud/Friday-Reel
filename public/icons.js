(()=>{
const $=id=>document.getElementById(id);
const P={
play:'<path d="M7 4l13 8-13 8z" fill="#000"/>',pause:'<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="#000"/>',
skip:'<path d="M4 5l9 7-9 7zM13 5l7 7-7 7z" fill="#000"/>',cc:'<path d="M3 5h18v14H3zM10 10H7v4h3M17 10h-3v4h3"/>',
full:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',close:'<path d="M6 6l12 12M18 6L6 18"/>',
video:'<path d="M3 7h12v10H3zM15 11l6-4v10l-6-4"/>',phone:'<path d="M5 4h4l2 5-3 2a12 12 0 005 5l2-3 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/>',
flip:'<path d="M4 10a8 8 0 0114-4l2 2M20 3v5h-5M20 14a8 8 0 01-14 4l-2-2M4 21v-5h5"/>',
mic:'<path d="M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3"/>',
micoff:'<path d="M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3M4 3l16 18"/>',
camoff:'<path d="M3 7h12v10H3zM15 11l6-4v10l-6-4M3 3l18 18"/>',
exit:'<path d="M10 4H4v16h6M9 12h12M17 8l4 4-4 4"/>',copy:'<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>',
link:'<path d="M10 14l4-4M8 12l-3 3a3 3 0 004 4l3-3M16 12l3-3a3 3 0 00-4-4l-3 3"/>',
pop:'<path d="M12 5H4v15h15v-8M14 4h6v6M20 4l-9 9"/>',search:'<path d="M4 10a6 6 0 1012 0 6 6 0 10-12 0M15 15l6 6"/>',
chat:'<path d="M4 4h16v12H9l-5 4z"/>',lock:'<path d="M5 11h14v10H5zM8 11V7a4 4 0 018 0v4"/>',
globe:'<path d="M3 12a9 9 0 1018 0 9 9 0 10-18 0M3 12h18M12 3c4 5 4 13 0 18-4-5-4-13 0-18"/>'};
const url=n=>`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`)}")`;
const map={play:'play',pause:'pause',skipIntro:'skip',captions:'cc',unlock:'play',full:'full',exitFull:'close',videoCall:'video',audioCall:'phone',dockJoin:'phone',flipCam:'flip',dockFlip:'flip',mic:'mic',dockMic:'mic',cam:'video',dockCam:'video',hang:'exit',dockLeave:'exit',leaveParty:'exit',popoutCall:'pop',copy:'link',copyCode:'copy',copyExternal:'copy',shareExternal:'link',shareNetmirror:'link',openShared:'pop',netmirror:'pop',load:'play',ytSearchBtn:'search',toChat:'chat',enter:'lock',enterPublic:'globe',joinBtn:'phone'};
const icon=(sel,n)=>`${sel}::before{-webkit-mask-image:${url(n)};mask-image:${url(n)}}`;
const ids=Object.keys(map),all=ids.map(i=>'#'+i+'::before').concat('.fsbar button::before').join();
const style=document.createElement('style');
style.textContent=`${all}{content:'';display:inline-block;width:20px;height:20px;margin-right:8px;vertical-align:-4px;background:currentColor;-webkit-mask:center/contain no-repeat;mask:center/contain no-repeat}
${ids.map(i=>icon('#'+i,map[i])).join('')}${Object.keys(P).map(n=>icon(`.fsbar [data-i="${n}"]`,n)).join('')}
${icon('#mic[data-off]','micoff')}${icon('#dockMic[data-off]','micoff')}${icon('#cam[data-off]','camoff')}${icon('#dockCam[data-off]','camoff')}
#roomBar button,.player button,#callDock button{border:0;background:#ffffff1a;font-weight:700}
#play,#pause,#full{font-size:0}#play::before,#pause::before,#full::before{width:24px;height:24px;margin:0}
#dockMic,#dockCam,#dockFlip,#dockLeave{font-size:0;min-height:44px}#dockMic::before,#dockCam::before,#dockFlip::before,#dockLeave::before{margin:0;width:22px;height:22px}
.fsbar{display:none}
.screen:fullscreen .fsbar,.screen.faux .fsbar{display:flex;gap:6px;position:fixed;top:max(10px,env(safe-area-inset-top));right:10px;z-index:90;transition:opacity .3s}
.screen:fullscreen #exitFull,.screen.faux #exitFull{width:46px;height:46px;padding:0;border:0;border-radius:50%;font-size:0}#exitFull::before{margin:0}
.fsbar.idle{opacity:.35}.fsbar button{width:46px;height:46px;padding:0;border:0;border-radius:50%;background:#000b;color:#fff;font-size:0}
.fsbar button::before{width:24px;height:24px;margin:0}`;
document.head.append(style);
['play','pause','full'].forEach(i=>$(i).setAttribute('aria-label',$(i).textContent));
for(const [i,l] of [['dockMic','Microphone'],['dockCam','Camera'],['dockFlip','Flip camera'],['dockLeave','Leave call']])$(i).setAttribute('aria-label',l);
$('exitFull').textContent='Exit';
const box=document.querySelector('.screen'),bar=document.createElement('div');bar.className='fsbar';box.append(bar);
const items=[['play','play','Play'],['pause','pause','Pause'],['mic','mic','Microphone'],['cam','video','Camera'],['flipCam','flip','Flip camera'],['hang','exit','Leave call']].map(([id,i,label])=>{
  const b=document.createElement('button');b.type='button';b.dataset.i=i;b.setAttribute('aria-label',label);b.onclick=()=>{$(id).click();setTimeout(sync,50)};bar.append(b);return{id,i,b}});
function sync(){
  for(const [id,re] of [['mic',/unmute/i],['dockMic',/unmute/i],['cam',/camera on/i],['dockCam',/camera on/i]])$(id).toggleAttribute('data-off',re.test($(id).textContent));
  for(const {id,i,b} of items){const s=$(id);b.hidden=s.hidden;b.disabled=s.disabled;if(s.hasAttribute('data-off'))b.dataset.i=id==='mic'?'micoff':'camoff';else b.dataset.i=i}
}
sync();setInterval(sync,500);
let timer;const wake=()=>{bar.classList.remove('idle');clearTimeout(timer);timer=setTimeout(()=>bar.classList.add('idle'),3000)};
['pointerdown','pointermove','fullscreenchange'].forEach(t=>document.addEventListener(t,wake));wake();
})();
