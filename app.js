{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>iso(new Date());
const day=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d||1)};
const shift=(ym,k)=>{const d=day(ym);d.setMonth(d.getMonth()+k);return iso(d).slice(0,7)};
const money=(c,whole)=>(c<0?'−':'')+(Math.abs(c)/100).toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:whole?0:2,maximumFractionDigits:whole?0:2});
const mname=(ym,o={month:'long'})=>day(ym).toLocaleDateString('en-US',o);
let ym=today().slice(0,7),sort='new',when='month',dir='',acct='',lo='',hi='',shown=150,view='spend',filter='',query='',col=null,ready=false,sample=false,months={},settings={},editing=null,bank=null,after=null,chain=Promise.resolve();

const live=m=>Object.entries(months[m]||{}).filter(([,t])=>t&&!t.x).map(([id,t])=>({id,m,...t}));
const isIn=t=>t.c===INCOME||t.c===TODO&&t.a>0;
const spend=t=>t.c!==MOVE&&!isIn(t);
const total=l=>-l.filter(spend).reduce((s,t)=>s+t.a,0);
const custom=()=>Object.keys(settings.cats||{}).filter(k=>settings.cats[k]);
const cats=()=>[...BASE,...custom(),TODO,INCOME,MOVE];
const byCat=l=>{const o=new Map;for(const t of l)if(spend(t))o.set(t.c,(o.get(t.c)||0)-t.a);return o};
const options=c=>[...new Set([...cats(),c])].map(k=>`<option${k===c?' selected':''}>${esc(k)}</option>`).join('')+'<option value="+">New category…</option>';

// Example months, shown only while nothing is saved. They are never stored.
function makeSample(){let s=7;const r=()=>(s=s*16807%2147483647)/2147483647,o={},now=today();
  const fixed=[[1,'Parkview Apartments Rent',-145000,'Housing'],[1,'Payroll Direct Deposit',231000,INCOME],[15,'Payroll Direct Deposit',231000,INCOME],[4,'City Electric',-9240,'Utilities and phone'],[6,'Brightline Internet',-6500,'Utilities and phone'],[8,'Auto Insurance',-11820,'Loans and insurance'],[12,'Streamly',-1599,'Subscriptions'],[14,'Tunebox',-1199,'Subscriptions'],[20,'Transfer to Savings',-30000,MOVE],[10,'Riverside Gym',-3500,'Health']];
  const loose=[['Greenleaf Market','Groceries',7200,6],['Corner Grocer','Groceries',2600,4],['Blue Door Cafe','Eating out',1150,6],['Taqueria Sol','Eating out',2300,3],['Noodle House','Eating out',3100,2],['Harbor Fuel','Transport',4100,3],['Downtown Parking','Transport',900,2],['Oak & Pine Home','Shopping',5400,2],['Page Turner Books','Shopping',2400,1],['Lakeside Cinema','Entertainment',2900,1],['Main St Pharmacy','Health',1800,1],['JT Services 0482','Needs a category',4600,1]];
  for(let k=-5;k<=0;k++){const m=shift(now.slice(0,7),k),last=new Date(day(m).getFullYear(),day(m).getMonth()+1,0).getDate(),put=(d,n,a,c)=>{const dt=m+'-'+pad(Math.min(d,last));if(dt<=now)(o[m]??={})['s'+hash(m+d+n+a)]={d:dt,n,a,c,s:c===INCOME||c==='Housing'||c===MOVE?'Checking':'Credit card'}};
    for(const f of fixed)put(...f);const busy=.8+r()*.45;for(const[n,c,a,q]of loose)for(let i=0;i<q;i++)put(1+Math.floor(r()*last),n,-Math.round(a*busy*(.6+r()*.9)),c)}
  return o}

function render(){
  const list=live(ym),now=today(),cur=ym===now.slice(0,7),prev=shift(ym,-1),pl=live(prev),cut=cur?+now.slice(8):31,cmp=pl.filter(t=>+t.d.slice(8)<=cut),sum=total(list),was=total(cmp),mo=mname(ym);
  $('mon').textContent=mname(ym,{month:'long',year:'numeric'});
  const have=Object.keys(months).filter(m=>live(m).length).sort(),maxM=[now.slice(0,7),...have].sort().pop();
  $('back').disabled=!have.length||ym<=have[0];$('fwd').disabled=ym>=maxM;
  $('add').disabled=$('imp').disabled=!ready;
  $('head').textContent=list.length?(cur?`You've spent ${money(sum,1)} so far in ${mo}`:`You spent ${money(sum,1)} in ${mo}`):`Nothing in ${mo} yet`;
  const inc=list.filter(isIn).reduce((s,t)=>s+t.a,0),diff=sum-was,todo=list.filter(t=>t.c===TODO).length;
  $('sub').textContent=[cmp.length&&list.length?`That is ${money(Math.abs(diff),1)} ${diff>0?'more':'less'} than ${cur?'by this day in':'in'} ${mname(prev)}.`:'',inc?`${money(inc,1)} came in.`:'',todo?`${todo} transaction${todo>1?'s need':' needs'} a category.`:''].filter(Boolean).join(' ');
  const six=[-5,-4,-3,-2,-1,0].map(k=>shift(ym>shift(maxM,-6)?maxM:ym,k)),tot=six.map(m=>total(live(m))),top=Math.max(...tot,1);
  $('trend').innerHTML=six.map((m,i)=>`<button id="b${m}" data-m="${m}" aria-current="${m===ym}" title="${mname(m)}: ${money(tot[i])}" aria-label="${mname(m,{month:'long',year:'numeric'})}, spent ${money(tot[i])}">${tot[i]>0?money(tot[i],1):''}<i style="height:${Math.max(0,tot[i]/top*60)}%"></i><span>${mname(m,{month:'short'})}</span></button>`).join('');
  const c=[...byCat(list)].sort((a,b)=>b[1]-a[1]),p=byCat(cmp),big=Math.max(...c.map(x=>x[1]),...c.map(x=>p.get(x[0])||0),1);
  if(when==='month'&&filter&&!list.some(t=>t.c===filter))filter='';
  $('key').innerHTML=cmp.length&&c.length?`<b></b>${esc(mname(prev))}${cur?' by this day':''}. Tap a category to see only that.`:'';
  const hue=hues();drawPie(c,hue);
  $('cats').innerHTML=c.map(([k,v])=>{const w=p.get(k)||0;return`<button data-c="${esc(k)}" aria-pressed="${filter===k}" title="${esc(k)}: ${money(v)}, ${mname(prev)} ${money(w)}"><span class="r"><span><i class="dot" style="background:var(--${hue.get(k)||'c0'})"></i>${esc(k)}</span><span class="n">${money(v)}</span></span><span class="track"><i style="width:${Math.max(0,v/big*100)}%"></i>${w>0?`<b style="left:${w/big*100}%"></b>`:''}</span></button>`}).join('')||'<p class="empty">Your categories appear here once there is spending this month.</p>';
  drawList();drawBalance()}

const cents=v=>{const c=toCents(v);return c===null?null:Math.abs(c)};
const ORDER={new:(a,b)=>b.d.localeCompare(a.d)||a.a-b.a,old:(a,b)=>a.d.localeCompare(b.d)||a.a-b.a,big:(a,b)=>Math.abs(b.a)-Math.abs(a.a)||b.d.localeCompare(a.d),small:(a,b)=>Math.abs(a.a)-Math.abs(b.a)||b.d.localeCompare(a.d),name:(a,b)=>cleanName(a.n).localeCompare(cleanName(b.n))||b.d.localeCompare(a.d)};
function pool(){if(when==='month')return live(ym);const all=Object.keys(months).sort();return(when==='all'?all:all.filter(m=>m>shift(ym,-+when)&&m<=ym)).flatMap(live)}
// Keep each menu's choices in step with the data without disturbing one that is in use.
function fill(el,opts,v){const h=opts.map(([k,l])=>`<option value="${esc(k)}">${esc(l)}</option>`).join('');if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}el.value=v}
// A category keeps its colour from month to month: the eight largest over all months get one each, and the rest share grey.
function hues(){return new Map([...byCat(Object.keys(months).flatMap(live))].filter(x=>x[1]>0&&x[0]!==TODO).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k],i)=>[k,'c'+(i+1)]))}
let slices=[];
function drawPie(c,hue){const sum=c.reduce((s,x)=>s+Math.max(0,x[1]),0);$('pie').hidden=!sum;$('ptip').textContent='';if(!sum)return;
  slices=[...hue].map(([k,h])=>({k,h,v:c.find(x=>x[0]===k)?.[1]||0}));const rest=c.filter(x=>!hue.has(x[0])&&x[1]>0);
  if(rest.length)slices.push({k:rest.length===1?rest[0][0]:'Everything else',h:'c0',v:rest.reduce((s,x)=>s+x[1],0),many:rest.length>1&&rest.map(x=>x[0])});
  slices=slices.filter(x=>x.v>0);let a=-Math.PI/2;const P=(t,r)=>(110+r*Math.cos(t)).toFixed(2)+' '+(110+r*Math.sin(t)).toFixed(2);
  $('pies').innerHTML=slices.map((x,i)=>{const f=x.v/sum,b=a+f*2*Math.PI,m=(a+b)/2,pct=Math.round(f*100),on=!filter||filter===x.k||x.many&&x.many.includes(filter);
    const shape=f>.9999?'<circle cx="110" cy="110" r="104"/>':`<path d="M110 110L${P(a,104)}A104 104 0 ${f>.5?1:0} 1 ${P(b,104)}Z"/>`;a=b;const[tx,ty]=P(m,f>.9999?0:72).split(' ');
    return`<g data-i="${i}" fill="var(--${x.h})" opacity="${on?1:.35}">${shape}${pct>=6?`<text x="${tx}" y="${+ty+5}" fill="var(--${x.h}t)">${pct}%</text>`:''}</g>`}).join('');
  $('pies').setAttribute('aria-label','Pie chart of spending: '+slices.map(x=>x.k+' '+Math.round(x.v/sum*100)+'%').join(', '));slices.sum=sum;slices.back=-c.reduce((s,x)=>s+Math.min(0,x[1]),0);pieTip(null)}
function pieTip(x){$('ptip').innerHTML=x?`<strong>${esc(x.k)}</strong><span>${money(x.v)}</span><span>${(x.v/slices.sum*100).toFixed(1)}% of spending</span>${x.many?`<span class="soft">${esc(x.many.join(', '))}</span>`:''}`:`<strong>${esc(mname(ym))}</strong><span>${money(slices.sum)}</span>${slices.back?`<span class="soft">before ${money(slices.back)} in refunds</span>`:''}<span class="soft">Point at a slice for its amount, or tap one to see its transactions.</span>`}

function drawList(){
  const list=pool(),q=query.trim().toLowerCase(),min=cents(lo),max=cents(hi),accts=[...new Set(Object.keys(months).flatMap(live).map(t=>t.s||''))].filter(Boolean).sort();
  if(acct&&!accts.includes(acct))acct='';
  fill($('fcat'),[['','All categories'],...cats().map(c=>[c,c])],filter);fill($('facct'),[['','All accounts'],...accts.map(a=>[a,a])],acct);$('facctl').hidden=accts.length<2&&!acct;
  $('fwhen').value=when;$('fdir').value=dir;$('sort').value=sort;
  const show=list.filter(t=>(!filter||t.c===filter)&&(!acct||t.s===acct)&&(!dir||(dir==='in'?t.a>0:dir==='out'?t.a<0:!!t.p))&&(min===null||Math.abs(t.a)>=min)&&(max===null||Math.abs(t.a)<=max)&&(!q||(t.n+' '+t.c+' '+(t.s||'')+' '+(Math.abs(t.a)/100).toFixed(2)).toLowerCase().includes(q))).sort(ORDER[sort]||ORDER.new);
  const on=[filter,when!=='month',dir,acct,min!==null,max!==null].filter(Boolean).length,any=on||q;
  $('ftog').textContent=on?`Filters (${on})`:'Filters';$('clr').hidden=!any;
  $('lh').innerHTML=`${filter?esc(filter):'Transactions'} <span class="soft">${show.length.toLocaleString('en-US')}</span>`;
  const out=show.reduce((s,t)=>s+(t.a<0?-t.a:0),0),inn=show.reduce((s,t)=>s+(t.a>0?t.a:0),0);
  $('sum').textContent=any&&show.length?[out?money(out)+' out':'',inn?money(inn)+' in':''].filter(Boolean).join(', ')+(show.some(t=>t.c===MOVE)?', including transfers':''):'';
  const byC=sort==='cat',byD=sort==='new'||sort==='old',net=l=>l.reduce((s,t)=>s+t.a,0),amt=a=>(a>0?'+':'')+money(a),yr=when!=='month';
  const g=new Map;for(const t of show){const k=byC?t.c:byD?t.d:'';g.has(k)?g.get(k).push(t):g.set(k,[t])}
  const keys=[...g.keys()];if(byC)keys.sort((a,b)=>net(g.get(a))-net(g.get(b)));
  let left=shown,html='';for(const k of keys){if(left<=0)break;const l=g.get(k),part=l.slice(0,left);left-=part.length;
    if(k)html+=`<h3><span>${byC?esc(k):day(k).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',...(yr?{year:'numeric'}:{})})}</span>${byC?`<span class="n">${amt(net(l))}</span>`:''}</h3>`;
    html+=part.map(t=>`<div class="tx"><button class="who" data-e="${esc(t.id)}" data-m="${t.m}" title="${esc(t.n)}">${esc(cleanName(t.n))}<small>${esc([byD?'':mname(t.d,{month:'short',day:'numeric',...(yr?{year:'numeric'}:{})}),t.s||'',t.p?'pending':''].filter(Boolean).join(', '))}</small></button><select id="c-${esc(t.id)}" data-t="${esc(t.id)}" data-m="${t.m}" class="${t.c===TODO?'todo':''}" aria-label="Category for ${esc(cleanName(t.n))}">${options(t.c)}</select><span class="n">${amt(t.a)}</span></div>`).join('')}
  $('list').innerHTML=html||`<p class="empty">${list.length?'Nothing matches these filters.':'There are no transactions here yet.'}</p>`;
  $('more').hidden=show.length<=shown;$('more').textContent=`Show more (${(show.length-shown).toLocaleString('en-US')} left)`}

// Balances. The bank gives only today's balance, so earlier ones are worked out by undoing each posted transaction.
// b keeps the bank's amount when the owner edits one; x:1 (deleted here) still counts because the money did move.
function history(){const bal=settings.bank?.balances;if(!bal?.length)return null;const by={};let first='9';
  for(const m in months)for(const[id,t]of Object.entries(months[m]))if(id[0]==='p'&&!t.p&&t.x!==2){by[t.d]=(by[t.d]||0)+(t.b??t.a);if(t.d<first)first=t.d}
  if(first==='9')return null;const now=bal.reduce((s,b)=>s+b.c,0),days=[],d=day(iso(new Date(settings.bank.synced)));let v=now;
  for(let k=iso(d);k>=first;d.setDate(d.getDate()-1),k=iso(d)){days.push([k,v]);v-=by[k]||0}
  days.reverse();const at=Object.fromEntries(days),before=v;
  const rows=[...new Set(days.map(x=>x[0].slice(0,7)))].map(m=>{const l=days.filter(x=>x[0].startsWith(m)),y=iso(new Date(day(l[0][0]).getTime()-432e5)),start=at[y]??before;return{m,start,end:l.at(-1)[1],part:l[0][0].slice(8)!=='01'}});
  return{now,days,rows,names:bal.map(b=>b.s),bal}}
let H=null,want=false;
function drawBalance(){H=history();$('tabs').hidden=!H;if(!H)view='spend';
  for(const b of $('tabs').children)b.setAttribute('aria-current',b.dataset.v===view);$('spend').hidden=view!=='spend';$('bal').hidden=view!=='bal';if(view!=='bal')return;
  const cur=ym===today().slice(0,7),row=H.rows.find(x=>x.m===ym),yr=ym.slice(0,4),yrs=H.rows.filter(x=>x.m.startsWith(yr)),y0=yrs[0],end=row?.end;
  $('bh').textContent=row?(cur?`You have ${money(end,1)} right now`:`You ended ${mname(ym)} with ${money(end,1)}`):`No balance for ${mname(ym)}`;
  const pend=Object.keys(months).flatMap(live).filter(t=>t.p).reduce((s,t)=>s+t.a,0);
  $('bs').textContent=(H.bal.length>1?`Total across ${new Intl.ListFormat('en-US').format(H.bal.map(b=>b.s+(cur?` (${money(b.c,1)})`:'')))}.`:`This covers ${H.names[0]}.`)+(cur&&pend?` Pending transactions will ${pend<0?'take off':'add'} about ${money(Math.abs(pend),1)} more.`:'');
  const tile=(l,x)=>{const c=end-x;return`<div><p>${esc(l)}</p><strong>${money(x,1)}</strong><p>${c===0?'No change since':`${money(Math.abs(c),1)} ${c>0?'more':'less'} ${cur?'now':'by the end of '+esc(mname(ym))}`}</p></div>`};
  $('tiles').innerHTML=row?(y0.part?'':tile('Start of '+yr,y0.start))+(row.part?'':tile('Start of '+mname(ym),row.start)):'';
  $('bct').textContent=(H.bal.length>1?'Total balance':'Balance')+' at the end of each day, '+yr;
  $('brows').innerHTML=H.rows.filter(x=>!x.part).reverse().map(x=>`<tr${x.m===ym?' aria-current="true"':''}><td><button class="link" data-m="${x.m}">${mname(x.m,{month:'short',year:'numeric'})}</button></td><td class="n">${money(x.start)}</td><td class="n">${x.end>x.start?'+':''}${money(x.end-x.start)}</td><td class="n">${money(x.end)}</td></tr>`).join('');
  drawLine()}
let L=null;
function drawLine(){const el=$('line');if(!H||view!=='bal')return;const W=el.clientWidth,h=el.clientHeight,yr=ym.slice(0,4),pts=H.days.filter(d=>d[0].startsWith(yr));L=null;$('tip').hidden=true;if(!W||pts.length<2){el.innerHTML='';return}
  const lo=Math.min(0,...pts.map(p=>p[1])),hi=Math.max(...pts.map(p=>p[1]),100),raw=(hi-lo)/4,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(k=>k*mag).find(k=>k>=raw),a=Math.floor(lo/step)*step,b=Math.ceil(hi/step)*step;
  const l=62,R=W-10,T=12,B=h-28,x=i=>l+(R-l)*i/(pts.length-1),y=v=>B-(B-T)*(v-a)/(b-a);let g='';
  for(let v=a;v<=b+1;v+=step)g+=`<line x1="${l}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="var(${Math.abs(v)<1?'--soft':'--rule'})"/><text x="${l-8}" y="${y(v)+4}" text-anchor="end">${money(v,1)}</text>`;
  const ms=[...new Set(pts.map(p=>p[0].slice(0,7)))],i0=m=>pts.findIndex(p=>p[0].startsWith(m)),gap=(R-l)/pts.length*30,every=gap<34?gap<17?3:2:1;
  const s0=i0(ym);if(s0>=0){const n=pts.filter(p=>p[0].startsWith(ym)).length;g=`<rect x="${x(s0)}" y="${T}" width="${Math.max(2,x(s0+n-1)-x(s0))}" height="${B-T}" fill="var(--pale)" opacity=".55"/>`+g}
  ms.forEach((m,k)=>{if(k%every===0&&x(i0(m))<R-20)g+=`<text x="${x(i0(m))}" y="${h-8}">${mname(m,{month:'short'})}</text>`});
  const path=pts.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p[1]).toFixed(1)).join('');
  el.innerHTML=g+`<path d="${path}" fill="none" stroke="var(--teal)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><g id="hair"><line y1="${T}" y2="${B}" stroke="var(--soft)"/><circle r="5" fill="var(--teal)" stroke="var(--bg)" stroke-width="2"/></g>`;
  el.setAttribute('aria-label',`Line chart of the daily balance in ${yr}, from ${money(pts[0][1])} to ${money(pts.at(-1)[1])}. Monthly figures are in the table below.`);
  L={pts,x,y,l,R,i:pts.length-1};point(L.i,false)}
function point(i,show=true){if(!L)return;i=Math.max(0,Math.min(L.pts.length-1,i));L.i=i;const[d,v]=L.pts[i],X=L.x(i),h=$('hair');h.firstChild.setAttribute('x1',X);h.firstChild.setAttribute('x2',X);h.firstChild.style.display=show?'':'none';h.lastChild.setAttribute('cx',X);h.lastChild.setAttribute('cy',L.y(v));
  const t=$('tip');t.hidden=!show;t.textContent=day(d).toLocaleDateString('en-US',{month:'short',day:'numeric'})+': '+money(v);t.style.left=Math.max(0,Math.min($('line').clientWidth-t.offsetWidth,X-t.offsetWidth/2))+'px'}

// Saving. Each month is one document; only changed transactions are merged into it.
function save(patch,set){ // patch: {ym:{id:tx}}
    for(const m in patch)months[m]={...months[m],...patch[m]};
  if(set){for(const k in set)settings={...settings,[k]:{...settings[k],...set[k]}}}
  render();if(sample||!col)return Promise.resolve(true);
  const whole={},setAll=structuredClone(settings);for(const m in patch)whole[m]=structuredClone(months[m]);busy++;
  const run=async()=>{for(const m in patch){const ref=col.doc('m-'+m);if(saved.has(m))await ref.update({tx:patch[m]});else{await ref.set({tx:whole[m]});saved.add(m)}}
    if(set){const ref=col.doc('settings');if(saved.has('settings'))await ref.update(set);else{await ref.set(setAll);saved.add('settings')}}return true};
  const p=chain.then(run).catch(e=>{console.error(e);toast("That change couldn't be saved. Reload the page to see what is stored.");return false}).finally(()=>{if(!--busy&&held){const h=held;held=null;apply(h)}});chain=p;return p}
const saved=new Set;let busy=0,held=null,apply=()=>{};
let tt;function toast(msg,acts=[]){clearTimeout(tt);const t=$('toast');t.innerHTML='<span></span>';t.firstChild.textContent=msg;for(const[l,f]of[...acts,['Close',()=>{}]]){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{t.hidden=true;f()};t.append(b)}t.hidden=false;tt=setTimeout(()=>t.hidden=true,12000)}

const strip=({id,m,...t})=>t;
function move(id,to,m=ym){const t=months[m]?.[id];if(!t||t.c===to)return render();const from=t.c,key=merchant(t.n);
  save({[m]:{[id]:{...t,c:to}}});$('c-'+id)?.focus({preventScroll:true});
  const same=Object.keys(months).flatMap(k=>live(k).filter(x=>x.id!==id&&x.c!==to&&merchant(x.n)===key).map(x=>[k,x]));
  const old=settings.rules?.[key]||'',label=cleanName(t.n);
  toast(`Moved to ${to}.`,[[same.length?`Do this for all ${same.length+1} from ${key}`:`Always do this for ${key}`,()=>{const p={},u={[m]:{[id]:t}};for(const[k,x]of same){(p[k]??={})[x.id]={...strip(x),c:to};(u[k]??={})[x.id]=strip(x)}save(p,{rules:{[key]:to}});toast(`${label} will always go to ${to}.`,[['Undo',()=>save(u,{rules:{[key]:old}})]])}],['Undo',()=>save({[m]:{[id]:{...t,c:from}}})]])}

function newCat(done){after=done;$('cn').value='';$('dc').showModal()}
$('fc').onsubmit=e=>{e.preventDefault();const n=$('cn').value.trim().replace(/\s+/g,' ');if(!n||n==='+'||n==='__proto__')return;const hit=cats().find(c=>c.toLowerCase()===n.toLowerCase());const f=after;after=null;$('dc').close();if(!hit)save({},{cats:{[n]:true}});f?.(hit||n)};
$('xc').onclick=()=>$('dc').close();$('dc').onclose=()=>{if(after){after=null;render()}};

function openEdit(id,v,m=ym){const t=id?months[m][id]:null;editing=id?{id,m}:null;$('deh').textContent=id?'Edit transaction':'Add a transaction';$('raw').textContent=t&&cleanName(t.n)!==t.n?'From the bank: '+t.n:'';$('en').value=v?.en??(t?.n||'');$('ea').value=v?.ea??(t?(Math.abs(t.a)/100).toFixed(2):'');$('es').value=v?.es??(t?.a>0?'1':'-1');$('ed').value=v?.ed??(t?.d||'');$('ec').innerHTML=options(v?.ec??(t?.c||'Other'));$('ee').textContent='';$('del').hidden=!id;$('de').showModal()}
let lastCat='Other';$('ec').onfocus=()=>lastCat=$('ec').value;
$('ec').onchange=()=>{if($('ec').value==='+'){$('ec').value=lastCat;newCat(n=>{$('ec').innerHTML=options(n)})}else lastCat=$('ec').value};
$('fe').onsubmit=e=>{e.preventDefault();const a=toCents($('ea').value),d=toDate($('ed').value),n=$('en').value.trim();if(!n||!a||!d){$('ee').textContent='Enter a name, a date and an amount such as 24.50.';return}
  const old=editing&&months[editing.m][editing.id],t={s:old?.s||'Added by hand',n,d,a:Math.abs(a)*+$('es').value,c:$('ec').value,...(old&&editing.id[0]==='p'?{p:old.p||0,b:editing.m===d.slice(0,7)?old.b??old.a:0}:{})},m=d.slice(0,7),id=editing?.id||'h'+hash(Date.now()+n+Math.random()),p={[m]:{[id]:t}};
  if(editing&&editing.m!==m)p[editing.m]={[id]:{...old,x:1}};$('de').close();leaveSample();if(when==='month')ym=m;save(p)};
$('xe').onclick=()=>$('de').close();
$('del').onclick=()=>{const{id,m}=editing,t=months[m][id];$('de').close();save({[m]:{[id]:{...t,x:1}}});toast('Deleted.',[['Undo',()=>save({[m]:{[id]:{...t,x:0}}})]])};

// Editing an example stays an example; adding or importing something real clears the examples.
function leaveSample(){if(sample&&!editing){sample=false;months={};settings={};note()}}
function note(){const n=$('note'),b=settings.bank||{};$('imp').hidden=!!b.synced;$('fresh').textContent=b.synced?'Updated from your bank '+new Date(b.synced).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
  if(b.problem&&!sample){n.hidden=false;n.textContent='Your bank wants you to sign in again before new transactions can arrive. Open Bank connection to sign in.';return}
  n.hidden=!sample&&!!col;n.textContent=sample?'These are example transactions. Import a file from your bank and they will be replaced with yours.'+(col?'':' Saving is not available in this browser window.'):'Saving is not available here, so changes will be lost when you close the page.'}

function preview(){const el=$('prev');$('doimp').disabled=true;if(!bank){el.innerHTML='';return}
  const f=$('flip').checked?-1:1,rows=withIds(bank.rows).map(r=>({...r,a:r.a*f})),store=sample?{}:months,fresh=rows.filter(r=>!store[r.d.slice(0,7)]?.[r.id]),ds=rows.map(r=>r.d).sort(),dup=rows.length-fresh.length;
  bank.fresh=fresh;const nice=d=>day(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  el.innerHTML=`<p><strong>${fresh.length} new transaction${fresh.length===1?'':'s'}</strong>, ${nice(ds[0])} to ${nice(ds.at(-1))}.${dup?` ${dup} already imported.`:''}${bank.bad?` ${bank.bad} row${bank.bad>1?'s':''} couldn't be read and will be left out.`:''}</p>`+fresh.slice(0,4).map(r=>`<div><span>${esc(cleanName(r.n))}</span><span class="n">${r.a>0?'+':''}${money(r.a)}</span></div>`).join('');
  $('flipl').hidden=false;$('doimp').disabled=!fresh.length;$('doimp').textContent=fresh.length?`Import ${fresh.length}`:'Import'}
$('imp').onclick=()=>{bank=null;$('file').value='';$('flip').checked=false;$('flipl').hidden=true;$('doimp').textContent='Import';preview();$('di').showModal()};
$('ximp').onclick=()=>$('di').close();$('flip').onchange=preview;
$('file').onchange=async()=>{const f=$('file').files[0];bank=null;preview();if(!f)return;try{if(f.size>5e6)throw Error('That file is larger than 5 MB. Try a shorter date range.');bank=readBank(await f.text());$('flip').checked=bank.swap;preview()}catch(e){$('flipl').hidden=true;$('prev').textContent=e.message}};
$('doimp').onclick=async()=>{const rows=bank?.fresh;if(!rows?.length)return;const s=$('acct').value.trim()||'Checking';editing=null;$('di').close();leaveSample();const p={};
  for(const r of rows)(p[r.d.slice(0,7)]??={})[r.id]={d:r.d,n:r.n,a:r.a,c:guess(r.n,r.a,settings.rules,r.h),s};
  ym=Object.keys(p).sort().pop();filter='';when='month';const ok=await save(p);const left=rows.filter(r=>p[r.d.slice(0,7)][r.id].c===TODO).length;if(ok)toast(`Imported ${rows.length}. ${left?left+' still need a category.':'All of them have a category.'}`)};

const at=e=>{if(!L)return;const r=$('line').getBoundingClientRect();point(Math.round((e.clientX-r.left-L.l)/(L.R-L.l)*(L.pts.length-1)))};
$('line').onpointermove=$('line').onpointerdown=at;$('line').onpointerleave=e=>{if(e.pointerType==='mouse'&&L)point(L.pts.length-1,false)};
$('line').onkeydown=e=>{const k={ArrowLeft:-1,ArrowRight:1,PageUp:-30,PageDown:30}[e.key];if(k&&L){e.preventDefault();point(L.i+k)}};
const sizeWatch=new ResizeObserver(()=>drawLine());sizeWatch.observe($('line'));
$('tabs').onclick=e=>{const b=e.target.closest('[data-v]');if(b){view=b.dataset.v;try{history_(view)}catch{}render()}};
const history_=v=>location.hash=v==='bal'?'balance':'spending';
addEventListener('hashchange',()=>{const v=location.hash==='#balance'?'bal':'spend';if(v!==view){view=v;render()}});
$('brows').onclick=e=>{const b=e.target.closest('[data-m]');if(b){ym=b.dataset.m;render();$('brows').querySelector(`[data-m="${ym}"]`)?.focus({preventScroll:true})}};
$('back').onclick=()=>{ym=shift(ym,-1);render()};$('fwd').onclick=()=>{ym=shift(ym,1);render()};
$('add').onclick=()=>{openEdit(null);$('ed').value=ym===today().slice(0,7)?today():ym+'-01'};
$('trend').onclick=e=>{const b=e.target.closest('[data-m]');if(b){ym=b.dataset.m;render();$('b'+ym)?.focus()}};
$('cats').onclick=e=>{const b=e.target.closest('[data-c]');if(b){const c=b.dataset.c;filter=filter===c&&when==='month'?'':c;when='month';shown=150;render();[...$('cats').children].find(x=>x.dataset.c===c)?.focus()}};
const redraw=()=>{shown=150;render()};
$('fcat').onchange=e=>{filter=e.target.value;if(filter&&when==='month'&&!live(ym).some(t=>t.c===filter)){toast(`Nothing in ${filter} in ${mname(ym)}. Try a longer period.`);filter=''}redraw()};
$('fwhen').onchange=e=>{when=e.target.value;redraw()};$('fdir').onchange=e=>{dir=e.target.value;redraw()};$('facct').onchange=e=>{acct=e.target.value;redraw()};
$('flo').oninput=e=>{lo=e.target.value;shown=150;drawList()};$('fhi').oninput=e=>{hi=e.target.value;shown=150;drawList()};
const slice=e=>{const g=e.target.closest('[data-i]');return g?slices[g.dataset.i]:null};
$('pies').onpointerover=e=>{if(e.pointerType==='mouse')pieTip(slice(e))};$('pies').onpointerleave=e=>{if(e.pointerType==='mouse')pieTip(null)};
$('pies').onclick=e=>{const x=slice(e);if(!x)return;if(!x.many){filter=filter===x.k&&when==='month'?'':x.k;when='month';shown=150;render()}pieTip(x)};
$('ftog').onclick=()=>{const p=$('fpan');p.hidden=!p.hidden;$('ftog').setAttribute('aria-expanded',!p.hidden)};
$('clr').onclick=()=>{filter=dir=acct=lo=hi=query='';when='month';$('q').value=$('flo').value=$('fhi').value='';redraw();$('ftog').focus()};
$('more').onclick=()=>{const n=shown;shown+=150;drawList();$('list').querySelectorAll('.who')[n]?.focus({preventScroll:true})};
$('q').oninput=()=>{query=$('q').value;shown=150;drawList()};
$('sort').onchange=()=>{sort=$('sort').value;shown=150;try{localStorage.setItem('spend-sort',sort)}catch{}drawList()};
$('list').onclick=e=>{const b=e.target.closest('[data-e]');if(b&&ready)openEdit(b.dataset.e,null,b.dataset.m)};
$('list').onchange=e=>{const s=e.target.closest('[data-t]');if(!s)return;const{t:id,m}=s.dataset;if(s.value==='+'){newCat(n=>move(id,n,m))}else move(id,s.value,m)};

function showSample(){sample=true;months=makeSample();ready=true;$('app').hidden=false;note();render()}
async function start(d){
  try{sort=localStorage.getItem('spend-sort')||(localStorage.getItem('spend-group')==='cat'?'cat':'new')}catch{}
  want=location.hash==='#balance';
  if(d?.ym){({ym,filter,query}=d);sort=d.sort||sort;when=d.when||when;dir=d.dir||'';acct=d.acct||'';lo=d.lo||'';hi=d.hi||'';$('q').value=query;$('flo').value=lo;$('fhi').value=hi;if(d.open){$('fpan').hidden=false;$('ftog').setAttribute('aria-expanded',true)}}
  const reopen=()=>{if(d?.edit&&!$('de').open){const e=d.edit;d.edit=null;const m=e.m||ym;if(!e.id||months[m]?.[e.id])openEdit(e.id,e,m)}};render();
  let uid=null,db=null;const slow=setTimeout(()=>{if(!ready)$('note').textContent="Your saved transactions can't be reached yet. Still trying…"},10000);
  try{const[b,u]=await Promise.all([window.store?.use('db'),window.store?.use('user')]);db=b;uid=await u?.id()}catch(e){console.error(e)}
  if(!db||!uid){clearTimeout(slow);showSample();return reopen()}
  // While our own writes are going out, hold back snapshots: they can show only part of an import.
  apply=s=>{
    if(busy){held=s;return}
    if(s.metadata.fromCache&&!s.docs.length)return; // not an answer yet
    const nm={};let ns={};for(const x of s.docs){saved.add(x.id==='settings'?'settings':x.id.slice(2));if(x.id==='settings')ns=structuredClone(x.data());else if(/^m-\d{4}-\d\d$/.test(x.id))nm[x.id.slice(2)]={...x.data().tx}}
    col=db.collection('data/users/'+uid);
    if(!s.metadata.fromCache){clearTimeout(slow);ready=true}
    if(!Object.keys(nm).length){if(!sample&&!Object.keys(months).length)showSample();else note()}
    else{sample=false;months=nm;settings=ns;if(want){want=false;view='bal'}$('app').hidden=false;note();
      const f=document.activeElement?.id;render();if(f?.startsWith('c-'))$(f)?.focus({preventScroll:true})}
    if(ready)reopen()};
  db.collection('data/users/'+uid).onSnapshot(s=>apply(s),e=>{console.error(e);clearTimeout(slow);ready=false;$('note').hidden=false;$('note').textContent='Your saved transactions could not be loaded. Reload the page to try again.';render()})}
start();
}
