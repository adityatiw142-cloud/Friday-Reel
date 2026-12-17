// waiting popup + play your own video with host approval
(()=>{
const el=id=>document.getElementById(id);
const make=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(parent)parent.append(e);return e};
function popup(title,text,buttons){
  const back=make('div');back.style.cssText='position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:20px;background:#000a';
  const box=make('div','',back);box.style.cssText='width:min(340px,100%);padding:22px;text-align:center;background:var(--card);border:1px solid var(--pop);border-radius:18px';
  make('h3',title,box);make('p',text,box);
  for(const [label,action] of buttons){const b=make('button',label,box);b.type='button';b.style.margin='6px';b.onclick=()=>{back.remove();action()}}
  (document.fullscreenElement||document.body).append(back);return back;
}

let waiting=null;
new MutationObserver(()=>{
  const pending=el('status').textContent.startsWith('Waiting for the host to approve your request');
  if(pending&&!waiting)waiting=popup('⏳ Waiting for host to approve','You will join as soon as the host accepts.',[['Cancel',()=>location.reload()]]);
  if(!pending&&waiting){waiting.remove();waiting=null}
}).observe(el('status'),{childList:true});

let chosen=null,note=null;
const clearNote=()=>{note?.remove();note=null};
el('file').parentNode.firstChild.textContent='Pick a video (max 200 MB). After the host approves, it plays for everyone. ';
el('file').onchange=e=>{
  const f=e.target.files[0];e.target.value='';
  if(!f)return;
  if(!joined)return say('Join a room first.');
  if(!/[.](mp4|webm|ogg|mov|m4v)$/i.test(f.name))return say('Choose an MP4, WebM or MOV video.');
  if(f.size>200*1024*1024)return say('Video must be under 200 MB.');
  chosen=f;clearNote();
  if(currentUsers.find(u=>u.id===myId)?.role!=='host')note=popup('⏳ Waiting for host to approve','Your video uploads after the host accepts.',[['Cancel',()=>{chosen=null}]]);
  io_.emit('video-request',{file:f.name});
};
io_.on('video-approved',({token})=>{
  clearNote();const f=chosen;chosen=null;if(!f)return;
  const x=new XMLHttpRequest();
  x.open('POST','/upload?token='+token+'&ext='+f.name.split('.').pop());
  x.upload.onprogress=p=>say('Uploading video… '+Math.round(p.loaded/p.total*100)+'%');
  x.onload=()=>{let r={};try{r=JSON.parse(x.responseText)}catch{}say(x.status===200?'Video shared. Press play.':r.error||'Upload failed. Try again.')};
  x.onerror=()=>say('Upload failed. Check your internet and try again.');
  x.send(f);
});
io_.on('video-denied',message=>{chosen=null;clearNote();say(message)});
io_.on('video-ask',m=>popup('Video request',m.name+' wants to play “'+m.file+'” for everyone.',[
  ['Approve',()=>io_.emit('video-decision',{id:m.id,approve:true})],
  ['Decline',()=>io_.emit('video-decision',{id:m.id,approve:false})]
]));
})();
