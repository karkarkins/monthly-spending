// Talks to Plaid: links a bank, and turns its transactions into the app's own format.
const {guess,merchant,TODO,INCOME,MOVE}=require('./logic.js');
const HOST=process.env.PLAID_HOST||'https://production.plaid.com';
async function call(keys,p,body){const r=await fetch(HOST+p,{method:'POST',headers:{'Content-Type':'application/json','PLAID-CLIENT-ID':keys.id,'PLAID-SECRET':keys.secret},body:JSON.stringify(body)});const t=await r.text();let j;try{j=JSON.parse(t)}catch{throw Error(`Plaid could not be reached (HTTP ${r.status}).`)}
  if(!r.ok){const e=Error(`Plaid said: ${j.error_message||j.error_code||r.status}`);e.code=j.error_code;throw e}return j}

const DETAIL={FOOD_AND_DRINK_GROCERIES:'Groceries',LOAN_PAYMENTS_CREDIT_CARD_PAYMENT:MOVE,LOAN_PAYMENTS_MORTGAGE_PAYMENT:'Housing',RENT_AND_UTILITIES_RENT:'Housing',GENERAL_SERVICES_INSURANCE:'Loans and insurance',GENERAL_SERVICES_AUTOMOTIVE:'Transport',TRANSFER_OUT_WITHDRAWAL:'Fees and cash',PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS:'Health'};
const PRIMARY={INCOME,TRANSFER_IN:MOVE,TRANSFER_OUT:MOVE,LOAN_PAYMENTS:'Loans and insurance',BANK_FEES:'Fees and cash',ENTERTAINMENT:'Entertainment',FOOD_AND_DRINK:'Eating out',GENERAL_MERCHANDISE:'Shopping',HOME_IMPROVEMENT:'Housing',MEDICAL:'Health',PERSONAL_CARE:'Health',GENERAL_SERVICES:'Other',GOVERNMENT_AND_NON_PROFIT:'Other',TRANSPORTATION:'Transport',TRAVEL:'Travel',RENT_AND_UTILITIES:'Utilities and phone'};
const OWNMOVE=/transfer|\bxf\b|apple cash balance|dispute|savings/i;
function category(t,name,cents,rules){const k=merchant(t.shown); // the app remembers rules by the name it shows
  if(Object.hasOwn(rules,k)&&rules[k])return rules[k];
  // Money sent to a person could be rent or dinner, so leave it for the owner to sort.
  if(/zelle|venmo|cash ?app|apple cash sent/i.test(name))return TODO;
  const own=guess(name,cents);if(own===MOVE||own==='Subscriptions')return own; // Plaid has no "subscriptions" group
  const p=t.personal_finance_category||{},c=DETAIL[p.detailed]||PRIMARY[p.primary];
  // Plaid files some purchases and payment plans as transfers, which would hide them from the totals.
  if(c===MOVE&&p.detailed!=='LOAN_PAYMENTS_CREDIT_CARD_PAYMENT'&&!OWNMOVE.test(name))return TODO;
  if(c&&!(c===INCOME&&cents<0))return c;return own}

// Without an item this links a new bank. With one it repairs that connection, or changes its shared accounts.
async function link(keys,item,what){const b={client_name:'Monthly spending',language:'en',country_codes:['US'],user:{client_user_id:'owner'},hosted_link:{url_lifetime_seconds:14400}};
  if(item){b.access_token=item.token;if(what==='accounts')b.update={account_selection_enabled:true}}else{b.products=['transactions'];b.transactions={days_requested:365}}
  const r=await call(keys,'/link/token/create',b);return{token:r.link_token,url:r.hosted_link_url}}
async function finish(keys,pending){
  const r=await call(keys,'/link/token/get',{link_token:pending.token}),done=(r.link_sessions||[]).filter(x=>x.finished_at);
  if(pending.item)return{done:!!done.length};
  const got=done.flatMap(x=>x.results?.item_add_results||[])[0];if(!got)return{done:false};
  const x=await call(keys,'/item/public_token/exchange',{public_token:got.public_token});
  return{done:true,item:{token:x.access_token,id:x.item_id,bank:got.institution?.name||'',cursor:''}}}

const label=a=>((a.name||a.official_name||'Account')+(a.mask?' '+a.mask:'')).slice(0,40);
async function pages(keys,item){for(let tries=0;;tries++){let cursor=item.cursor||undefined;const o={added:[],modified:[],removed:[],accounts:[]};
  try{for(;;){const r=await call(keys,'/transactions/sync',{access_token:item.token,count:500,...(cursor?{cursor}:{}),options:{include_original_description:true}});
      o.added.push(...r.added);o.modified.push(...r.modified);o.removed.push(...r.removed);cursor=r.next_cursor;o.status=r.transactions_update_status;if(!r.has_more)break}
    return{...o,cursor}}
  catch(e){if(e.code!=='TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION'||tries>4)throw e}}}

// x:1 means the owner deleted it (it still happened, so it counts toward balances); x:2 means the bank withdrew it.
function plan(docs,res,rules){ // -> {ym:{id:partial tx}}
  const where=new Map,out={};for(const[k,d]of Object.entries(docs))if(/^m-/.test(k))for(const[id,t]of Object.entries(d.tx||{}))if(!t.x||!where.has(id))where.set(id,{m:k.slice(2),t});
  const put=(m,id,v)=>{(out[m]??={})[id]={...out[m]?.[id],...v}};
  const names=new Map(res.accounts.map(a=>[a.account_id,label(a)]));
  const gone=new Set(res.removed.map(r=>r.transaction_id));
  for(const t of new Map([...res.added,...res.modified].map(t=>[t.transaction_id,t])).values()){
    if(gone.has(t.transaction_id))continue;
    const id='p'+t.transaction_id,d=t.date,m=d.slice(0,7),a=-Math.round(t.amount*100),n=String(t.merchant_name||t.name||t.original_description||'Unknown').slice(0,200),had=where.get(id);
    const v={d,a,n,s:names.get(t.account_id)||'Account',p:t.pending?1:0};
    if(had?.t.b)v.b=null;                                        // the bank's own amount changed, so forget the old one
    if(had&&had.m===m){put(m,id,v);continue}                      // keep the category and any deletion
    if(had){put(had.m,id,{x:2});put(m,id,{...v,c:had.t.c,x:had.t.x||0});continue}
    const pend=t.pending_transaction_id&&where.get('p'+t.pending_transaction_id);
    if(pend){put(pend.m,'p'+t.pending_transaction_id,{x:2})}
    put(m,id,{...v,c:pend?pend.t.c:category({...t,shown:n},n+' '+(t.name||''),a,rules)})}
  for(const id of gone){const h=where.get('p'+id);if(h&&!h.t.x)put(h.m,'p'+id,{x:2})}
  return out}

// Everything new since the last visit, plus what each account holds now.
async function changes(keys,item){const r=await pages(keys,item);
  // Each page of /transactions/sync names only the accounts on that page, so ask for the full list.
  r.accounts=(await call(keys,'/accounts/get',{access_token:item.token})).accounts;
  // Pending items are not in these. Money owed on a card or loan is below zero.
  r.balances=r.accounts.filter(a=>a.balances?.current!=null).map(a=>({s:label(a),c:Math.round(a.balances.current*100)*(/credit|loan/.test(a.type)?-1:1)}));return r}
module.exports={link,finish,changes,plan};
