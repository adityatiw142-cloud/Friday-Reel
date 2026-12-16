const $=i=>document.getElementById(i),vid=$('vid'),io_=io(),peers={};
let room=location.hash.slice(1),me,myId,st,yt,ready=false,shown,ice,local,joined=false;
let key;try{key=localStorage.getItem('fr')}catch{}
const say=t=>$('status').textContent=t;
fetch('/config').then(r=>r.json()).then(c=>ice=c);
if(room){
  $('enter').textContent='Join Room';
  $('rname').hidden=true;
  $('roomCode').value=room;
}
io_.on('connect_error',()=>say('Cannot reach the server. Check that it is running; retrying…'));
let localId,localUrl,hls,sharedExternal='';
const NETMIRROR_URL='https://netmirror.gg/10/en-in';
function safeWebUrl(raw){try{const u=new URL(raw);return ['http:','https:'].includes(u.protocol)?u.href:null}catch{return null}}
function showExternal(url,by='A room participant'){sharedExternal=url;$('externalUrl').value=url;$('sharedExternal').textContent='Shared by '+by+': '+url;$('openShared').hidden=false;$('copyExternal').hidden=false}
function source(){
  hls?.destroy();hls=null;shown=st.src;
  if(st.type==='local'){
    if(localId===st.src)vid.src=localUrl;
    else{vid.removeAttribute('src');vid.load();say('Choose this file: '+st.src.split('|')[0])}
  }else if(/\.m3u8(\?|$)/i.test(st.src)&&window.Hls?.isSupported()){hls=new Hls();hls.loadSource(st.src);hls.attachMedia(vid)}
  else vid.src=st.src;
}
function join(){
  io_.emit('join',{room,key,name:me,roomName:$('rname').value,password:$('pass').value},r=>{
    if(r.error)return say(r.error);
    ({room,key}=r);myId=r.id;joined=true;if(r.externalUrl)showExternal(r.externalUrl,'Earlier room share');location.hash=room;try{localStorage.setItem('fr',key)}catch{}
    $('lobby').hidden=true;$('left').hidden=$('side').hidden=false;theme(r.theme);set(r.state);say(r.name+' · Connected');$('log').replaceChildren();r.log.forEach(line);
    if(!yt)loadYT();
  });
}
function extractRoomCode(raw){
  const value=String(raw||'').trim();
  if(!value)return '';
  try{
    const u=new URL(value);
    if(u.hash.length>1)return decodeURIComponent(u.hash.slice(1));
    return u.searchParams.get('room')||'';
  }catch{
    try{return decodeURIComponent(value.replace(/^#/,'').trim())}
    catch{return value.replace(/^#/,'').trim()}
  }
}

$('enter').onclick=()=>{
  me=$('name').value.trim()||'Friend';
  join();
};

$('joinRoom').onclick=()=>{
  const code=extractRoomCode($('roomCode').value);
  if(!code)return say('Paste a room code or a valid Friday Reel invite link.');
  room=code;
  me=$('name').value.trim()||'Friend';
  join();
};

$('roomCode').addEventListener('keydown',e=>{
  if(e.key==='Enter')$('joinRoom').click();
});
io_.on('disconnect',()=>{say('Disconnected, reconnecting…');hang()});
io_.on('connect',()=>{if(joined)join()});
function loadYT(){
  yt={};window.onYouTubeIframeAPIReady=()=>{yt=new YT.Player('yt',{width:'100%',height:'100%',playerVars:{controls:0,playsinline:1},events:{onReady:()=>{ready=true;shown=null;yt.setVolume($('vol').value)}}})};
  const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.body.append(s);
}
const expected=()=>st.t+(st.on?(Date.now()-st.got)/1000*(st.rate||1):0);
function set(s){st={...s,got:Date.now()};sync()}
function sync(){
  if(!st)return;
  const file=st.type!=='yt',t=expected();
  vid.hidden=!file;const f=document.querySelector('.screen iframe,#yt');if(f)f.hidden=file;
  if(file){
    if(ready)yt.pauseVideo();
    if(shown!==st.src)source();
    vid.playbackRate=st.rate||1;$('rate').value=st.rate||1;
    if(!vid.getAttribute('src')&&!hls)return;
    if(Math.abs(vid.currentTime-t)>1.5)vid.currentTime=t;
    if(st.on&&vid.paused)vid.play().catch(()=>say('Tap “Start my player”'));
    if(!st.on)vid.pause();
    $('seek').max=vid.duration||0;
  }else{
    vid.pause();if(!ready)return;
    if(shown!==st.src){shown=st.src;yt[st.on?'loadVideoById':'cueVideoById'](st.src,t);return}
    const p=yt.getPlayerState();yt.setPlaybackRate(st.rate||1);$('rate').value=st.rate||1;
    if(st.on&&Math.abs(yt.getCurrentTime()-t)>1.5)yt.seekTo(t,true);
    if(st.on&&p!==1&&p!==3)yt.playVideo();
    if(!st.on&&p===1)yt.pauseVideo();
    $('seek').max=yt.getDuration()||0;
  }
  if(document.activeElement!==$('seek'))$('seek').value=t;
}
setInterval(sync,1000);
vid.onerror=()=>say('This video URL could not be played');
const send=c=>io_.emit('state',{type:st.type,src:st.src,t:expected(),on:st.on,rate:st.rate||1,...c});
$('play').onclick=()=>send({on:true});$('pause').onclick=()=>send({on:false});
$('seek').onchange=e=>send({t:+e.target.value});
$('vol').oninput=e=>{vid.volume=e.target.value/100;if(ready)yt.setVolume(+e.target.value)};
$('unlock').onclick=()=>{shown=null;sync()};
$('load').onclick=()=>{
  const u=$('url').value.trim();
  let parsed;try{parsed=new URL(u)}catch{return say('Paste a complete video or website URL beginning with https:// or http://')}
  if(!['http:','https:'].includes(parsed.protocol))return say('Only http:// and https:// links are supported');
  const m=u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/))([\w-]{11})/);
  if(m){send({type:'yt',src:m[1],t:0,on:false});return}
  if(/\.(mp4|webm|ogg|m3u8)(\?.*)?$/i.test(parsed.pathname+parsed.search)){
    send({type:'file',src:parsed.href,t:0,on:false});return;
  }
  showExternal(parsed.href,'You');io_.emit('external-link',parsed.href);
  say('This is a webpage link, not a direct video file. Shared with the room; open it externally.');
};
$('netmirror').onclick=()=>window.open(NETMIRROR_URL,'_blank','noopener,noreferrer');
$('shareNetmirror').onclick=()=>{showExternal(NETMIRROR_URL,'You');io_.emit('external-link',NETMIRROR_URL);say('NetMirror link shared with the room. Each participant opens it manually.');};
$('shareExternal').onclick=()=>{
  const u=safeWebUrl($('externalUrl').value.trim());
  if(!u)return say('Enter a valid http:// or https:// website URL');
  showExternal(u,'You');io_.emit('external-link',u);say('External website link shared with the room.');
};
$('openShared').onclick=()=>{if(sharedExternal)window.open(sharedExternal,'_blank','noopener,noreferrer')};
$('copyExternal').onclick=async()=>{if(!sharedExternal)return;try{await navigator.clipboard.writeText(sharedExternal);say('Shared website link copied')}catch{say('Copy the shared link from the field')}};
io_.on('external-link',m=>{if(m&&safeWebUrl(m.url)){showExternal(m.url,m.by||'A room participant');say('A website link was shared. Open it when ready.')}});
$('rate').onchange=e=>send({rate:+e.target.value});
$('full').onclick=()=>document.querySelector('.screen').requestFullscreen?.();
$('file').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  localId=f.name+'|'+f.size;localUrl=URL.createObjectURL(f);
  if(st.type==='local'&&st.src===localId){shown=null;sync()}
  else if(!$('load').closest('.boss').hidden)send({type:'local',src:localId,t:0,on:false});
  else say('That file does not match the host’s file');
};
const theme=t=>{document.documentElement.dataset.theme=t;$('theme').value=t};
$('theme').onchange=e=>io_.emit('theme',e.target.value);
io_.on('state',set);io_.on('theme',theme);
io_.on('users',list=>{
  const mine=list.find(u=>u.id===myId)?.role;
  document.querySelectorAll('.boss').forEach(e=>e.hidden=mine==='guest');
  $('people').replaceChildren(...list.map(u=>{
    const d=document.createElement('div');d.textContent=`🟢 ${u.name} · ${u.role}${u.call?' · in call':''} `;
    if(mine==='host'&&u.id!==myId){const b=document.createElement('button');b.textContent=u.role==='mod'?'Remove moderator':'Make moderator';b.onclick=()=>io_.emit('mod',u.id);d.append(b);const h=document.createElement('button');h.textContent='Make host';h.onclick=()=>io_.emit('host',u.id);d.append(h)}
    return d;
  }));
  Object.keys(peers).forEach(i=>{if(!list.some(u=>u.id===i&&u.call))drop(i)});
});
function line(m){const p=document.createElement('p');p.textContent=m.name?m.name+': '+m.text:m.text;$('log').append(p);$('log').scrollTop=1e9}
io_.on('chat',line);
$('msg').onkeydown=e=>{if(e.key==='Enter'){io_.emit('chat',$('msg').value);$('msg').value=''}};
[...$('react').children].forEach(b=>b.onclick=()=>io_.emit('react',b.textContent));
io_.on('react',t=>{const e=document.createElement('span');e.className='fly';e.textContent=t;e.style.left=Math.random()*85+'%';document.body.append(e);setTimeout(()=>e.remove(),2500)});
$('copy').textContent='Copy Room Invite Link';
$('copy').onclick=async()=>{
  if(!room)return say('Create or join a room first.');
  const invite=new URL(location.href);
  invite.hash=room;
  try{
    await navigator.clipboard.writeText(invite.href);
    say('Room invite link copied! Send it to your friends.');
  }catch{
    say('Copy this invite link from your browser address bar: '+invite.href);
  }
};
function tile(i,stream){
  let v=$('v'+i);if(!v){v=document.createElement('video');v.id='v'+i;v.autoplay=v.playsInline=true;$('cams').append(v)}
  v.srcObject=stream;return v;
}
function peer(i){
  if(peers[i])return peers[i];
  const p=peers[i]=new RTCPeerConnection(ice);p.queue=[];
  local.getTracks().forEach(t=>p.addTrack(t,local));
  p.onicecandidate=e=>e.candidate&&io_.emit('signal',{to:i,data:{c:e.candidate}});
  p.ontrack=e=>tile(i,e.streams[0]);
  p.onconnectionstatechange=()=>{if(p.connectionState==='failed')say('A call connection failed. A TURN server may be needed.')};
  return p;
}
function drop(i){peers[i]?.close();delete peers[i];$('v'+i)?.remove()}
io_.on('signal',async({from,data})=>{
  if(!local)return;const p=peer(from);
  if(data.c){p.remoteDescription?await p.addIceCandidate(data.c):p.queue.push(data.c);return}
  await p.setRemoteDescription(data.d);for(const c of p.queue.splice(0))await p.addIceCandidate(c);
  if(data.d.type==='offer'){await p.setLocalDescription();io_.emit('signal',{to:from,data:{d:p.localDescription}})}
});
const buttons=on=>{$('call').hidden=on;$('hang').hidden=$('mic').hidden=$('cam').hidden=!on;$('mic').textContent='Mute mic';$('cam').textContent='Camera off'};
$('call').onclick=async()=>{
  const md=navigator.mediaDevices;if(!md)return say('Calls need an https address');
  try{local=await md.getUserMedia({audio:true,video:true})}catch{try{local=await md.getUserMedia({audio:true})}catch{return say('Allow microphone access to join')}}
  tile(myId,local).muted=true;buttons(true);$('cam').hidden=!local.getVideoTracks().length;
  io_.emit('call',true,async ids=>{for(const i of ids){const p=peer(i);await p.setLocalDescription();io_.emit('signal',{to:i,data:{d:p.localDescription}})}});
};
function hang(){
  if(!local)return;Object.keys(peers).forEach(drop);local.getTracks().forEach(t=>t.stop());local=null;$('cams').replaceChildren();buttons(false);
}
$('hang').onclick=()=>{hang();io_.emit('call',false)};
const flip=(t,b,a,z)=>{t.enabled=!t.enabled;$(b).textContent=t.enabled?a:z};
$('mic').onclick=()=>flip(local.getAudioTracks()[0],'mic','Mute mic','Unmute mic');
$('cam').onclick=()=>flip(local.getVideoTracks()[0],'cam','Camera off','Camera on');
