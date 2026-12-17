(()=>{
const $=id=>document.getElementById(id),left=$('left');
const card=document.createElement('div');card.className='card';card.id='music';
card.innerHTML='<h3>Music: YouTube Music and Spotify</h3><input id="musicUrl" placeholder="Paste a song or playlist link"><button type="button" id="musicGo">Play for the room</button><div id="musicBox"></div><small id="musicNote"></small>';
left.insertBefore(card,$('more'));
const style=document.createElement('style');
style.textContent='#music{display:flex;flex-direction:column;gap:8px}#music input{flex:none;width:100%;min-height:48px;font-size:16px}#music button{min-height:44px;font-weight:700}#musicBox iframe{width:100%;height:352px;border:0;border-radius:12px}';
document.head.append(style);
const note=t=>{$('musicNote').textContent=t;say(t)};
function parse(text){
  let u;try{u=new URL(text.trim())}catch{return}
  const host=u.hostname.replace(/^(www|m)\./,'');
  if(host==='open.spotify.com'){const m=u.pathname.match(/\/(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/);return m&&{kind:'embed',src:`https://open.spotify.com/embed/${m[1]}/${m[2]}`}}
  if(!['youtube.com','music.youtube.com','youtu.be'].includes(host))return;
  const id=host==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1];
  if(/^[\w-]{11}$/.test(id||''))return{kind:'video',id};
  const list=u.searchParams.get('list');
  if(/^[\w-]+$/.test(list||''))return{kind:'embed',src:'https://www.youtube.com/embed/videoseries?list='+list};
}
function play(text){
  const m=parse(text);
  if(!joined)return note('Join a room first.');
  if(!m)return note('Paste a full YouTube, YouTube Music or open.spotify.com link.');
  if(m.kind==='video'){send({type:'yt',src:m.id,t:0,on:false});note('Song loaded for everyone. Press play.')}
  else{io_.emit('music',m.src);note('Added for the room. Each person presses play.')}
}
$('musicGo').onclick=()=>play($('musicUrl').value);
$('musicUrl').onkeydown=e=>{if(e.key==='Enter')play(e.target.value)};
const oldLoad=$('load').onclick;
$('load').onclick=e=>{const v=$('url').value;parse(v)?play(v):oldLoad.call($('load'),e)};
io_.on('music',src=>{
  $('musicBox').replaceChildren();if(!src)return;
  const f=document.createElement('iframe'),x=document.createElement('button');
  f.src=src;f.title='Room music';f.allow='autoplay; encrypted-media; fullscreen; clipboard-write';
  x.type='button';x.textContent='Remove music';x.onclick=()=>io_.emit('music','');
  $('musicBox').append(f,x);
});
new MutationObserver(()=>{if(left.hidden)$('musicBox').replaceChildren();else io_.emit('music-get')}).observe(left,{attributes:true,attributeFilter:['hidden']});
// say why a song will not play, instead of failing silently
let hooked;const hook=setInterval(()=>{if(!ready||!yt?.addEventListener||hooked)return;hooked=true;clearInterval(hook);
  yt.addEventListener('onError',e=>{if([101,150].includes(e.data))note('The owner of this song blocks playback on other sites. Try a lyric or audio upload of it.')})},500);
})();
