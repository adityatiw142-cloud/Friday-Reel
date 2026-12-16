(()=>{
const KEY='streamco_reminders',board=document.getElementById('homeParties');
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return[]}};
const save=l=>{try{localStorage.setItem(KEY,JSON.stringify(l))}catch{}};
const el=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent?.append(e);return e};
const when=t=>new Date(t).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
const stamp=t=>new Date(t).toISOString().replace(/[-:]|\.\d{3}/g,'');
const link=r=>location.origin+location.pathname+'?'+new URLSearchParams({party:r.name,at:r.at});
function calendar(r){
  const name=r.name.replace(/[\\;,]/g,'\\$&').replace(/[\r\n]+/g,' ');
  const alarm=t=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+name+' party','TRIGGER:'+t,'END:VALARM'];
  const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Stream.Co//EN','BEGIN:VEVENT','UID:'+r.at+'@streamco','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(r.at),'DURATION:PT2H','SUMMARY:Stream.Co party: '+name,'DESCRIPTION:Join at '+location.origin,...alarm('-PT10M'),...alarm('PT0S'),'END:VEVENT','END:VCALENDAR'].join('\r\n');
  const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/calendar'}));a.download='streamco-party.ics';document.body.append(a);a.click();a.remove();
}
const card=el('div',null,board);card.id='reminders';el('h2','Party reminders',card);
const invite=el('div',null,card),name=el('input',null,card),time=el('input',null,card),add=el('button','Set reminder and copy invite',card),list=el('div',null,card),note=el('small','',card);
name.placeholder='Party name';name.maxLength=40;time.type='datetime-local';time.setAttribute('aria-label','Party date and time');add.type='button';
function register(r){
  if(!(r.at>Date.now()))return note.textContent='Pick a time in the future.';
  save([...load().filter(x=>x.at!==r.at||x.name!==r.name),r]);
  try{Notification.requestPermission()}catch{}
  calendar(r);draw();note.textContent='Saved. Open the downloaded file and add it to your calendar, so your phone alerts you even when this site is closed.';
}
add.onclick=()=>{const r={name:name.value.trim()||'Movie night',at:new Date(time.value).getTime()};register(r);if(r.at>Date.now())navigator.clipboard?.writeText(link(r)).then(()=>note.textContent+=' Invite copied: send it to your friends.').catch(()=>note.textContent+=' Send this to friends: '+link(r))};
function draw(){
  list.replaceChildren();const items=load().filter(r=>r.at>Date.now()-3600000).sort((a,b)=>a.at-b.at);save(items);
  for(const r of items){const row=el('div',null,list);row.className='party-item';el('span',r.name+' · '+when(r.at),row);
    const g=el('a','Google',row);g.target='_blank';g.rel='noopener';g.href='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Stream.Co party: '+r.name,dates:stamp(r.at)+'/'+stamp(r.at+7200000),details:location.origin});
    const x=el('button','Remove',row);x.onclick=()=>{save(load().filter(i=>i.at!==r.at||i.name!==r.name));draw()}}
}
const q=new URLSearchParams(location.search),at=Number(q.get('at'));
if(at>Date.now()){const n=(q.get('party')||'Movie night').slice(0,40);el('p','You are invited: '+n+', '+when(at),invite);const b=el('button','Remind me',invite);b.type='button';b.onclick=()=>register({name:n,at});setTimeout(()=>card.scrollIntoView(),300)}
function alertUser(text){
  const b=el('button',text+' (tap to close)',document.body);b.id='partyAlert';b.onclick=()=>b.remove();
  try{navigator.vibrate?.(300);new Notification('Stream.Co',{body:text})}catch{}
}
function check(){
  const l=load(),now=Date.now();let changed=false;
  for(const r of l){
    if(now>=r.at&&!r.started){r.started=r.soon=changed=true;if(now<r.at+600000)alertUser(r.name+' is starting now!')}
    else if(now>=r.at-600000&&!r.soon){r.soon=changed=true;alertUser(r.name+' starts in '+Math.ceil((r.at-now)/60000)+' min')}
  }
  if(changed)save(l);
}
draw();check();setInterval(check,10000);document.addEventListener('visibilitychange',check);
})();
