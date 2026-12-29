// Where the app keeps its data. When server.js is running, data lives in the my-data folder on this computer
// and a bank can be linked. Otherwise it lives in this browser (localStorage).
{
const $=i=>document.getElementById(i),KEY='monthly-spending';
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const merge=(a,b)=>{for(const k of Object.keys(b)){if(k==='__proto__')continue;if(plain(a[k])&&plain(b[k]))merge(a[k],b[k]);else a[k]=structuredClone(b[k])}return a};
const api=async(path,body)=>{const r=await fetch('api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw Error(j.error||'Something went wrong.');return j};
let docs={},server=false,listeners=[];
const emit=()=>{const s={metadata:{fromCache:false},docs:Object.entries(docs).map(([id,d])=>({id,data:()=>d}))};for(const f of listeners)f(s)};
const readLocal=()=>JSON.parse(localStorage.getItem(KEY)||'{}');
async function write(op,id,data){
  if(server)await api('write',{op,id,data});
  else{const d=readLocal();d[id]=op==='update'?merge(d[id]||{},data):data;localStorage.setItem(KEY,JSON.stringify(d))}
  if(op==='update')docs[id]=merge(docs[id]||{},data);else docs[id]=structuredClone(data);emit()}
const reload=async()=>{docs=server?await api('docs'):readLocal();emit()};
const opened=(async()=>{
  if(location.protocol!=='file:')try{docs=await api('docs');server=true}catch{}
  if(!server){docs=readLocal();localStorage.setItem(KEY,JSON.stringify(docs))} // fails now, not later, if the browser blocks saving
  if(server)bankSetup()})();
const db={collection:()=>({doc:id=>({set:d=>write('set',id,d),update:d=>write('update',id,d)}),onSnapshot(f){listeners.push(f);emit()}})};
window.store={use:async what=>{await opened;return what==='db'?db:{id:async()=>'me'}}};
// Another tab may have changed the data.
addEventListener('storage',e=>{if(e.key===KEY&&!server)reload()});

let state={keys:false,banks:[]},timer=null,working=false;
const say=t=>$('kmsg').textContent=t;
function draw(){$('fk').hidden=state.keys;$('knew').hidden=!state.keys;$('know').hidden=!state.banks.length;$('knew').textContent=state.banks.length?'Link another bank':'Link a bank';$('banks').replaceChildren(...state.banks.map(b=>{
  const d=document.createElement('p'),n=document.createElement('strong'),x=document.createElement('button');n.textContent=b.bank;x.className='link';x.textContent=b.problem?'Sign in again':'Change shared accounts';x.onclick=()=>link(b.id,b.problem?'':'accounts');d.append(n,b.problem?' needs a new sign-in. ':' is linked. ',x);return d}))}
async function sync(auto){if(working)return;working=true;if(!auto)say('Getting your transactions…');
  try{const r=await api('sync',{auto:!!auto});state=r.state;draw();if(!r.skipped)await reload();
    if(r.waiting){say('Your bank is still sending its history. This will try again in a few seconds.');setTimeout(()=>sync(),8000)}
    else if(!auto)say(state.banks.some(b=>b.problem)?'A bank needs you to sign in again.':'Up to date.')}
  catch(e){if(auto)console.error(e);else say(e.message)}finally{working=false}}
async function link(id,what){clearInterval(timer);const w=window.open('','_blank');say('Opening the sign-in page…');
  try{const{url}=await api('link',{id,what});if(w){w.opener=null;w.location=url;say('Finish signing in on the page that opened. This will update by itself.')}
    else{const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent='Open the sign-in page';$('kmsg').replaceChildren(a)}
    let asking=false;timer=setInterval(async()=>{if(asking)return;asking=true;try{const r=await api('finish',{});if(r.done){clearInterval(timer);state=r.state;draw();sync()}}catch(e){clearInterval(timer);say(e.message)}finally{asking=false}},4000)}
  catch(e){w?.close();say(e.message);state=await api('state').catch(()=>state);draw()}}
async function bankSetup(){$('bank').hidden=false;
  $('bank').onclick=()=>{say('');draw();$('dk').showModal()};$('kx').onclick=()=>$('dk').close();$('know').onclick=()=>sync();$('knew').onclick=()=>link(null,'');
  $('fk').onsubmit=async e=>{e.preventDefault();try{state=await api('keys',{id:$('kid').value.trim(),secret:$('ksec').value.trim()});$('ksec').value='';say('Keys saved. Now link your bank.');draw()}catch(e){say(e.message)}};
  try{state=await api('state')}catch(e){console.error(e)}
  if(state.banks.length){sync(true);setInterval(()=>sync(true),36e5)}}
}
