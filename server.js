#!/usr/bin/env node
// Runs the app on this computer only: node server.js
// Everything it saves (transactions, Plaid keys, bank connections) is in the my-data folder next to this file.
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const DIR=process.env.SPENDING_DATA||path.join(__dirname,'my-data'),PORT=+process.env.PORT||4321;
const bank=require('./bank.js');
const read=(f,d)=>{try{return JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8'))}catch(e){if(e.code==='ENOENT')return d;throw e}};
const write=(f,v)=>{fs.mkdirSync(DIR,{recursive:true,mode:0o700});const p=path.join(DIR,f);fs.writeFileSync(p+'.tmp',JSON.stringify(v),{mode:0o600});fs.renameSync(p+'.tmp',p)};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const merge=(a,b)=>{for(const k of Object.keys(b)){if(k==='__proto__')continue;if(plain(a[k])&&plain(b[k]))merge(a[k],b[k]);else a[k]=b[k]}return a};

const docs=read('spending.json',{}),conn=read('bank.json',{keys:null,items:[]});
const saveDocs=()=>write('spending.json',docs),saveConn=()=>write('bank.json',conn);
const state=()=>({keys:!!conn.keys,banks:conn.items.map(i=>({id:i.id,bank:i.bank||'Your bank',problem:i.problem||''}))}); // never the tokens

let running=null;
async function sync(auto){
  const last=Date.parse(docs.settings?.bank?.synced||0)||0;
  if(!conn.items.length||auto&&Date.now()-last<12*36e5)return{skipped:true,state:state()};
  let waiting=false,failed=null;
  for(const item of conn.items){
    let r;try{r=await bank.changes(conn.keys,item)}
    catch(e){if(e.code==='ITEM_LOGIN_REQUIRED')item.problem='signin';else failed=e;continue}
    item.problem='';
    // The docs are read and changed here in one go, so an edit made while the bank was answering is kept.
    for(const[m,tx]of Object.entries(bank.plan(docs,r,docs.settings?.rules||{})))merge(docs['m-'+m]??={tx:{}},{tx});
    if(r.status==='NOT_READY')waiting=true;else item.balances=r.balances;
    saveDocs();item.cursor=r.cursor;saveConn()} // bookmark last: repeating a pull is harmless, skipping one is not
  const problem=conn.items.some(i=>i.problem)?'signin':'',b={problem,balances:conn.items.flatMap(i=>i.balances||[])};
  if(!waiting&&!failed&&!problem)b.synced=new Date().toISOString();
  merge(docs.settings??={},{bank:b});saveDocs();saveConn();
  if(failed)throw failed;
  return{waiting,state:state()}}

const routes={
  'GET docs':()=>docs,
  'GET state':state,
  'POST write'({op,id,data}){if(!/^(settings|m-\d{4}-\d\d)$/.test(id)||!plain(data)||!['set','update'].includes(op))throw Error('That change was not understood.');
    if(op==='set')docs[id]=data;else merge(docs[id]??={},data);saveDocs();return{ok:true}},
  'POST keys'({id,secret}){if(!id||!secret)throw Error('Enter both the client ID and the secret.');conn.keys={id:String(id),secret:String(secret)};saveConn();return state()},
  async'POST link'({id,what}){if(!conn.keys)throw Error('Save your Plaid keys first.');
    const item=id?conn.items.find(i=>i.id===id):null;if(id&&!item)throw Error('That bank is no longer linked.');
    try{const r=await bank.link(conn.keys,item,what);conn.pending={token:r.token,item:item?item.id:null};saveConn();return{url:r.url}}
    catch(e){if(e.code==='INVALID_API_KEYS'||e.code==='INVALID_FIELD'&&/client_id|secret/.test(e.message)){if(!conn.items.length){conn.keys=null;saveConn()}throw Error("Plaid didn't accept those keys. Check the client ID, and use the Production secret rather than the Sandbox one.")}throw e}},
  async'POST finish'(){const p=conn.pending;if(!p)return{done:true,state:state()};
    const r=await bank.finish(conn.keys,p);if(!r.done)return{done:false};
    if(conn.pending!==p)return{done:true,state:state()};
    if(r.item)conn.items.push(r.item);delete conn.pending;saveConn();return{done:true,state:state()}},
  'POST sync'({auto}){return running??=sync(auto).finally(()=>running=null)}
};
const FILES={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/logic.js':'logic.js','/store.js':'store.js'};
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8'};
const server=http.createServer(async(q,s)=>{
  const send=(code,body,type='application/json')=>{s.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});s.end(body)};
  try{
    // Only this computer's own page may talk to the app, not other websites open in the browser.
    const hosts=[`localhost:${PORT}`,`127.0.0.1:${PORT}`],o=q.headers.origin;
    if(!hosts.includes(q.headers.host)||o&&!hosts.some(h=>o==='http://'+h))return send(403,'{"error":"Not allowed."}');
    const url=q.url.split('?')[0];
    if(q.method==='GET'&&Object.hasOwn(FILES,url)){const f=FILES[url];return send(200,fs.readFileSync(path.join(__dirname,f)),TYPES[f.split('.').pop()])}
    const name=q.method+' '+url.replace(/^\/api\//,'');
    if(!url.startsWith('/api/')||!Object.hasOwn(routes,name))return send(404,'{"error":"Not found."}');
    let body={};if(q.method==='POST'){if(!/^application\/json/.test(q.headers['content-type']||''))return send(415,'{"error":"Not allowed."}');
      const parts=[];let n=0;for await(const c of q){if((n+=c.length)>2e7)return send(413,'{"error":"That is too large to save."}');parts.push(c)}body=JSON.parse(Buffer.concat(parts).toString('utf8'))||{}}
    send(200,JSON.stringify(await routes[name](body)))
  }catch(e){console.error(e.message);if(!s.headersSent)send(500,JSON.stringify({error:e.message}))}});
const url=`http://localhost:${PORT}`;
function open(){if(process.env.NO_OPEN)return;const[c,a]=process.platform==='win32'?['cmd',['/c','start','',url]]:[process.platform==='darwin'?'open':'xdg-open',[url]];spawn(c,a,{stdio:'ignore',detached:true}).on('error',()=>{}).unref()}
server.on('error',e=>{if(e.code!=='EADDRINUSE')throw e;console.log(`Something is already running at ${url}. Opening it.`);open()});
server.listen(PORT,'127.0.0.1',()=>{console.log(`Monthly spending is open at ${url}\nKeep this window open while you use it. Close it to stop.`);open()});
