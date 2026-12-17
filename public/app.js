const $=i=>document.getElementById(i),vid=$('vid'),io_=io(),peers={};
let callPipWindow=null;const callCamsNode=$('cams');const callNode=id=>(callPipWindow?.document?.getElementById(id))||document.getElementById(id);
const fromLink=location.hash.length>1;window.linkCode=location.hash.slice(1);if(fromLink)history.replaceState(null,'',location.pathname);
let room='',me,myId,st,yt,ready=false,shown,ice,local,joined=false,cameraFacing='user';
let key;try{key=localStorage.getItem('fr')}catch{}
const say=t=>$('status').textContent=t;
function applyBackgroundImage(dataUrl){
  if(dataUrl){document.body.style.backgroundImage=`linear-gradient(#100b20a8,#100b20b8),url("${dataUrl}")`;document.body.style.backgroundSize='cover';document.body.style.backgroundPosition='center';document.body.style.backgroundAttachment='fixed';}
  else{document.body.style.backgroundImage='';}
}
async function encodeBackground(file){
  const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas');
  const scale=Math.min(1,1280/bitmap.width,800/bitmap.height);canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d',{alpha:false}).drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
  let quality=.72,data=canvas.toDataURL('image/jpeg',quality);
  while(data.length>350_000&&quality>.35){quality=Math.max(.35,quality-.08);data=canvas.toDataURL('image/jpeg',quality)}
  if(data.length>1_200_000)throw new Error('Image too large after compression');return data;
}
$('backgroundImage').onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')){say('Choose an image file');return}
  if(file.size>12*1024*1024){say('Choose an image smaller than 12 MB');e.target.value='';return}
  try{const data=await encodeBackground(file);if(!joined)return say('Join a room before changing the shared background.');io_.emit('background-request',{data});}
  catch{say('Could not prepare that image. Try a smaller image.');}
};
$('clearBackground').onclick=()=>{if(!joined)return say('Join a room first.');io_.emit('background-request',{data:''});};
io_.on('background-image',m=>{if(m?.data!==undefined){applyBackgroundImage(m.data);say('Shared background updated by '+(m.by||'the host')+'.')}});
io_.on('approval-status',m=>{if(m?.message)say(m.message)});
let pendingApproval=null;
io_.on('approval-request',m=>{if(!m||m.kind!=='background')return;pendingApproval=m;$('approvalText').textContent=m.name+' wants to change the shared background. Approving makes it visible to everyone in this party.';$('approvalPanel').classList.add('open')});
$('approveRequest').onclick=()=>{if(!pendingApproval)return;io_.emit('background-decision',{id:pendingApproval.id,approve:true,data:pendingApproval.data});pendingApproval=null;$('approvalPanel').classList.remove('open')};
$('rejectRequest').onclick=()=>{if(!pendingApproval)return;io_.emit('background-decision',{id:pendingApproval.id,approve:false});pendingApproval=null;$('approvalPanel').classList.remove('open')};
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
function saveRecentParty(info){try{const items=JSON.parse(localStorage.getItem('notmonday_recent')||'[]');const next=[{code:info.room,name:info.name||'Movie night',joinedAt:Date.now()},...items.filter(x=>x.code!==info.room)].slice(0,8);localStorage.setItem('notmonday_recent',JSON.stringify(next));renderRecentParties()}catch{}}
function renderRecentParties(){const root=$('recentParties');if(!root)return;root.replaceChildren();let items=[];try{items=JSON.parse(localStorage.getItem('notmonday_recent')||'[]')}catch{}if(!items.length){root.textContent='Parties you join will appear here.';return}items.forEach(item=>{const row=document.createElement('div');row.className='party-item';const label=document.createElement('span');label.textContent=item.name||'Movie night';const btn=document.createElement('button');btn.textContent='Rejoin';btn.onclick=()=>{$('joinCode').value=item.code;enterRoom()};row.append(label,btn);root.append(row)})}
function renderActiveParties(items){const root=$('activeParties');if(!root)return;root.replaceChildren();if(!items?.length){root.textContent='No active public parties right now.';return}items.forEach(item=>{const row=document.createElement('div');row.className='party-item';const label=document.createElement('span');label.textContent=`${item.name} · ${item.count} online`;const btn=document.createElement('button');btn.textContent='Join';btn.onclick=()=>{$('joinCode').value=item.code;enterRoom()};row.append(label,btn);root.append(row)})}
io_.on('lobby-rooms',renderActiveParties);function refreshLobby(){io_.emit('lobby-list');renderRecentParties()}
function completeJoin(r){
  if(r.error)return say(r.error);
  ({room,key}=r);myId=r.id;joined=true;$('partyCode').textContent='Party code: '+r.room;saveRecentParty({room:r.room,name:r.name});$('homeParties').hidden=true;if(r.externalUrl)showExternal(r.externalUrl,'Earlier room share');applyBackgroundImage(r.backgroundImage||'');try{localStorage.setItem('fr',key)}catch{}
  $('lobby').hidden=true;$('homeParties').hidden=true;$('left').hidden=$('side').hidden=false;theme(r.theme);if(r.backgroundImage)applyBackgroundImage(r.backgroundImage);set(r.state);say(r.name+' · Connected');$('log').replaceChildren();r.log.forEach(line);
  if(!yt)loadYT();
}
let visibility='private';
const invited=room;
function lobbyMode(joining){$('startPanel').hidden=joining;$('joinPanel').hidden=!joining;$('tabStart').setAttribute('aria-pressed',!joining);$('tabJoin').setAttribute('aria-pressed',joining)}
function join(){
  io_.emit('join',{room,key,name:me,roomName:$('rname').value,customCode:$('customCode').value.trim(),visibility,password:$('joinPanel').hidden?$('pass').value:$('joinPass').value,resume:!!window.resuming},r=>{
    if(r.error)return say(r.error);
    if(r.pending){say(r.message||'Waiting for the host to approve your request…');return;}
    completeJoin(r);
  });
}
io_.on('join-approved',completeJoin);
io_.on('join-denied',m=>say(m?.message||'The host declined your request.'));
function enterRoom(){
  me=$('name').value.trim()||'Friend';
  const raw=$('joinCode').value.trim();
  if(!raw)room=invited&&location.hash.slice(1)===invited?invited:'';
  if(raw){
    let code=raw;
    try{if(/^https?:\/\//i.test(raw)){const u=new URL(raw);code=u.hash.slice(1)}else if(raw.startsWith('#'))code=raw.slice(1);code=decodeURIComponent(code)}catch{return say('Invalid invite link')}
    if(!/^[A-Za-z0-9_-]{1,100}$/.test(code))return say('Invalid room code or invite link');
    room=code;join();return;
  }
  join();
}
// STREAMCO MOBILE JOIN UPDATE
$('enter').onclick=()=>{visibility='private';$('joinCode').value='';enterRoom()};
$('enterPublic').onclick=()=>{visibility='public';$('joinCode').value='';enterRoom()};
$('copyCode').onclick=async()=>{try{await navigator.clipboard.writeText(room);say('Room code copied: '+room)}catch{say('Your room code is '+room)}};
lobbyMode(fromLink);
$('tabStart').onclick=()=>{$('joinCode').value='';lobbyMode(false)};
$('tabJoin').onclick=()=>lobbyMode(true);
$('joinBtn').onclick=()=>$('joinCode').value.trim()?enterRoom():say('Enter the room code your host gave you.');
for(const i of ['rname','customCode','pass'])$(i).addEventListener('keydown',e=>{if(e.key==='Enter')$('enter').click()});


refreshLobby();
io_.on('connect',refreshLobby);
$('joinCode').addEventListener('keydown',e=>{if(e.key==='Enter')enterRoom()});

const pendingJoinRequests=new Map();
io_.on('join-request',m=>{if(!m?.id)return;pendingJoinRequests.set(m.id,m);renderJoinRequests()});
function renderJoinRequests(){const box=$('joinRequests'),root=$('joinRequestList');if(!box||!root)return;root.replaceChildren();box.hidden=!pendingJoinRequests.size;for(const [id,m] of pendingJoinRequests){const row=document.createElement('div');row.className='join-request';const name=document.createElement('span');name.textContent=m.name+' wants to join';const yes=document.createElement('button');yes.textContent='Accept';yes.onclick=()=>{io_.emit('join-decision',{id,approve:true});pendingJoinRequests.delete(id);renderJoinRequests()};const no=document.createElement('button');no.textContent='Decline';no.onclick=()=>{io_.emit('join-decision',{id,approve:false});pendingJoinRequests.delete(id);renderJoinRequests()};row.append(name,yes,no);root.append(row)}}
io_.on('room-removed',m=>{hang();joined=false;$('left').hidden=$('side').hidden=true;$('lobby').hidden=false;$('homeParties').hidden=false;location.hash='';say(m?.banned?'You have been banned from this room.':'You were removed from this room.');refreshLobby()});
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
  const file=['file','local'].includes(st.type),web=st.type==='web',t=expected();
  vid.hidden=!file;const f=document.querySelector('.screen iframe,#yt');if(f)f.hidden=file||web;
  let webFrame=$('webFrame');
  if(web){vid.pause();if(ready)yt.pauseVideo();if(!webFrame){webFrame=document.createElement('iframe');webFrame.id='webFrame';webFrame.title='Shared external website';webFrame.allow='autoplay; fullscreen; picture-in-picture';webFrame.referrerPolicy='no-referrer';webFrame.style.cssText='width:100%;height:100%;border:0';document.querySelector('.screen').append(webFrame);}webFrame.hidden=false;if(webFrame.src!==st.src)webFrame.src=st.src;$('play').disabled=$('pause').disabled=$('seek').disabled=$('rate').disabled=true;$('status').textContent='Embedded website shared. Playback controls depend on the website; cross-origin players do not expose remote play/pause/seek controls.';return;}else{if(webFrame)webFrame.hidden=true;$('play').disabled=$('pause').disabled=$('seek').disabled=$('rate').disabled=false;}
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
$('ytSearchBtn').onclick=async()=>{
  const q=$('ytSearch').value.trim();if(!q)return say('Enter a title or keyword to search YouTube.');
  $('ytSearchBtn').disabled=true;$('ytSearchBtn').textContent='Searching…';$('ytResults').replaceChildren();
  try{const res=await fetch('/api/youtube-search?q='+encodeURIComponent(q));const data=await res.json();if(!res.ok)throw new Error(data.error||'YouTube search failed');
    if(!data.items?.length){$('ytResults').textContent='No videos found.';return;}
    data.items.forEach(item=>{const b=document.createElement('button');b.type='button';b.className='yt-result';const img=document.createElement('img');img.src=item.thumbnail;img.alt='';const title=document.createElement('strong');title.textContent=item.title;const channel=document.createElement('small');channel.textContent=item.channel;b.append(img,title,channel);b.onclick=()=>{send({type:'yt',src:item.id,t:0,on:false});$('ytResults').replaceChildren();say('Selected: '+item.title)};$('ytResults').append(b)});
  }catch(e){say(e.message||'YouTube search unavailable. Configure YOUTUBE_API_KEY on Render.')}finally{$('ytSearchBtn').disabled=false;$('ytSearchBtn').textContent='Search YouTube'}
};$('ytSearch').addEventListener('keydown',e=>{if(e.key==='Enter')$('ytSearchBtn').click()});
$('load').onclick=()=>{
  const u=$('url').value.trim();let parsed;try{parsed=new URL(u)}catch{return say('Paste a complete direct video URL beginning with https:// or http://')}
  if(!['http:','https:'].includes(parsed.protocol))return say('Only http:// and https:// links are supported');
  if(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/))([\w-]{11})/.test(u)){const m=u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/))([\w-]{11})/);send({type:'yt',src:m[1],t:0,on:false});return}
  if(/\.(mp4|webm|ogg|m3u8|mov|m4v)(\?.*)?$/i.test(parsed.pathname+parsed.search)){send({type:'file',src:parsed.href,t:0,on:false});return;}
  showExternal(parsed.href,'You');io_.emit('external-link',parsed.href);say('Shared webpage requested. Embedding depends on provider permissions.');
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
  else if(currentUsers.find(u=>u.id===myId)?.role!=='guest')send({type:'local',src:localId,t:0,on:false});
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
let currentUsers=[];
function initials(name){return String(name||'Friend').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'F'}
function renderOnline(list){
  currentUsers=list;$('onlineBar').hidden=!joined;$('onlineAvatars').replaceChildren();
  list.slice(0,5).forEach(u=>{const a=document.createElement('span');a.className='avatar';a.textContent=initials(u.name);a.title=u.name;$('onlineAvatars').append(a)});
  $('onlineCount').textContent=list.length+(list.length===1?' online':' online');
  $('dockPeople').replaceChildren();list.filter(u=>u.call).slice(0,6).forEach(u=>{const a=document.createElement('span');a.className='dock-avatar';a.dataset.peer=u.id;a.textContent=initials(u.name);a.title=u.name;$('dockPeople').append(a)});
  const active=list.filter(u=>u.call);if(active.length){$('callDock').classList.add('active');$('dockTitle').textContent=(active[0].callMode==='video'?'Video':'Voice')+' group · '+active.length;$('dockJoin').hidden=!!local;$('dockControls').hidden=!local;$('dockJoin').onclick=()=>startCall(active[0].callMode==='video');}else if(!local)$('callDock').classList.remove('active');
}
io_.on('users',list=>{
  renderOnline(list);
  const mine=list.find(u=>u.id===myId)?.role;
  document.querySelectorAll('.boss').forEach(e=>e.hidden=false);
  $('people').replaceChildren(...list.map(u=>{
    const d=document.createElement('div');d.className='member-row';
    const label=document.createElement('span');label.textContent=`🟢 ${u.name} · ${u.role}${u.call?(u.callMode==='video'?' · in video call':' · in voice call'):''}`;d.append(label);
    const flags=document.createElement('span');flags.className='media-flags';if(u.call&&u.micMuted){const m=document.createElement('span');m.className='media-flag';m.textContent='🔇';m.title='Microphone muted';flags.append(m)}if(u.call&&u.hasCamera&&u.cameraOff){const c=document.createElement('span');c.className='media-flag';c.textContent='📷̸';c.title='Camera off';flags.append(c)}if(flags.childNodes.length)d.append(flags);
    if(u.call && u.id!==myId && !local){const b=document.createElement('button');b.type='button';b.className='join-call-btn';b.textContent='Join '+(u.callMode==='video'?'video':'voice')+' group';b.onclick=()=>startCall(u.callMode==='video');d.append(b)}
    if(mine==='host'&&u.id!==myId){const k=document.createElement('button');k.textContent='Kick';k.onclick=()=>{if(confirm('Remove '+u.name+' from this room?'))io_.emit('kick',u.id)};d.append(k);const b=document.createElement('button');b.textContent='Ban';b.onclick=()=>{if(confirm('Ban '+u.name+' from rejoining this room?'))io_.emit('ban',u.id)};d.append(b);const mod=document.createElement('button');mod.textContent=u.role==='mod'?'Remove moderator':'Make moderator';mod.onclick=()=>io_.emit('mod',u.id);d.append(mod);const hst=document.createElement('button');hst.textContent='Make host';hst.onclick=()=>io_.emit('host',u.id);d.append(hst)}
    return d;
  }));
  Object.keys(peers).forEach(i=>{if(!list.some(u=>u.id===i&&u.call))drop(i)});
});
function line(m){const p=document.createElement('p');if(m.type==='activity')p.className='activity';p.textContent=m.name?m.name+': '+m.text:m.text;$('log').append(p);$('log').scrollTop=1e9}
io_.on('chat',line);
$('msg').onkeydown=e=>{if(e.key==='Enter'){io_.emit('chat',$('msg').value);$('msg').value=''}};
[...$('react').children].forEach(b=>b.onclick=()=>io_.emit('react',b.textContent));
io_.on('react',t=>{const e=document.createElement('span');e.className='fly';e.textContent=t?.emoji||t;const n=document.createElement('small');n.className='emoji-name';n.textContent=t?.name||'';e.append(n);e.style.left=Math.random()*85+'%';document.body.append(e);setTimeout(()=>e.remove(),2500)});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);say('Link copied. Send the room code separately.')}catch{say('Copy the link from the address bar')}};
const remoteStreams={};
function speakerColor(id){let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return `hsl(${h%360} 95% 62%)`}
function watchSpeaking(id,stream){try{const ctx=new (window.AudioContext||window.webkitAudioContext)();const analyser=ctx.createAnalyser();analyser.fftSize=256;ctx.createMediaStreamSource(stream).connect(analyser);const data=new Uint8Array(analyser.frequencyBinCount);const el=()=>callNode('tile'+id);const tick=()=>{if(!stream.getAudioTracks().some(t=>t.readyState==='live')){ctx.close();return}analyser.getByteFrequencyData(data);const avg=data.reduce((a,b)=>a+b,0)/data.length;if(el())el().classList.toggle('speaking',avg>17);const avatar=document.querySelector(`.dock-avatar[data-peer=\"${id}\"]`);if(avatar)avatar.classList.toggle('speaking',avg>17);requestAnimationFrame(tick)};tick()}catch(e){console.debug('Speaking indicator unavailable',e)}}
function tile(i,stream,isLocal=false){
  let wrap=callNode('tile'+i),v=callNode('v'+i);
  if(!wrap){wrap=document.createElement('div');wrap.className='call-tile'+(isLocal?' local-tile':'');wrap.id='tile'+i;v=document.createElement('video');v.id='v'+i;v.autoplay=true;v.playsInline=true;const label=document.createElement('span');label.className='tile-label';label.textContent=isLocal?'You':(currentUsers.find(u=>u.id===i)?.name||'Participant');wrap.style.setProperty('--speaker',speakerColor(i));wrap.append(v,label);callCamsNode.append(wrap);makeDraggable(wrap,label)}
  if(v.srcObject!==stream)v.srcObject=stream;v.muted=!!isLocal;v.style.transform=isLocal&&cameraFacing==='user'?'scaleX(-1)':'none';return v;
}
function attachRemoteTrack(id,event){
  let stream=event.streams?.[0];
  if(!stream){stream=remoteStreams[id]||new MediaStream();if(!stream.getTracks().some(t=>t.id===event.track.id))stream.addTrack(event.track)}
  remoteStreams[id]=stream;
  if(event.track.kind==='audio'&&!stream.__nmMeter){stream.__nmMeter=true;watchSpeaking(id,stream)}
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
function drop(i){peers[i]?.close();delete peers[i];delete remoteStreams[i];callNode('tile'+i)?.remove();$('audio'+i)?.remove()}
io_.on('signal',async({from,data})=>{if(!local)return;try{const p=peer(from);if(data.c){if(p.remoteDescription)await p.addIceCandidate(data.c);else p.queue.push(data.c);return}await p.setRemoteDescription(data.d);for(const c of p.queue.splice(0))await p.addIceCandidate(c);if(data.d.type==='offer'){await p.setLocalDescription();io_.emit('signal',{to:from,data:{d:p.localDescription}})}}catch(err){console.error('WebRTC signaling error',err);say('Could not establish the call. Leave and rejoin.') }});
const buttons=on=>{$('callDock').classList.toggle('active',on);$('dockJoin').hidden=true;$('dockControls').hidden=!on;$('dockCam').hidden=!on||!local?.getVideoTracks().length;$('dockFlip').hidden=!on||!local?.getVideoTracks().length;$('videoCall').hidden=$('audioCall').hidden=on;$('hang').hidden=$('mic').hidden=!on;$('cam').hidden=!on||!local?.getVideoTracks().length;$('flipCam').hidden=!on||!local?.getVideoTracks().length;$('mic').textContent='Mute mic';$('cam').textContent='Camera off';$('enableCallAudio').hidden=!on};
async function startCall(withVideo){
  if(local)return say('You are already in a call.');const md=navigator.mediaDevices;if(!md?.getUserMedia)return say('Calls require HTTPS and microphone permissions.');
  try{const audio={echoCancellation:true,noiseSuppression:true,autoGainControl:true};try{local=await md.getUserMedia({audio,video:withVideo?{facingMode:{ideal:'user'},width:{ideal:1280},height:{ideal:720}}:false})}catch(err){if(!withVideo)throw err;local=await md.getUserMedia({audio,video:false});say('Camera unavailable; joined with microphone only.')}}
  catch(err){local=null;console.error('getUserMedia failed',err);return say(err?.name==='NotAllowedError'?'Allow microphone access in browser settings, then try again.':'Could not access your microphone. Check that it is connected and available.')}
  watchSpeaking(myId,local);const track=local.getVideoTracks()[0];if(track){cameraFacing=track.getSettings?.().facingMode||'user';tile(myId,local,true)}buttons(true);io_.emit('media-status',{micMuted:false,cameraOff:false,hasCamera:!!track});
  io_.emit('call',withVideo?'video':'audio',async ids=>{if(!Array.isArray(ids)){local.getTracks().forEach(t=>t.stop());local=null;buttons(false);say(ids?.error||'Could not join the active call.');return;}for(const i of ids){try{const p=peer(i);await p.setLocalDescription();io_.emit('signal',{to:i,data:{d:p.localDescription}})}catch(err){console.error('Offer failed',err)}}});
  say(withVideo?'Video call started. Waiting for participants…':'Voice call started. Waiting for participants…');
}
$('videoCall').onclick=()=>startCall(true);$('audioCall').onclick=()=>startCall(false);
let flipping=false;
async function flipCamera(){
  const old=local?.getVideoTracks()[0];if(!old)return say('No camera is active.');if(flipping)return;flipping=true;
  try{
    const md=navigator.mediaDevices,id=old.getSettings?.().deviceId,on=old.enabled;
    const others=(await md.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId!==id);
    if(!others.length)return say('Only one camera found on this device.');
    const want=cameraFacing==='environment'?'user':'environment';
    const match=d=>(want==='environment'?/back|rear|environment/i:/front|user|facetime/i).test(d.label);
    // most phones cannot open two cameras at once, so release the old one first
    old.stop();local.removeTrack(old);
    let next,switched=true;
    for(const video of [{facingMode:{exact:want}},...others.sort((x,y)=>match(y)-match(x)).map(d=>({deviceId:{exact:d.deviceId}}))]){
      try{next=(await md.getUserMedia({video,audio:false})).getVideoTracks()[0];break}catch{}
    }
    if(!next){switched=false;next=(await md.getUserMedia({video:id?{deviceId:{exact:id}}:true,audio:false})).getVideoTracks()[0]}
    if(!local){next.stop();return}
    next.enabled=on;local.addTrack(next);
    await Promise.all(Object.values(peers).flatMap(p=>p.getSenders().filter(s=>s.track?.kind==='video').map(s=>s.replaceTrack(next))));
    if(switched)cameraFacing=next.getSettings?.().facingMode||want;
    const v=tile(myId,local,true);v.srcObject=null;v.srcObject=local;v.play().catch(()=>{});
    say(switched?(cameraFacing==='environment'?'Rear camera on.':'Front camera on.'):'Could not switch camera.');
  }catch{say('Camera could not restart. Leave the call and join again.')}
  finally{flipping=false}
}
$('flipCam').onclick=flipCamera;
function hang(){if(!local)return;Object.keys(peers).forEach(drop);local.getTracks().forEach(t=>t.stop());local=null;callCamsNode.replaceChildren();document.querySelectorAll('.remote-audio').forEach(a=>a.remove());buttons(false)}
$('hang').onclick=()=>{hang();io_.emit('call',false)};
$('mic').onclick=()=>{const tracks=local?.getAudioTracks()||[];if(!tracks.length)return say('No microphone track is available.');const enabled=!tracks[0].enabled;tracks.forEach(t=>t.enabled=enabled);$('mic').textContent=enabled?'Mute mic':'Unmute mic';$('dockMic').textContent=enabled?'Mute':'Unmute';io_.emit('media-status',{micMuted:!enabled,cameraOff:!!(local?.getVideoTracks()[0]&&!local.getVideoTracks()[0].enabled),hasCamera:!!local?.getVideoTracks().length})};
$('cam').onclick=()=>{const tracks=local?.getVideoTracks()||[];if(!tracks.length)return say('No camera is active.');const enabled=!tracks[0].enabled;tracks.forEach(t=>t.enabled=enabled);$('cam').textContent=enabled?'Camera off':'Camera on';$('dockCam').textContent=enabled?'Camera off':'Camera on';io_.emit('media-status',{micMuted:!!(local?.getAudioTracks()[0]&&!local.getAudioTracks()[0].enabled),cameraOff:!enabled,hasCamera:true})};
$('enableCallAudio').onclick=()=>{document.querySelectorAll('.remote-audio').forEach(a=>a.play().catch(()=>{}));say('Call audio enabled.')};
$('leaveParty').onclick=()=>{if(!joined)return;hang();io_.emit('call',false);io_.emit('leave-room');joined=false;room='';$('left').hidden=$('side').hidden=true;$('lobby').hidden=false;$('homeParties').hidden=false;$('onlineBar').hidden=true;location.hash='';applyBackgroundImage('');say('You left the party.');refreshLobby()};
$('dockMic').onclick=()=>$('mic').click();$('dockCam').onclick=()=>$('cam').click();$('dockFlip').onclick=()=>$('flipCam').click();$('dockLeave').onclick=()=>$('hang').click();


// Drag the call panel and participant video tiles; use Document Picture-in-Picture where supported.
function makeDraggable(el,handle=el){if(!el||el.dataset.dragReady)return;el.dataset.dragReady='1';let sx=0,sy=0,left=0,top=0,drag=false;handle.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;drag=true;const r=el.getBoundingClientRect();sx=e.clientX;sy=e.clientY;left=r.left;top=r.top;el.style.right='auto';el.style.bottom='auto';el.style.left=left+'px';el.style.top=top+'px';handle.setPointerCapture?.(e.pointerId)});handle.addEventListener('pointermove',e=>{if(!drag)return;const vw=el.ownerDocument.defaultView?.innerWidth||innerWidth,vh=el.ownerDocument.defaultView?.innerHeight||innerHeight;el.style.left=Math.max(0,Math.min(vw-el.offsetWidth,left+e.clientX-sx))+'px';el.style.top=Math.max(0,Math.min(vh-el.offsetHeight,top+e.clientY-sy))+'px'});handle.addEventListener('pointerup',()=>drag=false);handle.addEventListener('pointercancel',()=>drag=false)}
makeDraggable($('callDock'),$('dockTitle'));makeDraggable($('cams'));
const dragObserver=new MutationObserver(()=>document.querySelectorAll('.call-tile').forEach(t=>makeDraggable(t,t.querySelector('.tile-label')||t)));
dragObserver.observe($('cams'),{childList:true});
$('popoutCall').onclick=async()=>{
  if(!local||!callCamsNode.querySelector('video'))return say('Start a video call first to pop out the participant video window.');
  if(!document.pictureInPictureEnabled&& !('documentPictureInPicture' in window))return say('Picture-in-picture is not supported in this browser. Try Chrome or Edge.');
  try{if('documentPictureInPicture' in window){const pip=await documentPictureInPicture.requestWindow({width:420,height:620});callPipWindow=pip;const style=pip.document.createElement('style');style.textContent='body{margin:0;background:#100b20;color:white;font:14px system-ui}#cams{position:static!important;max-width:100%!important;max-height:none!important;display:flex;flex-direction:column;gap:8px;padding:8px}.call-tile{width:100%!important;max-width:none!important}video{width:100%;height:100%;object-fit:cover}';pip.document.head.append(style);pip.document.body.append(callCamsNode);pip.addEventListener('pagehide',()=>{document.body.append(callCamsNode);callPipWindow=null;callCamsNode.style.right='18px';callCamsNode.style.bottom='18px';callCamsNode.style.left='';callCamsNode.style.top=''});say('Call popped out into a floating window.');}
  else{const v=$('v'+myId);if(v?.requestPictureInPicture)await v.requestPictureInPicture();else say('Start a video call first.');}}catch(e){say('Could not open the floating call window. Check browser permissions.')}};

// Suppress browser long-press selection/copy menus while preserving editable controls.
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea,[contenteditable=\"true\"]'))e.preventDefault()});
document.addEventListener('selectstart',e=>{if(!e.target.closest('input,textarea,[contenteditable=\"true\"]'))e.preventDefault()});
