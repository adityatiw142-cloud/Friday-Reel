const {spawn}=require('child_process'),assert=require('assert'),ioc=require('socket.io-client');
const srv=spawn('node',['server.js'],{env:{...process.env,PORT:3111,DATA_FILE:'/tmp/test-rooms.json'}});
const next=(s,e)=>new Promise(r=>s.once(e,r)),join=(s,m)=>new Promise(r=>s.emit('join',m,r));
srv.stderr.pipe(process.stderr);
srv.stdout.once('data',async()=>{
  const a=ioc('http://localhost:3111'),b=ioc('http://localhost:3111');
  try{
    const h=await join(a,{name:'A'}),g=await join(b,{name:'B',room:h.room});assert(g.room===h.room);console.log('pass: create and join');
    let m,p;
    p=next(b,'external-link');a.emit('external-link','https://netmirror.gg/10/en-in');const ext=await p;assert(ext.url==='https://netmirror.gg/10/en-in');console.log('pass: external website link sharing');
    p=new Promise(r=>b.on('chat',m=>m.text==='hi'&&r()));a.emit('chat','hi');await p;console.log('pass: chat');
    let got=0;a.on('state',()=>got++);b.emit('state',{type:'yt',src:'aqz-KE-bpKQ',t:5,on:true});await new Promise(r=>setTimeout(r,200));assert(!got);console.log('pass: guest cannot control');
    p=next(b,'state');a.emit('state',{type:'yt',src:'aqz-KE-bpKQ',t:9,on:false});assert((await p).t===9);console.log('pass: host sync');
    p=next(b,'signal');a.emit('signal',{to:g.id,data:1});assert((await p).from===h.id);console.log('pass: call signaling');
  }catch(e){console.error(e);process.exitCode=1}
  const c=ioc('http://localhost:3111'),e=ioc('http://localhost:3111');
    const v=await join(c,{name:'C',password:'x1'});assert((await join(e,{name:'E',room:v.room,password:'no'})).error);
    assert((await join(e,{name:'E',room:v.room,password:'x1'})).room);console.log('pass: room password');
    p=next(e,'state');c.emit('state',{type:'local',src:'film.mp4|10',t:3,on:false,rate:1.5});m=await p;assert(m.type==='local'&&m.rate===1.5);console.log('pass: local file and speed sync');
    p=new Promise(r=>e.on('users',u=>u.find(x=>x.id===e.id)?.role==='host'&&r()));c.emit('host',e.id);await p;console.log('pass: host transfer');
    c.close();e.close();
    a.close();b.close();srv.kill();
});
