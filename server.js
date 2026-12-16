const express=require('express'),http=require('http'),fs=require('fs'),crypto=require('crypto');
const app=express(),server=http.createServer(app),io=require('socket.io')(server,{maxHttpBufferSize:1e5});
const FILE=process.env.DATA_FILE||'rooms.json';
let rooms={};try{rooms=JSON.parse(fs.readFileSync(FILE))}catch{}
const save=()=>fs.writeFileSync(FILE,JSON.stringify(rooms));
const id=()=>crypto.randomBytes(9).toString('base64url');
app.use(express.static(__dirname+'/public'));
app.get('/config',(q,r)=>r.json({iceServers:[{urls:'stun:stun.l.google.com:19302'},...(process.env.TURN_URL?[{urls:process.env.TURN_URL,username:process.env.TURN_USER,credential:process.env.TURN_PASS}]:[])]}));
const hash=p=>p?crypto.createHash('sha256').update(String(p)).digest('hex'):'';
const users=r=>[...(io.sockets.adapter.rooms.get(r)||[])].map(id=>io.sockets.sockets.get(id)?.data).filter(Boolean).map(({id,name,role,call,callMode})=>({id,name,role,call,callMode}));
const now=s=>({...s,t:s.on?s.t+(Date.now()-s.at)/1000*(s.rate||1):s.t});
io.on('connection',s=>{
  const d=s.data;d.id=s.id;
  const list=()=>io.to(d.room).emit('users',users(d.room));
  const note=text=>io.to(d.room).emit('chat',{text});
  s.on('join',(m,ack)=>{
    if(typeof ack!=='function'||d.room)return;
    let code=String(m?.room||''),key=String(m?.key||'')||id();
    if(!code){code=id();rooms[code]={name:String(m.roomName||'Movie night').slice(0,40),pass:hash(m.password),log:[],host:key,mods:[],theme:'plum',externalUrl:'',state:{type:'yt',src:'aqz-KE-bpKQ',t:0,on:false,at:Date.now()}};save()}
    const R=Object.hasOwn(rooms,code)&&rooms[code];
    if(!R)return ack({error:'That room does not exist'});
    if(R.pass&&R.host!==key&&!R.mods.includes(key)&&hash(m.password)!==R.pass)return ack({error:'This room needs the right password'});
    Object.assign(d,{room:code,key,name:String(m.name||'Friend').slice(0,30),role:R.host===key?'host':R.mods.includes(key)?'mod':'guest',call:false});
    s.join(code);ack({room:code,key,id:s.id,theme:R.theme,name:R.name,log:R.log||[],externalUrl:R.externalUrl||'',state:now(R.state)});note(d.name+' joined');list();
  });
  const R=()=>rooms[d.room],boss=()=>R()&&d.role!=='guest';
  s.on('state',m=>{
    if(!boss()||!['yt','file','local'].includes(m?.type)||!Number.isFinite(m.t))return;
    const src=String(m.src).slice(0,2000);
    if(m.type==='yt'?!/^[\w-]{11}$/.test(src):m.type==='file'&&!/^https?:\/\//.test(src))return;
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
  s.on('external-link',raw=>{
    if(!R())return;
    let u;try{u=new URL(String(raw).slice(0,2000))}catch{return}
    if(!['http:','https:'].includes(u.protocol))return;
    R().externalUrl=u.href;save();
    io.to(d.room).emit('external-link',{url:u.href,by:d.name});
  });
  s.on('mod',to=>{
    const u=io.sockets.sockets.get(to);
    if(d.role!=='host'||!u||u.data.room!==d.room||u.data.role==='host')return;
    const on=u.data.role!=='mod';u.data.role=on?'mod':'guest';
    R().mods=on?[...R().mods,u.data.key]:R().mods.filter(k=>k!==u.data.key);save();list();
  });
  s.on('chat',t=>{if(!R()||!String(t).trim())return;const m={name:d.name,text:String(t).slice(0,500)};R().log=[...(R().log||[]),m].slice(-50);save();io.to(d.room).emit('chat',m)});
  s.on('host',to=>{
    const u=io.sockets.sockets.get(to);
    if(d.role!=='host'||!u||u===s||u.data.room!==d.room)return;
    R().host=u.data.key;R().mods=R().mods.filter(k=>k!==u.data.key).concat(d.key);u.data.role='host';d.role='mod';save();list();
  });
  s.on('react',e=>{if(R())io.to(d.room).emit('react',String(e).slice(0,4))});
  s.on('call',(mode,ack)=>{if(!R())return;const active=mode===true||mode==='audio'||mode==='video';d.call=active;d.callMode=active?(mode==='video'?'video':'audio'):null;if(active&&typeof ack==='function')ack(users(d.room).filter(u=>u.call&&u.id!==s.id).map(u=>u.id));list()});
  s.on('signal',m=>{if(R()&&io.sockets.adapter.rooms.get(d.room)?.has(m?.to))io.to(m.to).emit('signal',{from:s.id,data:m.data})});
  s.on('disconnect',()=>{if(d.room){d.call=false;d.callMode=null;note(d.name+' left');list()}});
});
server.listen(process.env.PORT||3000,()=>console.log('NotMonday running'));
