const {spawn}=require('child_process');
const assert=require('assert');
const ioc=require('socket.io-client');
const port=3111;
const srv=spawn('node',['server.js'],{env:{...process.env,PORT:String(port),DATA_FILE:'/tmp/notmonday-test-rooms.json'}});
const wait=(s,e)=>new Promise(r=>s.once(e,r));
const join=(s,m)=>new Promise(resolve=>s.emit('join',m,resolve));
const requestJoin=(s,m)=>new Promise((resolve,reject)=>{
  const approved=wait(s,'join-approved');const denied=wait(s,'join-denied');s.emit('join',m,r=>{if(r?.error)reject(new Error(r.error));else if(r?.pending)resolve({pending:true,approved,denied});else resolve({result:r})});
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  let a,b,c;
  try{
    await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('server start timeout')),8000);srv.stdout.once('data',()=>{clearTimeout(timer);resolve()});srv.once('error',reject)});
    a=ioc(`http://localhost:${port}`);b=ioc(`http://localhost:${port}`);c=ioc(`http://localhost:${port}`);
    await Promise.all([wait(a,'connect'),wait(b,'connect'),wait(c,'connect')]);
    const host=await join(a,{name:'Host'});assert(host.room);console.log('pass: host creates room and receives invite code');

    const request=wait(a,'join-request');const guestPending=await requestJoin(b,{name:'Guest',room:host.room});assert(guestPending.pending);
    const req=await request;assert.equal(req.name,'Guest');a.emit('join-decision',{id:req.id,approve:true});
    const guest=await guestPending.approved;assert.equal(guest.room,host.room);console.log('pass: guest waits for host approval and joins after acceptance');

    const duplicate=await join(c,{name:'guest',room:host.room});assert.match(duplicate.error,/already being used/i);console.log('pass: duplicate names are rejected case-insensitively');

    const sharedImage='data:image/jpeg;base64,AA==';
    const approval=wait(a,'approval-request');b.emit('background-request',{data:sharedImage});const bgReq=await approval;assert.equal(bgReq.id,guest.id);const seenA=wait(a,'background-image'),seenB=wait(b,'background-image');a.emit('background-decision',{id:guest.id,approve:true,data:'ignored'});assert.equal((await seenA).data,sharedImage);assert.equal((await seenB).data,sharedImage);console.log('pass: guest background waits for host approval');

    const linkSeen=Promise.all([wait(a,'state'),wait(b,'state')]);let p=wait(a,'external-link');a.emit('external-link','https://example.com/watch');assert.equal((await p).url,'https://example.com/watch');await linkSeen;console.log('pass: external link sharing');
    p=wait(b,'chat');a.emit('chat','hello');assert.equal((await p).text,'hello');console.log('pass: chat');
    const echo=wait(b,'state');p=wait(a,'state');b.emit('state',{type:'yt',src:'aqz-KE-bpKQ',t:5,on:true});assert(Math.abs((await p).t-5)<1);await echo;console.log('pass: shared playback state');
    p=wait(b,'state');a.emit('state',{type:'local',src:'movie.mp4|123',t:3,on:false,rate:1.5});const state=await p;assert.equal(state.type,'local');assert.equal(state.rate,1.5);console.log('pass: local file state sync');
    p=wait(b,'react');a.emit('react','🍿');const reaction=await p;assert.equal(reaction.emoji,'🍿');assert.equal(reaction.name,'Host');console.log('pass: reactions include sender name');

    const joinReq=wait(a,'join-request');const deniedPending=await requestJoin(c,{name:'New Person',room:host.room});const deniedReq=await joinReq;a.emit('join-decision',{id:deniedReq.id,approve:false});const denied=await deniedPending.denied;assert.match(denied.message,/declined/i);console.log('pass: host can decline join requests');
  }catch(e){console.error(e);process.exitCode=1}
  for(const x of [a,b,c])x?.close();srv.kill();
})();
