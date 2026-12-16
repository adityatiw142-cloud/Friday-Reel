const $=i=>document.getElementById(i),vid=$('vid'),io_=io(),peers={};
let room=location.hash.slice(1),me,myId,st,yt,ready=false,shown,ice,local,joined=false,cameraFacing='user';
let key;try{key=localStorage.getItem('fr')}catch{}
const say=t=>$('status').textContent=t;
const BG_IMAGE_KEY='notmonday-background-image-v1';
function applyBackgroundImage(dataUrl){
  if(dataUrl){document.body.style.backgroundImage=`linear-gradient(#100b20a8,#100b20b8),url(\"${dataUrl}\")`;document.body.style.backgroundSize='cover';document.body.style.backgroundPosition='center';document.body.style.backgroundAttachment='fixed';}
  else{document.body.style.backgroundImage='';}
}
try{const savedBackground=localStorage.getItem(BG_IMAGE_KEY);if(savedBackground)applyBackgroundImage(savedBackground)}catch{}
$('backgroundImage').onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')){say('Choose an image file');return}
  if(file.size>12*1024*1024){say('Choose an image smaller than 12 MB');e.target.value='';return}
  try{
    const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas');
    const scale=Math.min(1,1920/bitmap.width,1080/bitmap.height);canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
    const dataUrl=canvas.toDataURL('image/jpeg',0.78);
    localStorage.setItem(BG_IMAGE_KEY,dataUrl);applyBackgroundImage(dataUrl);say('Your background image has been saved on this device.');
  }catch{say('Could not save that image. Try a smaller image.');}
};
$('clearBackground').onclick=()=>{try{localStorage.removeItem(BG_IMAGE_KEY)}catch{}$('backgroundImage').value='';applyBackgroundImage('');say('Custom background image removed.')};
fetch('/config').then(r=>r.json()).then(c=>ice=c);
if(room){$('enter').textContent='Join room';$('rname').hidden=true}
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
$('enter').onclick=()=>{me=$('name').value.trim()||'Friend';join()};
$('joinRoom').onclick=()=>{
  const raw=$('joinCode').value.trim();if(!raw)return say('Enter a room code or invite link');
  let code=raw;
  try{if(/^https?:\/\//i.test(raw)){const u=new URL(raw);code=u.hash.slice(1)}else if(raw.startsWith('#'))code=raw.slice(1);code=decodeURIComponent(code)}catch{return say('Invalid invite link')}
  if(!/^[A-Za-z0-9_-]{1,100}$/.test(code))return say('Invalid room code or invite link');
  room=code;me=$('name').value.trim()||'Friend';$('rname').hidden=true;$('enter').textContent='Join room';location.hash=code;join();
};
$('joinCode').addEventListener('keydown',e=>{if(e.key==='Enter')$('joinRoom').click()});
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
$('skipIntro').onclick=()=>{
  if(!st)return;
  const duration=st.type==='yt'?(ready?yt.getDuration():0):vid.duration;
  const target=Math.min(expected()+90,Number.isFinite(duration)&&duration>0?duration:expected()+90);
  send({t:target});say('Skipped forward 90 seconds.');
};
let captionsEnabled=false;
$('captions').onclick=()=>{
  captionsEnabled=!captionsEnabled;
  if(st?.type==='yt'&&ready){
    try{if(captionsEnabled)yt.loadModule('captions');else yt.unloadModule('captions')}catch{}
  }else if(vid.textTracks){
    let found=false;for(const track of vid.textTracks){if(track.kind==='captions'||track.kind==='subtitles'){track.mode=captionsEnabled?'showing':'disabled';found=true}}
    if(captionsEnabled&&!found){captionsEnabled=false;say('No captions or subtitle track is available for this video.');}
  }
  $('captions').textContent='Captions: '+(captionsEnabled?'On':'Off');$('captions').setAttribute('aria-pressed',String(captionsEnabled));
};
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
const applyTheme=t=>{
  if(typeof t==='string'){
    document.documentElement.dataset.theme=t;$('theme').value=t;
    const presets={plum:['#1c1140','#2b1b5c','#ffb62e'],ocean:['#061d2b','#0d3348','#4fe0d0'],ember:['#220c10','#44161d','#ff7a59']};
    if(presets[t]){const [bg,card,pop]=presets[t];document.documentElement.style.setProperty('--bg',bg);document.documentElement.style.setProperty('--card',card);document.documentElement.style.setProperty('--pop',pop);$('backgroundColor').value=bg;$('accentColor').value=pop}
  }else if(t&&typeof t==='object'){
    document.documentElement.dataset.theme='custom';$('theme').value='custom';
    document.documentElement.style.setProperty('--bg',t.bg);document.documentElement.style.setProperty('--card',t.card);document.documentElement.style.setProperty('--pop',t.pop);
    $('backgroundColor').value=t.bg;$('accentColor').value=t.pop;
  }
};
const theme=applyTheme;
const sendCustomTheme=()=>{const bg=$('backgroundColor').value,pop=$('accentColor').value;const card=shade(bg);const t={bg,card,pop};applyTheme(t);io_.emit('theme',t)};
function shade(hex){const n=parseInt(hex.slice(1),16);const r=Math.round(((n>>16)&255)*1.24),g=Math.round(((n>>8)&255)*1.24),b=Math.round((n&255)*1.24);return '#'+[r,g,b].map(v=>Math.min(255,v).toString(16).padStart(2,'0')).join('')}
$('theme').onchange=e=>{if(e.target.value==='custom'){sendCustomTheme()}else io_.emit('theme',e.target.value)};
$('accentColor').oninput=()=>sendCustomTheme();$('backgroundColor').oninput=()=>sendCustomTheme();
io_.on('state',set);io_.on('theme',theme);
io_.on('users',list=>{
  const mine=list.find(u=>u.id===myId)?.role;
  document.querySelectorAll('.boss').forEach(e=>e.hidden=mine==='guest');
  $('people').replaceChildren(...list.map(u=>{
    const d=document.createElement('div');d.className='member-row';
    const label=document.createElement('span');label.textContent=`🟢 ${u.name} · ${u.role}${u.call?(u.callMode==='video'?' · in video call':' · in voice call'):''}`;d.append(label);
    if(u.call && u.id!==myId && !local){const b=document.createElement('button');b.type='button';b.className='join-call-btn';b.textContent=u.callMode==='video'?'📹 Join video':'🎙 Join voice';b.onclick=()=>startCall(u.callMode==='video');d.append(b)}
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
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);say('Invite link copied')}catch{say('Copy the link from the address bar')}};
const remoteStreams={};
function tile(i,stream,isLocal=false){
  let wrap=$('tile'+i),v=$('v'+i);
  if(!wrap){wrap=document.createElement('div');wrap.className='call-tile'+(isLocal?' local-tile':'');wrap.id='tile'+i;v=document.createElement('video');v.id='v'+i;v.autoplay=true;v.playsInline=true;const label=document.createElement('span');label.className='tile-label';label.textContent=isLocal?'You':'Participant';wrap.append(v,label);$('cams').append(wrap)}
  if(v.srcObject!==stream)v.srcObject=stream;v.muted=!!isLocal;v.style.transform=isLocal&&cameraFacing==='user'?'scaleX(-1)':'none';return v;
}
function attachRemoteTrack(id,event){
  let stream=event.streams?.[0];
  if(!stream){stream=remoteStreams[id]||new MediaStream();if(!stream.getTracks().some(t=>t.id===event.track.id))stream.addTrack(event.track)}
  remoteStreams[id]=stream;
  if(event.track.kind==='video')tile(id,stream,false);
  if(event.track.kind==='audio'){
    let audio=$('audio'+id);if(!audio){audio=document.createElement('audio');audio.id='audio'+id;audio.autoplay=true;audio.playsInline=true;audio.className='remote-audio';document.body.append(audio)}
    audio.srcObject=stream;const playAudio=()=>audio.play().catch(()=>say('Call connected. If you cannot hear others, tap Enable call audio.'));playAudio();event.track.onunmute=playAudio;
  }
  event.track.onended=()=>{const s=remoteStreams[id];if(s&&!s.getTracks().some(t=>t.readyState==='live'))drop(id)};
}
function peer(i){
  if(peers[i])return peers[i];const p=peers[i]=new RTCPeerConnection(ice);p.queue=[];local.getTracks().forEach(t=>p.addTrack(t,local));
  p.onicecandidate=e=>e.candidate&&io_.emit('signal',{to:i,data:{c:e.candidate}});p.ontrack=e=>attachRemoteTrack(i,e);
  p.onconnectionstatechange=()=>{if(p.connectionState==='failed')say('Call connection failed. Configure TURN_URL, TURN_USER and TURN_PASS on Render for restrictive networks.');if(p.connectionState==='connected')say('Call connected.')};return p;
}
function drop(i){peers[i]?.close();delete peers[i];delete remoteStreams[i];$('tile'+i)?.remove();$('audio'+i)?.remove()}
io_.on('signal',async({from,data})=>{if(!local)return;try{const p=peer(from);if(data.c){if(p.remoteDescription)await p.addIceCandidate(data.c);else p.queue.push(data.c);return}await p.setRemoteDescription(data.d);for(const c of p.queue.splice(0))await p.addIceCandidate(c);if(data.d.type==='offer'){await p.setLocalDescription();io_.emit('signal',{to:from,data:{d:p.localDescription}})}}catch(err){console.error('WebRTC signaling error',err);say('Could not establish the call. Leave and rejoin.') }});
const buttons=on=>{$('videoCall').hidden=$('audioCall').hidden=on;$('hang').hidden=$('mic').hidden=!on;$('cam').hidden=!on||!local?.getVideoTracks().length;$('flipCam').hidden=!on||!local?.getVideoTracks().length;$('mic').textContent='Mute mic';$('cam').textContent='Camera off';$('enableCallAudio').hidden=!on};
async function startCall(withVideo){
  if(local)return say('You are already in a call.');const md=navigator.mediaDevices;if(!md?.getUserMedia)return say('Calls require HTTPS and microphone permissions.');
  try{const audio={echoCancellation:true,noiseSuppression:true,autoGainControl:true};try{local=await md.getUserMedia({audio,video:withVideo?{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:720}}:false})}catch(err){if(!withVideo)throw err;local=await md.getUserMedia({audio,video:false});say('Camera unavailable; joined with microphone only.')}}
  catch(err){local=null;console.error('getUserMedia failed',err);return say(err?.name==='NotAllowedError'?'Allow microphone access in browser settings, then try again.':'Could not access your microphone. Check that it is connected and available.')}
  const track=local.getVideoTracks()[0];if(track){cameraFacing=track.getSettings?.().facingMode||'user';tile(myId,local,true)}buttons(true);
  io_.emit('call',withVideo?'video':'audio',async ids=>{for(const i of ids){try{const p=peer(i);await p.setLocalDescription();io_.emit('signal',{to:i,data:{d:p.localDescription}})}catch(err){console.error('Offer failed',err)}}});
  say(withVideo?'Video call started. Waiting for participants…':'Voice call started. Waiting for participants…');
}
$('videoCall').onclick=()=>startCall(true);$('audioCall').onclick=()=>startCall(false);
async function flipCamera(){
  if(!local)return;const old=local.getVideoTracks()[0];if(!old)return say('No camera is active.');const facing=cameraFacing==='environment'?'user':'environment';
  try{const devices=await navigator.mediaDevices.enumerateDevices(),cams=devices.filter(d=>d.kind==='videoinput'),current=old.getSettings?.().deviceId;const other=cams.find(d=>d.deviceId!==current&&(facing==='environment'?/back|rear|environment/i.test(d.label):/front|user|facetime/i.test(d.label)))||cams.find(d=>d.deviceId!==current);const constraints=other?{deviceId:{exact:other.deviceId}}:{facingMode:{ideal:facing}};const stream=await navigator.mediaDevices.getUserMedia({video:constraints,audio:false});const next=stream.getVideoTracks()[0];if(!next)throw new Error('No replacement camera');await Promise.all(Object.values(peers).flatMap(p=>p.getSenders().filter(s=>s.track?.kind==='video').map(s=>s.replaceTrack(next))));local.removeTrack(old);old.stop();local.addTrack(next);cameraFacing=next.getSettings?.().facingMode||facing;tile(myId,local,true);say(cameraFacing==='environment'?'Rear camera selected.':'Front camera selected.')}
  catch(err){console.error('Camera switch failed',err);say('Could not switch camera. Check camera permissions and device availability.')}
}
$('flipCam').onclick=flipCamera;
function hang(){if(!local)return;Object.keys(peers).forEach(drop);local.getTracks().forEach(t=>t.stop());local=null;$('cams').replaceChildren();document.querySelectorAll('.remote-audio').forEach(a=>a.remove());buttons(false)}
$('hang').onclick=()=>{hang();io_.emit('call',false)};
$('mic').onclick=()=>{const tracks=local?.getAudioTracks()||[];if(!tracks.length)return say('No microphone track is available.');const enabled=!tracks[0].enabled;tracks.forEach(t=>t.enabled=enabled);$('mic').textContent=enabled?'Mute mic':'Unmute mic'};
$('cam').onclick=()=>{const tracks=local?.getVideoTracks()||[];if(!tracks.length)return say('No camera is active.');const enabled=!tracks[0].enabled;tracks.forEach(t=>t.enabled=enabled);$('cam').textContent=enabled?'Camera off':'Camera on'};
$('enableCallAudio').onclick=()=>{document.querySelectorAll('.remote-audio').forEach(a=>a.play().catch(()=>{}));say('Call audio enabled.')};
