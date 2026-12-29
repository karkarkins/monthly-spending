// Pure helpers: reading bank files, cleaning names, choosing categories. No page access here.
const TODO='Needs a category', INCOME='Income', MOVE='Transfers';
const BASE=['Groceries','Eating out','Housing','Utilities and phone','Transport','Shopping','Health','Entertainment','Subscriptions','Travel','Loans and insurance','Fees and cash','Other'];
// First match wins, so narrower patterns come first.
const WORDS=[
 [MOVE,/\btransfer\b|payment received|payment.{0,6}thank you|credit c(ar)?d (payment|pmt)|credit crd|crcardpmt|crd epay|card (pmt|pymt)|cardmember serv/i],
 [INCOME,/payroll|direct dep|\bdfas\b|dividend|interest (paid|earned)|va benef|soc sec|\bssa\b|tax ref|\bsalary\b/i],
 ['Travel',/airline|airways|airbnb|\bhotel|marriott|hilton|hyatt|expedia|booking\.com|southwes|\bdelta air|vrbo/i],
 ['Eating out',/uber ?\*? ?eats|doordash|grubhub|restaurant|\bcafe\b|coffee|pizza|starbucks|mcdonald|chipotle|taco|burger|chick-?fil|wendy|dunkin|panera|subway|\bgrill\b|\bdiner\b|bakery|sushi|popeyes|domino/i],
 ['Groceries',/grocer|supermarket|safeway|kroger|trader joe|whole ?f(oo)?ds|\baldi\b|\blidl\b|publix|wegmans|food lion|harris teeter|\bh-?e-?b\b|commissary|instacart|sprouts|costco whse|sam'?s ?club|giant food/i],
 ['Transport',/\buber\b|\blyft\b|\bgas\b|\bfuel\b|\bshell\b|exxon|chevron|\bbp\b|sunoco|\bwawa\b|sheetz|parking|\btoll|e-?z ?pass|transit|\bmetro\b|amtrak|jiffy|autozone|car wash/i],
 ['Subscriptions',/netflix|spotify|hulu|disney ?(\+|plus)|\bhbo\b|youtube ?prem|apple\.com\/bill|audible|patreon|amazon prime|prime video|adobe|openai|anthropic|claude\.ai|icloud/i],
 ['Utilities and phone',/electric|\bpower\b|\benergy\b|\bwater\b|sewer|utilit|internet|comcast|xfinity|verizon|t-?mobile|\bat&?t\b|spectrum|\bcox\b|wireless/i],
 ['Housing',/\brent\b|mortgage|apartment|\bhoa\b|property m|home depot|lowe'?s/i],
 ['Loans and insurance',/insurance|geico|usaa|progressive|state farm|allstate|\bloan\b|navient|nelnet|mohela|auto pay/i],
 ['Health',/pharmacy|\bcvs\b|walgreens|rite aid|dental|dentist|doctor|medical|hospital|clinic|optical|\bgym\b|fitness/i],
 ['Entertainment',/cinema|theat(er|re)|\bamc\b|regal|steam ?games|playstation|xbox|nintendo|ticketmaster|concert|museum|bowling/i],
 ['Shopping',/amazon|amzn|walmart|wal-mart|\btarget\b|best buy|\betsy\b|\bebay\b|ikea|marshalls|t\.?j\.? ?maxx|\bross\b|\bnike\b|navy exchange|\bnex\b|clothing|bookstore|\bshop/i],
 ['Fees and cash',/\bfee\b|\batm\b|overdraft|withdrawal|interest charge|service charge/i]
];
const HINTS=[[INCOME,/income|paycheck/i],[MOVE,/transfer|credit card pay/i],['Groceries',/grocer/i],['Eating out',/restaurant|dining|food|coffee/i],['Transport',/gas|auto|transport|fuel|parking/i],['Travel',/travel|hotel|air/i],['Utilities and phone',/utilit|phone|internet|cable/i],['Housing',/rent|mortgage|home/i],['Loans and insurance',/loan|insurance/i],['Health',/health|medical|pharm|fitness/i],['Entertainment',/entertain|recreation/i],['Shopping',/shop|merch|cloth|electronic/i],['Fees and cash',/fee|cash|atm/i]];
const cleanName=s=>{const c=String(s).replace(/\s+/g,' ').trim().replace(/^POS (debit|credit|adjustment)?\s*-?\s*/i,'').replace(/^(visa )?(check|debit|credit) card( purchase)?\s*/i,'').replace(/^\d{4}\s*-?\s*/,'').replace(/^paid to\s*-\s*/i,'').replace(/^(SQ|TST|PP|PAYPAL)\s?\*\s*/i,'').replace(/^[-\s]+/,'');return c||String(s).trim()};
const merchant=s=>{const w=cleanName(s).toUpperCase().split(/[#*]/)[0].replace(/[^A-Z&' ]+/g,' ').trim().split(/ +/);return w.slice(0,/^(ZELLE|THE)$/.test(w[0])?4:2).join(' ')||cleanName(s).toUpperCase()};
function guess(name,cents,rules={},hint=''){
  const r=Object.hasOwn(rules,merchant(name))&&rules[merchant(name)];if(r)return r;
  for(const[c,re]of WORDS)if(re.test(name)&&!(c===INCOME&&cents<0))return c;
  if(hint)for(const[c,re]of HINTS)if(re.test(hint)&&!(c===INCOME&&cents<0))return c;
  return TODO}
function parseCSV(t){t=t.replace(/^\uFEFF/,'');const first=t.split(/\r?\n/).find(l=>l.trim())||'';const sep=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"'&&!f.trim()){q=true;f=''}else if(c===sep){row.push(f);f=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=c}
  row.push(f);rows.push(row);return rows.map(r=>r.map(x=>x.trim())).filter(r=>r.some(Boolean))}
function toDate(s){let y,m,d,x;if(x=/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s))[,y,m,d]=x;else if(x=/^(\d{1,2})[-/](\d{1,2})[-/](\d{4}|\d{2})\b/.exec(s)){[,m,d,y]=x;if(y.length===2)y='20'+y}else return null;
  const t=new Date(+y,m-1,+d);if(t.getMonth()!==m-1||t.getDate()!==+d)return null;return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')}
function toCents(s){s=String(s??'').trim();if(!s)return null;const neg=/^\(.*\)$|-/.test(s),v=s.replace(/[()$,\s+-]/g,'');if(!/^(\d+\.?\d*|\.\d+)$/.test(v))return null;const c=Math.round(parseFloat(v)*100);return neg?-c:c}
function hash(s){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return(4294967296*(2097151&b)+(a>>>0)).toString(36)}
// Returns {rows:[{d,n,a,h}],bad,swap} or throws an Error whose message can be shown to the person.
function readBank(text){
  const all=parseCSV(text),hi=all.slice(0,15).findIndex(r=>r.some(c=>/date/i.test(c))&&r.some(c=>/amount|debit|credit|withdraw|deposit/i.test(c)));
  if(hi<0)throw Error("This doesn't look like a transaction file. It needs a row of headings with a date and an amount.");
  const H=all[hi].map(x=>x.toLowerCase()),find=(...res)=>{for(const re of res){const i=H.findIndex(h=>re.test(h));if(i>=0)return i}return -1};
  const D=find(/^transaction date/,/^trans.*date/,/^date/,/date/),A=find(/^amount/,/^transaction amount/,/^(?!.*instructed).*amount/),I=find(/indicator/,/debit\s*\/\s*credit/,/^(transaction )?type$/),
    O=find(/^debit( amount)?$/,/withdraw/,/money out/),P=find(/^credit( amount)?$/,/deposit/,/money in/),N=find(/^description/,/merchant|payee/,/^name/,/descr|memo|details/),C=find(/category/);
  if(N<0)throw Error("I couldn't find a description column in this file.");
  if(A<0&&O<0&&P<0)throw Error("I couldn't find an amount column in this file.");
  const rows=[];let bad=0,signed=false,pos=0;
  for(const r of all.slice(hi+1)){const d=toDate(r[D]||'');let a=null;
    if(A>=0){a=toCents(r[A]);const w=I>=0?(r[I]||''):'';if(a!==null&&/^(debit|dr|d)$/i.test(w)){a=-Math.abs(a);signed=true}else if(a!==null&&/^(credit|cr|c)$/i.test(w)){a=Math.abs(a);signed=true}}
    else{const o=O>=0?toCents(r[O]):null,p=P>=0?toCents(r[P]):null;signed=true;if(o||p)a=Math.abs(p||0)-Math.abs(o||0)}
    if(!d||a===null||!r[N]){bad++;continue}
    if(a>0)pos++;rows.push({d,a,n:r[N].slice(0,200),h:C>=0?r[C]||'':''})}
  if(!rows.length)throw Error('I found the headings but no transactions I could read.');
  return{rows,bad,swap:!signed&&pos>rows.length*.7&&rows.length>3}}
// Same date, amount and description twice in one file are two real purchases, so they get different ids.
function withIds(rows){const seen={};return rows.map(r=>{const k=r.d+'|'+r.a+'|'+r.n.toUpperCase().replace(/\s+/g,' ');seen[k]=(seen[k]||0)+1;return{...r,id:'t'+hash(k+'|'+seen[k])}})}
if(typeof module!=='undefined')module.exports={guess,readBank,withIds,merchant,cleanName,toCents,toDate,TODO,INCOME,MOVE,BASE};
