const express=require('express'),http=require('http'),fs=require('fs'),crypto=require('crypto');
const MAX_BACKGROUND_LENGTH=1_200_000;
const app=express(),server=http.createServer(app),io=require('socket.io')(server,{maxHttpBufferSize:1_300_000});
const FILE=process.env.DATA_FILE||'rooms.json';
let rooms={};try{rooms=JSON.parse(fs.readFileSync(FILE))}catch{}
const pendingJoins=new Map(),gone=new Map();
let saveTimer,writing=Promise.resolve();
const save=()=>{saveTimer||=setTimeout(()=>{saveTimer=null;writing=writing.then(()=>fs.promises.writeFile(FILE,JSON.stringify(rooms))).catch(e=>console.error('save failed',e.message))},1000)};
for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>{try{fs.writeFileSync(FILE,JSON.stringify(rooms))}finally{process.exit(0)}});
const id=()=>crypto.randomBytes(9).toString('base64url');
app.use(express.static(__dirname+'/public'));
app.get('/config',(q,r)=>r.json({iceServers:[{urls:'stun:stun.l.google.com:19302'},...(process.env.TURN_URL?[{urls:process.env.TURN_URL,username:process.env.TURN_USER,credential:process.env.TURN_PASS}]:[])]}));
app.get('/api/youtube-search',async(q,r)=>{try{const key=process.env.YOUTUBE_API_KEY;if(!key)return r.status(503).json({error:'YouTube search is not configured. Add YOUTUBE_API_KEY in Render environment variables.'});const term=String(q.query.q||'').trim().slice(0,100);if(!term)return r.json({items:[]});const url=new URL('https://www.googleapis.com/youtube/v3/search');url.search=new URLSearchParams({part:'snippet',type:'video',maxResults:'12',q:term,key}).toString();const response=await fetch(url);const data=await response.json();if(!response.ok)return r.status(502).json({error:data.error?.message||'YouTube search failed'});r.json({items:(data.items||[]).map(x=>({id:x.id.videoId,title:x.snippet.title,channel:x.snippet.channelTitle,thumbnail:x.snippet.thumbnails?.medium?.url}))});}catch(e){r.status(500).json({error:'YouTube search temporarily unavailable'});}});
const hash=p=>p?crypto.createHash('sha256').update(String(p)).digest('hex'):'';
const users=r=>[...(io.sockets.adapter.rooms.get(r)||[])].map(id=>io.sockets.sockets.get(id)?.data).filter(Boolean).map(({id,name,role,call,callMode,micMuted,cameraOff,hasCamera})=>({id,name,role,call,callMode,micMuted:!!micMuted,cameraOff:!!cameraOff,hasCamera:!!hasCamera}));
const activeRooms=()=>Object.entries(rooms).map(([code,r])=>({code,name:r.name||'Movie night',count:io.sockets.adapter.rooms.get(code)?.size||0,requiresPassword:!!r.pass,visibility:r.visibility})).filter(r=>r.visibility==='public'&&r.count>0&&!r.requiresPassword).sort((a,b)=>b.count-a.count);
const broadcastLobby=()=>io.emit('lobby-rooms',activeRooms());
const now=s=>({...s,t:s.on?s.t+(Date.now()-s.at)/1000*(s.rate||1):s.t});
const validBackground=data=>data===''||(typeof data==='string'&&data.length<=MAX_BACKGROUND_LENGTH&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(data));
io.on('connection',s=>{
  const d=s.data;d.id=s.id;
  const list=()=>io.to(d.room).emit('users',users(d.room));
  const note=text=>io.to(d.room).emit('chat',{type:'activity',text});
  s.on('join',(m,ack)=>{
    if(typeof ack!=='function'||d.room)return;
    let code=String(m?.room||''),key=String(m?.key||'')||id();
    if(!code){
      const requested=String(m?.customCode||'').trim().toUpperCase();
      if(requested&&!/^[A-Z0-9]{4,12}$/.test(requested))
        return ack({error:'Custom codes must contain 4–12 letters or numbers.'});
      if(requested&&Object.keys(rooms).some(x=>x.toUpperCase()===requested))
        return ack({error:'That room code is already taken. Choose another.'});
      const shortCode=()=>Array.from({length:6},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[require('crypto').randomInt(31)]).join('');
      code=requested||shortCode();
      while(!requested&&Object.hasOwn(rooms,code))code=shortCode();
      rooms[code]={name:String(m.roomName||'Movie night').slice(0,40),pass:hash(m.password),visibility:m.visibility==='public'?'public':'private',customCode:!!requested,log:[],host:key,mods:[],banned:[],names:{},theme:'plum',backgroundImage:'',externalUrl:'',state:{type:'yt',src:'aqz-KE-bpKQ',t:0,on:false,at:Date.now()}};
      save();
    }
    if(code&&!Object.hasOwn(rooms,code)){
      const match=Object.keys(rooms).find(x=>x.toUpperCase()===code.toUpperCase());
      if(match)code=match;
    }
    const R=Object.hasOwn(rooms,code)&&rooms[code];
    if(!R)return ack({error:'That room does not exist'});
    if((R.banned||[]).includes(key))return ack({error:'You are banned from this room.'});
    // someone who was in the room in the last 10 minutes can come straight back
    const ghosts=[...(io.sockets.adapter.rooms.get(code)||[])].map(x=>io.sockets.sockets.get(x)).filter(x=>x?.data.key===key);
    const back=m.resume===true&&(ghosts.length>0||gone.get(code+' '+key)>Date.now()-600000);
    if(back)for(const g of ghosts){g.leave(code);g.data.room=null;g.disconnect(true)}
    if(R.pass&&!back&&R.host!==key&&!R.mods.includes(key)&&hash(m.password)!==R.pass)return ack({error:'This room needs the right password'});
    const displayName=String(m.name||'Friend').trim().slice(0,30)||'Friend';
    R.names=R.names||{};const nameTaken=Object.entries(R.names).some(([k,n])=>k!==key&&String(n).toLocaleLowerCase()===displayName.toLocaleLowerCase());const duplicate=[...(io.sockets.adapter.rooms.get(code)||[])].map(x=>io.sockets.sockets.get(x)?.data?.name).some(n=>String(n||'').toLocaleLowerCase()===displayName.toLocaleLowerCase());
    if(nameTaken||duplicate||[...pendingJoins.values()].some(x=>x.socket.id!==s.id&&x.code===code&&x.key!==key&&x.name.toLocaleLowerCase()===displayName.toLocaleLowerCase()))return ack({error:'That name is already being used in this party. Choose another name.'});
    const role=R.host===key?'host':R.mods.includes(key)?'mod':'guest';
    if(role==='guest'&&!back){
      d.pendingJoin={code,key,name:displayName,ack,roomName:R.name};
      pendingJoins.set(s.id,{socket:s,code,key,name:displayName});
      const host=[...(io.sockets.adapter.rooms.get(code)||[])].map(x=>io.sockets.sockets.get(x)).find(x=>x?.data.role==='host');
      if(!host){pendingJoins.delete(s.id);d.pendingJoin=null;return ack({error:'The host must be online to approve new participants.'});}
      host.emit('join-request',{id:s.id,name:displayName,roomName:R.name});
      return ack({pending:true,message:'Waiting for the host to approve your request.'});
    }
    R.names[key]=displayName;save();Object.assign(d,{room:code,key,name:displayName,role,call:false,micMuted:false,cameraOff:false,hasCamera:false});
    s.join(code);ack({room:code,key,id:s.id,theme:R.theme,name:R.name,log:R.log||[],externalUrl:R.externalUrl||'',backgroundImage:R.backgroundImage||'',state:now(R.state),hostCode:code,visibility:R.visibility});note(d.name+' joined');list();broadcastLobby();
  });
  s.on('join-decision',m=>{
    if(d.role!=='host'||!R()||!m||typeof m.id!=='string')return;
    const pending=pendingJoins.get(m.id);if(!pending||pending.code!==d.room)return;
    pendingJoins.delete(m.id);const target=pending.socket;const req=target.data.pendingJoin;
    if(!req||target.disconnected)return;target.data.pendingJoin=null;
    if(!m.approve){target.emit('join-denied',{message:'The host declined your request to join.'});return;}
    const room=R();room.names=room.names||{};const duplicate=Object.entries(room.names).some(([k,n])=>k!==req.key&&String(n).toLocaleLowerCase()===req.name.toLocaleLowerCase())||[...(io.sockets.adapter.rooms.get(d.room)||[])].map(x=>io.sockets.sockets.get(x)?.data?.name).some(n=>String(n||'').toLocaleLowerCase()===req.name.toLocaleLowerCase());
    if(duplicate){req.ack({error:'That name is already being used in this party. Choose another name.'});return;}
    room.names[req.key]=req.name;save();Object.assign(target.data,{room:d.room,key:req.key,name:req.name,role:'guest',call:false,micMuted:false,cameraOff:false,hasCamera:false});target.join(d.room);
    target.emit('join-approved',{room:d.room,key:req.key,id:target.id,theme:room.theme,name:room.name,log:room.log||[],externalUrl:room.externalUrl||'',backgroundImage:room.backgroundImage||'',state:now(room.state),hostCode:d.room,visibility:room.visibility});
    io.to(d.room).emit('chat',{type:'activity',text:req.name+' joined'});io.to(d.room).emit('users',users(d.room));broadcastLobby();
  });
  s.on('lobby-list',()=>s.emit('lobby-rooms',activeRooms()));
  s.on('leave-room',()=>{if(!R())return;const old=d.room;note(d.name+' left the party');d.call=false;d.callMode=null;d.micMuted=false;d.cameraOff=false;d.hasCamera=false;s.leave(old);d.room=null;d.role=null;d.pendingBackground=null;io.to(old).emit('users',users(old));broadcastLobby();});
  const R=()=>rooms[d.room],boss=()=>R()&&d.role!=='guest';
  s.on('state',m=>{
    if(!R()||!['yt','file','local','web'].includes(m?.type)||!Number.isFinite(m.t))return;
    const src=String(m.src).slice(0,2000);
    if(m.type==='yt'?!/^[\w-]{11}$/.test(src):['file','web'].includes(m.type)&&!/^(https?:\/\/|\/uploads\/[\w-]+\.\w+$)/.test(src))return;
    R().state={type:m.type,src,t:Math.max(0,m.t),on:!!m.on,rate:[0.5,1,1.25,1.5,2].includes(m.rate)?m.rate:1,at:Date.now()};save();io.to(d.room).emit('state',R().state&&now(R().state));
  });
  s.on('theme',t=>{
    if(!boss())return;
    const validHex=v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v);
    if(['plum','ocean','ember'].includes(t)){R().theme=t;save();io.to(d.room).emit('theme',t);return}
    if(t&&typeof t==='object'&&validHex(t.bg)&&validHex(t.card)&&validHex(t.pop)){
      const palette={bg:t.bg,card:t.card,pop:t.pop};R().theme=palette;save();io.to(d.room).emit('theme',palette);
    }
  });
  s.on('background-request',payload=>{
    if(!R()||!payload||!validBackground(payload.data))return;
    if(d.role==='host'){R().backgroundImage=payload.data;save();io.to(d.room).emit('background-image',{data:payload.data,by:d.name});return}
    const host=[...(io.sockets.adapter.rooms.get(d.room)||[])].map(x=>io.sockets.sockets.get(x)).find(x=>x?.data.role==='host');
    if(!host)return s.emit('approval-status',{status:'rejected',message:'The host is not online to approve this background.'});
    d.pendingBackground=payload.data;
    host.emit('approval-request',{id:s.id,name:d.name,kind:'background',data:payload.data});
    s.emit('approval-status',{status:'pending',message:'Background request sent. If approved, everyone in the party will see it.'});
  });
  s.on('background-decision',decision=>{
    if(d.role!=='host'||!R()||!decision||typeof decision.id!=='string')return;
    const target=io.sockets.sockets.get(decision.id);
    if(!target||target.data.room!==d.room||typeof target.data.pendingBackground!=='string')return;
    const requested=target.data.pendingBackground;target.data.pendingBackground=null;
    if(decision.approve&&validBackground(requested)){R().backgroundImage=requested;save();io.to(d.room).emit('background-image',{data:requested,by:target.data.name});target.emit('approval-status',{status:'approved',message:'Host approved the shared background. Everyone can now see it.'});}
    else target.emit('approval-status',{status:'rejected',message:'Host declined the background change.'});
  });
  s.on('external-link',raw=>{
    if(!R())return;
    let u;try{u=new URL(String(raw).slice(0,2000))}catch{return}
    if(!['http:','https:'].includes(u.protocol))return;
    R().externalUrl=u.href;
    R().state={type:'web',src:u.href,t:0,on:false,rate:1,at:Date.now()};save();
    io.to(d.room).emit('external-link',{url:u.href,by:d.name});
    io.to(d.room).emit('state',now(R().state));
  });
  s.on('mod',to=>{
    const u=io.sockets.sockets.get(to);
    if(d.role!=='host'||!u||u.data.room!==d.room||u.data.role==='host')return;
    const on=u.data.role!=='mod';u.data.role=on?'mod':'guest';
    R().mods=on?[...R().mods,u.data.key]:R().mods.filter(k=>k!==u.data.key);save();list();
  });

  const removeMember=(to,ban)=>{
    const target=io.sockets.sockets.get(to);
    if(d.role!=='host'||!R()||!target||target.data.room!==d.room||target===s)return;
    if(ban){R().banned=Array.isArray(R().banned)?R().banned:[];if(!R().banned.includes(target.data.key))R().banned.push(target.data.key);save();}
    note(target.data.name+(ban?' was banned from the room':' was removed from the room'));
    target.emit('room-removed',{banned:!!ban});
    target.leave(d.room);target.data.room=null;target.disconnect(true);list();broadcastLobby();
  };
  s.on('kick',to=>removeMember(to,false));
  s.on('ban',to=>removeMember(to,true));
  s.on('chat',t=>{if(!R()||!String(t).trim())return;const m={name:d.name,text:String(t).slice(0,500)};R().log=[...(R().log||[]),m].slice(-50);save();io.to(d.room).emit('chat',m)});
  s.on('host',to=>{
    const u=io.sockets.sockets.get(to);
    if(d.role!=='host'||!u||u===s||u.data.room!==d.room)return;
    R().host=u.data.key;R().mods=R().mods.filter(k=>k!==u.data.key).concat(d.key);u.data.role='host';d.role='mod';save();list();
  });
  s.on('music',src=>{
    if(!R()||typeof src!=='string'||(src&&!/^https:\/\/(open\.spotify\.com\/embed\/[a-z]+\/[A-Za-z0-9]+|www\.youtube\.com\/embed\/videoseries\?list=[\w-]+)$/.test(src)))return;
    R().music=src;save();io.to(d.room).emit('music',src);
  });
  s.on('music-get',()=>{if(R())s.emit('music',R().music||'')});
  s.on('react',payload=>{
    if(!R())return;
    const emoji=typeof payload==='string'?payload:String(payload?.emoji||'').slice(0,8);
    if(!['😂','😱','😭','🍿','👏','💋','🤗','🌻'].includes(emoji))return;
    io.to(d.room).emit('react',{emoji,name:d.name});
  });
  s.on('media-status',m=>{if(!R()||!d.call)return;d.micMuted=!!m?.micMuted;d.cameraOff=!!m?.cameraOff;d.hasCamera=!!m?.hasCamera;list()});
  s.on('call',(mode,ack)=>{if(!R())return;const active=mode===true||mode==='audio'||mode==='video';const requested=mode==='video'?'video':'audio';const existing=users(d.room).find(u=>u.call&&u.id!==s.id);if(active&&existing&&existing.callMode!==requested){if(typeof ack==='function')ack({error:'A '+existing.callMode+' group call is already active. Join that call type instead.'});return;}d.call=active;d.callMode=active?requested:null;if(!active){d.micMuted=false;d.cameraOff=false;d.hasCamera=false;}else{d.micMuted=false;d.hasCamera=requested==='video';d.cameraOff=false;}if(active&&typeof ack==='function')ack(users(d.room).filter(u=>u.call&&u.id!==s.id).map(u=>u.id));list()});
  s.on('signal',m=>{if(R()&&io.sockets.adapter.rooms.get(d.room)?.has(m?.to))io.to(m.to).emit('signal',{from:s.id,data:m.data})});
  s.on('disconnect',()=>{pendingJoins.delete(s.id);if(d.room){gone.set(d.room+' '+d.key,Date.now());const old=d.room;d.call=false;d.callMode=null;note(d.name+' left');list();setTimeout(broadcastLobby,0)}});
});
require('./uploads')({app,io,rooms,save});
server.listen(process.env.PORT||3000,()=>console.log('NotMonday running'));
