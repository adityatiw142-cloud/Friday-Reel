// Anyone can play their own video for the room, after the host approves
const express=require('express'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const {pipeline,Transform}=require('stream');
const DIR=path.join(os.tmpdir(),'streamco-uploads'),MAX=200*1024*1024,TOTAL=500*1024*1024;
fs.mkdirSync(DIR,{recursive:true});
// removes files older than 6 hours, then the oldest ones if the folder is too big
function sweep(){
  const files=fs.readdirSync(DIR).map(n=>{const p=path.join(DIR,n),s=fs.statSync(p);return{p,size:s.size,at:s.mtimeMs}}).sort((a,b)=>b.at-a.at);
  let used=0;for(const f of files){used+=f.size;if(used>TOTAL||Date.now()-f.at>6*3600e3)fs.rmSync(f.p,{force:true})}
}
module.exports=({app,io,rooms,save})=>{
  const tokens=new Map();
  const allow=s=>{const token=crypto.randomBytes(16).toString('hex');tokens.set(token,{id:s.id,room:s.data.room});s.emit('video-approved',{token})};
  app.use('/uploads',express.static(DIR,{setHeaders:r=>r.set('X-Content-Type-Options','nosniff')}));
  app.post('/upload',(req,res)=>{
    const t=tokens.get(String(req.query.token));tokens.delete(String(req.query.token));
    const ext=String(req.query.ext||'').toLowerCase(),s=t&&io.sockets.sockets.get(t.id);
    if(!s||s.data.room!==t.room)return res.status(403).json({error:'Ask the host again.'});
    if(!['mp4','webm','ogg','mov','m4v'].includes(ext))return res.status(400).json({error:'Choose an MP4, WebM or MOV video.'});
    if(Number(req.headers['content-length'])>MAX)return res.status(413).json({error:'Video must be under 200 MB.'});
    const name=t.room.replace(/[^\w-]/g,'')+'-'+crypto.randomBytes(8).toString('hex')+'.'+ext,file=path.join(DIR,name);
    let size=0;const limit=new Transform({transform(c,e,done){size+=c.length;done(size>MAX?new Error('too big'):null,c)}});
    pipeline(req,limit,fs.createWriteStream(file),err=>{
      const room=rooms[t.room];
      if(err||!room||s.data.room!==t.room){fs.rmSync(file,{force:true});return res.headersSent||res.destroyed?undefined:res.status(400).json({error:'Upload failed. Try again.'})}
      const old=String(room.state.src||'');if(old.startsWith('/uploads/'))fs.rmSync(path.join(DIR,path.basename(old)),{force:true});
      room.state={type:'file',src:'/uploads/'+name,t:0,on:false,rate:1,at:Date.now()};save();sweep();
      io.to(t.room).emit('state',room.state);
      io.to(t.room).emit('chat',{type:'activity',text:s.data.name+' shared a video'});
      res.json({ok:true});
    });
  });
  io.on('connection',s=>{
    s.on('video-request',m=>{
      if(!s.data.room)return;
      if(s.data.role==='host')return allow(s);
      const host=[...(io.sockets.adapter.rooms.get(s.data.room)||[])].map(x=>io.sockets.sockets.get(x)).find(x=>x?.data.role==='host');
      if(!host)return s.emit('video-denied','The host must be online to approve your video.');
      s.data.videoAsk=s.data.room;
      host.emit('video-ask',{id:s.id,name:s.data.name,file:String(m?.file||'a video').slice(0,80)});
    });
    s.on('video-decision',m=>{
      const g=io.sockets.sockets.get(m?.id);
      if(s.data.role!=='host'||!g||g.data.room!==s.data.room||g.data.videoAsk!==s.data.room)return;
      g.data.videoAsk=null;
      if(m.approve)allow(g);else g.emit('video-denied','The host declined your video.');
    });
  });
};
