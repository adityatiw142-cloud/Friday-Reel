// if the phone reloads the page or drops the connection, go back into the same room
(()=>{
const el=id=>document.getElementById(id);
const read=()=>{try{return JSON.parse(sessionStorage.getItem('streamco_room'))}catch{return null}};
const forget=()=>{try{sessionStorage.removeItem('streamco_room')}catch{}};
function goBack(){
  const last=read();if(!last)return;
  el('name').value=last.name;el('joinCode').value=last.room;
  window.resuming=true;enterRoom();window.resuming=false;
}
io_.on('users',()=>{if(joined)try{sessionStorage.setItem('streamco_room',JSON.stringify({room,name:me}))}catch{}});
el('leaveParty').addEventListener('click',forget);
io_.on('room-removed',forget);
io_.on('connect',()=>{if(joined){if(local)hang();goBack()}});
if(!window.linkCode)goBack();
})();
