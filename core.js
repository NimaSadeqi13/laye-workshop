(function(root){
const shops=['فروش تکی','خانواده','کارخونه','قطعات ماشینی (علی)'];
const priceSteps=Object.freeze([1000,5000,10000,50000,100000]);
const priceStep=d=>priceSteps.includes(d.priceRound)?d.priceRound:priceSteps[0];
const ceilSale=(value,step)=>Math.ceil(Number((value/step).toFixed(10)))*step;
const wholesaleStep=5000;
const defaultMarkup=Object.freeze({wholesale:50,retail:200});
const levels={simple:[50,200],medium:[50,200],fine:[50,200]};
function productMarkup(p){
  // Update only unchanged legacy auto-import prices. Explicit product overrides stay editable.
  if(p.pricePolicy!=='custom'&&typeof p.modelSource==='string'&&p.id==='catalog-'+p.modelSource&&p.wholesale===30&&p.retail===50)return defaultMarkup;
  return {wholesale:p.wholesale,retail:p.retail};
}
const num=x=>Number(x)||0, rnd=x=>Math.round(x*1000)/1000;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const fresh=()=>({version:1,spools:[],products:[],prints:[],orders:[],service:[],rate:5000,min:150,shops:shops.map(()=>({price:'retail',stock:true}))});
const find=(a,id)=>a.find(x=>x.id===id);
const activeProducts=d=>d.products.filter(p=>!p.archived);
const readyProducts=d=>activeProducts(d).filter(p=>!p.stockOnly);
const shopProducts=(d,i)=>readyProducts(d).filter(p=>p.channels.includes(i));
const validProductPhoto=v=>v===undefined||v===''||(typeof v==='string'&&v.length<=32000&&v.startsWith('data:image/jpeg;base64,/9j/')&&(v.length-23)%4===0&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v));
function archiveProduct(d,id,archived){
 const product=find(d.products,id);if(!product)fail('محصول پیدا نشد.');
 product.archived=!!archived;
 return product;
}
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const gram=s=>s?s.price/s.weight:0;
const remaining=(d,s)=>rnd(s.weight-sum(d.prints.filter(p=>p.spool===s.id),p=>p.grams)+sum(s.adjustments||[],x=>x.delta));
function adjustSpool(d,id,measured,date,note=''){
  const spool=find(d.spools,id);if(!spool)fail('قرقره پیدا نشد.');
  if(typeof measured!=='number'||!Number.isFinite(measured)||measured<0||measured>spool.weight)fail('مانده نمی‌تواند منفی یا بیشتر از وزن اولیه باشد.');
  const before=remaining(d,spool),after=rnd(measured),delta=rnd(after-before);
  if(!delta)return null;
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))fail('تاریخ ثبت معتبر نیست.');
  if(typeof note!=='string'||note.length>200)fail('یادداشت باید حداکثر ۲۰۰ نویسه باشد.');
  const event={id:uid(),date,before,after,delta,note};
  spool.adjustments=[...(spool.adjustments||[]),event];
  return event;
}
const cost=(grams,hours,extra,g,r)=>grams*g+hours*r+extra;
function quote(d,p,shopIndex){
 const spool=find(d.spools,p.spool),g=gram(spool),c=cost(p.grams,p.hours,p.extra,g,d.rate);
 const maxRetail=Number.isInteger(shopIndex)?shopIndex<2:!p.channels?.length||p.channels.some(i=>i<2);
 const top=maxRetail?d.spools.reduce((best,s)=>s.weight>0?Math.max(best,gram(s)):best,g):g;
 const q=productMarkup(p),step=priceStep(d);
 return {cost:c,wholesale:ceilSale(c/0.6,wholesaleStep),retail:ceilSale((c+p.grams*(top-g))*(1+q.retail/100),step)};
}
const onhand=(d,p)=>p.opening+sum(d.prints.filter(x=>x.result==='good'&&x.product===p.id),x=>x.qty)+sum(p.stockAdjustments||[],x=>x.delta)-sum(d.orders.filter(x=>x.product===p.id&&x.status==='done'),x=>x.qty);
const reserved=(d,p)=>sum(d.orders.filter(x=>x.product===p.id&&['confirmed','printing','ready'].includes(x.status)),x=>x.qty);
const avail=(d,p)=>onhand(d,p)-reserved(d,p);
function stockMovement(d,id,mode,quantity,date,note=''){
 const p=find(d.products,id);if(!p)fail('محصول پیدا نشد.');
 const before=onhand(d,p);
 if(!['add','count'].includes(mode)||!Number.isSafeInteger(quantity)||quantity<(mode==='add'?1:0)||quantity>1000000)fail('تعداد قطعه باید عدد صحیح و معتبر باشد.');
 const after=mode==='add'?before+quantity:quantity;
 if(!Number.isSafeInteger(after)||after>1000000)fail('موجودی بیش از حد مجاز است.');
 if(typeof note!=='string'||note.length>200||typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))fail('تاریخ یا توضیح انبار معتبر نیست.');
 if(after===before)return null;
 const event={id:uid(),date,created:new Date().toISOString(),mode,before,after,delta:after-before,note};
 p.stockAdjustments=[...(p.stockAdjustments||[]),event];
 return event;
}
function stockProduct(d,id,name){
 if(typeof name!=='string'||!name.trim()||name.trim().length>120)fail('نام قطعه را وارد کن.');
 const normalized=s=>s.trim().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[‌\s]+/g,' ').toLocaleLowerCase('fa');
 if(d.products.some(p=>normalized(p.name)===normalized(name)))fail('این نام قبلاً ثبت شده. همان محصول را از فهرست انبار انتخاب کن.');
 const p={id,name:name.trim(),description:'',spool:'',level:'simple',grams:0,hours:0,extra:0,...defaultMarkup,opening:0,channels:[],stockOnly:true};
 d.products.push(p);return p;
}
const profit=o=>o.qty*(o.unit-o.cost)-o.extra;
const fail=m=>{throw Error(m)};
function print(d,p){
const s=find(d.spools,p.spool);if(!s)fail('قرقره را انتخاب کن.');
if(p.grams<=0||p.grams>remaining(d,s))fail('وزن مصرفی باید مثبت و در حد موجودی قرقره باشد.');
if(p.result==='good'&&(!find(d.products,p.product)||!Number.isInteger(p.qty)||p.qty<1))fail('محصول و تعداد قطعه سالم را مشخص کن.');
if(p.product&&!find(readyProducts(d),p.product))fail('محصول فعال پیدا نشد. برای ثبت تولید، محصول بایگانی‌شده را برگردان.');
p.qty=p.result==='good'?p.qty:0;
p.charge=cost(p.grams,p.hours,p.extra,gram(s),d.rate);
d.prints.push(p);
}
function order(d,o){
const p=find(d.products,o.product), old=find(d.orders,o.id);
if(!p||p.stockOnly||(p.archived&&old?.product!==p.id))fail('محصول فعال را انتخاب کن.');
if(old?.status==='done')fail('سفارش تکمیل‌شده برای حفظ سابقه قابل ویرایش نیست.');
if(!Number.isInteger(o.qty)||o.qty<1||o.unit<0||o.extra<0)fail('مقادیر سفارش معتبر نیست.');
let capacity=avail(d,p)+(old?.product===p.id&&['confirmed','printing','ready'].includes(old.status)?old.qty:0);
if(o.status==='done'&&o.qty>capacity)fail('موجودی آزاد برای تحویل کافی نیست.');
// Orders may reserve future stock while awaiting production.
o.cost=o.status==='done'?quote(d,p).cost:0;
if(old)d.orders[d.orders.indexOf(old)]=o;else d.orders.push(o);
}
function stats(d){const good=d.prints.filter(x=>x.result==='good').length,bad=d.prints.length-good;
const low=d.spools.filter(s=>remaining(d,s)<= (s.min??d.min));
return {grams:sum(d.spools,s=>remaining(d,s)),inventory:sum(d.products.filter(p=>!p.stockOnly),p=>onhand(d,p)*quote(d,p).cost),good,bad,rate:good+bad?good/(good+bad)*100:null,waste:sum(d.prints.filter(x=>x.result==='bad'),x=>x.grams),wasteCost:sum(d.prints.filter(x=>x.result==='bad'),x=>x.charge),profit:sum(d.orders.filter(o=>o.status==='done'),profit),low};
}
function productionColors(d,p){
 const material=x=>String(x??'').normalize('NFKC').toUpperCase().replace(/\s+/g,'');
 const base=material(find(d.spools,p.spool)?.material);
 if(p.stockOnly||!Number.isFinite(p.grams)||p.grams<=0||!base||/نامشخص|ناشناخته|ت[اأ]یید|UNKNOWN|UNCONFIRMED|N\/A/.test(base))return [];
 const labels=new Map();
 for(const spool of d.spools){
  if(material(spool.material)!==base||remaining(d,spool)<p.grams)continue;
  const label=String(spool.color??'').trim();
  if(!label||label.length>36||/نامشخص|ناشناخته|ت[اأ]یید|UNKNOWN/i.test(label))continue;
  const key=label.normalize('NFKC').toLocaleLowerCase('fa').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[‌\s]+/g,' ');
  if(!labels.has(key))labels.set(key,label);
 }
 return [...labels.values()].slice(0,12);
}
function snapshot(d,i){const sh=d.shops[i];if(!sh)fail('ویترین نامعتبر است.');
return {v:1,title:shops[i],...(sh.price==='wholesale'?{wholesale:true}:{}),items:shopProducts(d,i).map(p=>({name:p.name,description:p.description,...(sh.price==='hidden'?{}:{price:quote(d,p,i)[sh.price]}),...(sh.stock?{available:avail(d,p)>0}:{})}))};}
function decode(raw){const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(raw.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));if(p.v!==1||!shops.includes(p.title)||!Array.isArray(p.items)||p.items.length>1500||p.items.some(x=>!x||typeof x.name!=='string'||typeof x.description!=='string'||('price'in x&&(!Number.isFinite(x.price)||x.price<0))||('available'in x&&typeof x.available!=='boolean')))fail('لینک ویترین معتبر نیست.');return p;}
function encode(p){return btoa(Array.from(new TextEncoder().encode(JSON.stringify(p)),x=>String.fromCharCode(x)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function restore(raw){
let d=JSON.parse(raw), arr=['spools','products','prints','orders','service'];
const nums=(x,keys)=>keys.every(k=>typeof x[k]==='number'&&Number.isFinite(x[k])&&x[k]>=0);
const strs=(x,keys)=>keys.every(k=>typeof x[k]==='string');
const validAdjustments=a=>a===undefined||(Array.isArray(a)&&a.every(x=>x&&strs(x,['id','date','note'])&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&x.note.length<=200&&nums(x,['before','after'])&&Number.isFinite(x.delta)&&x.delta!==0&&rnd(x.after-x.before)===x.delta)&&new Set(a.map(x=>x.id)).size===a.length);
const validStock=a=>a===undefined||(Array.isArray(a)&&a.every(x=>x&&strs(x,['id','date','note'])&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&x.note.length<=200&&(x.created===undefined||(typeof x.created==='string'&&x.created.length<=35))&&[x.before,x.after].every(n=>Number.isSafeInteger(n)&&n>=0)&&Number.isSafeInteger(x.delta)&&x.delta!==0&&x.after-x.before===x.delta&&['add','count'].includes(x.mode)&&(x.mode!=='add'||x.delta>0))&&new Set(a.map(x=>x.id)).size===a.length);
if(!d||d.version!==1||!arr.every(k=>Array.isArray(d[k])&&d[k].every(x=>x&&typeof x.id==='string')&&new Set(d[k].map(x=>x.id)).size===d[k].length)||!nums(d,['rate','min'])||(d.priceRound!==undefined&&!priceSteps.includes(d.priceRound))||!Array.isArray(d.shops)||d.shops.length!==4||d.shops.some(s=>!s||!['retail','wholesale','hidden'].includes(s.price)||typeof s.stock!=='boolean'||(s.showColors!==undefined&&typeof s.showColors!=='boolean')))fail('بکاپ معتبر نیست.');
if(d.spools.some(x=>!strs(x,['name','color','material'])||!nums(x,['weight','price'])||x.weight<=0||(x.min!=null&&!nums(x,['min']))||!validAdjustments(x.adjustments)||remaining(d,x)<0||remaining(d,x)>rnd(x.weight))
||d.products.some(x=>(x.archived!==undefined&&typeof x.archived!=='boolean')||!validProductPhoto(x.photo)||!strs(x,['name','description'])||!validStock(x.stockAdjustments)||(x.stockOnly!==undefined&&typeof x.stockOnly!=='boolean')||(x.stockOnly?x.spool!==''||x.channels?.length!==0:!find(d.spools,x.spool))||!Object.hasOwn(levels,x.level)||!Array.isArray(x.channels)||x.channels.some(i=>!Number.isInteger(i)||i<0||i>3)||!nums(x,['grams','hours','extra','retail','wholesale','opening'])||!Number.isInteger(x.opening)||onhand(d,x)<0)
||d.prints.some(x=>!strs(x,['date','file','note'])||!find(d.spools,x.spool)||!nums(x,['grams','hours','extra','qty','charge'])||x.grams<=0||!['good','bad'].includes(x.result)||(x.result==='good'&&(!find(d.products,x.product)||!Number.isInteger(x.qty)||x.qty<1))||(x.product&&!find(d.products,x.product)))
||d.orders.some(x=>(x.due!==undefined&&(typeof x.due!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.due)||!Number.isFinite(Date.parse(x.due))||new Date(x.due).toISOString().slice(0,10)!==x.due))||!strs(x,['customer','date'])||!find(d.products,x.product)||!nums(x,['qty','unit','cost','extra'])||!Number.isInteger(x.qty)||x.qty<1||!['retail','wholesale'].includes(x.type)||!['new','confirmed','printing','ready','done','cancel'].includes(x.status))
||d.service.some(x=>!strs(x,['printer','date','kind','note','next'])||!nums(x,['cost'])))fail('داده‌های داخل بکاپ ناقص یا ناسازگارند.');
return d;}
const api={productionColors,activeProducts,readyProducts,stockMovement,stockProduct,shopProducts,validProductPhoto,archiveProduct,shops,levels,defaultMarkup,productMarkup,priceStep,priceSteps,num,uid,fresh,find,sum,gram,remaining,adjustSpool,cost,quote,onhand,reserved,avail,profit,print,order,stats,snapshot,encode,decode,restore};
if(typeof module!=='undefined')module.exports=api;else root.Workshop=api;
})(globalThis);
