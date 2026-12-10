'use strict';
const W=Workshop, $=s=>document.querySelector(s), app=$('#app'), dlg=$('#editor'), form=$('#form'), fields=$('#fields');
const key='laye.workshop.v1', persian=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=x=>persian.format(x), M=x=>N(Math.round(x))+' تومان', D=x=>{try{return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium'}).format(new Date(x+'T12:00:00'))}catch{return E(x)||'—'}};
const today=()=>{let d=new Date();return [d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-')};
const nav=[['home','◈','داشبورد'],['spools','◉','فیلامنت'],['products','▣','محصولات'],['inventory','▥','انبار'],['prints','▤','تولید'],['orders','☷','سفارش‌ها'],['shops','▥','ویترین‌ها'],['service','⚙','سرویس پرینتر'],['settings','⬇','تنظیمات و بکاپ']];
const statuses={new:'ثبت اولیه',confirmed:'تأیید / رزرو',printing:'در حال تولید',ready:'آماده تحویل',done:'تکمیل‌شده',cancel:'لغوشده'};
const tier={simple:'ساده',medium:'متوسط',fine:'پیچیده / ظریف'};
const entryParams=new URLSearchParams(location.search||'');
const initialView=entryParams.get('sync')==='1'?'settings':nav.some(([key])=>key===entryParams.get('tab'))?entryParams.get('tab'):'home';
let data,storageIssue='',page=initialView,filter='all',activeShop=0,editor,toastTime;
const tell=(s)=>{$('#toast').textContent=s;clearTimeout(toastTime);toastTime=setTimeout(()=>$('#toast').textContent='',4700)};
function load(){try{const s=localStorage.getItem(key);let d=s?W.restore(s):W.fresh(); if(d.models)d.models=d.models.map(ModelShelf.check); return d}catch{storageIssue='دادهٔ محلی قابل خواندن نیست. برای جلوگیری از بازنویسی، از بکاپ معتبر بازیابی کن.';return W.fresh()}}
function persist(next,replace=false){if(storageIssue&&!replace)throw Error(storageIssue);W.restore(JSON.stringify(next));if(next.models)next.models=next.models.map(ModelShelf.check);try{localStorage.setItem(key,JSON.stringify(next));data=next;storageIssue='';sync.changed()}catch{throw Error('ذخیره انجام نشد. ظرفیت یا دسترسی ذخیره‌سازی مرورگر را بررسی کن.');}}
const b=(action,label,cls='',attrs='')=>'<button type="button" data-action="'+E(action)+'" class="'+E(cls)+'" '+attrs+'>'+E(label)+'</button>';
const box=(s)=>'<div class="empty">'+E(s)+'</div>';
const card=(s)=>'<article class="card">'+s+'</article>';
const grid=s=>'<div class="grid">'+s+'</div>';
const zone=(label,s)=>'<section class="zone"><h2>'+E(label)+'</h2>'+s+'</section>';
const row=(s)=>'<div class="row split">'+s+'</div>';
const heading=(title,sub,actions='')=>'<header class="heading"><div><p class="eyebrow">مدیریت کارگاه</p><h1>'+E(title)+'</h1><p class="muted">'+E(sub)+'</p></div><div class="tools">'+actions+'</div></header>';
const table=(headers,rows,empty)=>rows.length?'<div class="tbl" tabindex="0" aria-label="جدول قابل پیمایش"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+E(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,i)=>'<td data-label="'+E(headers[i])+'">'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':box(empty);
const glyphs={
 home:'<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>',
 spools:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="m8 5 1.4 4.7m5.2 4.6L16 19m3-11-4.7 1.4M9.7 14.6 5 16"/>',
 inventory:'<path d="M3 9 12 4l9 5v11H3V9zm4 11v-8h10v8M7 16h10"/>',
 products:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
 prints:'<path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7zm9-3h1"/>',
 orders:'<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 10h6m-6 4h6m-6 4h4"/>',
 shops:'<path d="M4 9l2-5h12l2 5m-16 0c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M5 12v8h14v-8m-9 8v-6h4v6"/>',
 service:'<path d="m14 6 4-2 2 2-2 4-4 1-7 8-3 1 1-3 8-7z"/>',
 settings:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><circle cx="12" cy="12" r="3"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 install:'<path d="M12 3v11m-4-4 4 4 4-4M5 15v5h14v-5"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>'
};
const icon=k=>'<svg class="shell-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+glyphs[k]+'</svg>';
const wordmark=()=>'<span class="mark app-mark" aria-hidden="true"><img src="icons/dijan-192.png" alt="" width="44" height="44"></span>';
const brand=()=>'<div class="brand app-brand">'+wordmark()+'<div><strong><bdi lang="en">Dijan Workspace</bdi></strong><p>مدیریت کارگاه پرینت سه‌بعدی</p></div></div>';
const primaryMobile=['home','orders','products','inventory'];
const compactLayout=window.matchMedia?.('(max-width: 850px)')||{matches:false};
const sections=[
 ['کارگاه',['home','spools','products','inventory','prints','orders']],
 ['مدیریت',['shops','service','settings']]
];
const navItem=(key,label='')=>{
 const n=nav.find(x=>x[0]===key);
 return '<button type="button" class="app-nav-item" data-action="go:'+key+'" aria-current="'+(key===page||(key==='inventory'&&page==='spools')?'page':'false')+'">'+icon(key)+'<span>'+E(label||n[2])+'</span></button>';
};
function appFrame(content){
 const mobile=primaryMobile.map(k=>navItem(k,k==='home'?'امروز':'')).join('');
 const menu=sections.map(([title,keys])=>'<p class="nav-caption">'+title+'</p><div class="app-side-section">'+keys.map(k=>navItem(k)).join('')+'</div>').join('');
 return '<div class="shell laye-app"><aside class="rail app-rail">'+brand()+
 '<nav aria-label="ناوبری کارگاه">'+menu+'</nav><button type="button" class="rail-install" data-action="app-install">'+icon('install')+'<span>نصب اپ</span></button></aside>'+
 '<div class="app-workspace"><header class="app-topbar"><div class="app-mobile-brand">'+brand()+'</div><p class="app-crumb"><span>فضای کار</span><span aria-hidden="true"> / </span><strong>'+E(nav.find(n=>n[0]===page)?.[2]||'داشبورد')+'</strong></p><div class="app-top-actions"><button type="button" id="sync-badge" data-action="go:settings" class="quiet app-sync"></button><button type="button" class="app-overflow" data-action="app-more" aria-haspopup="dialog" aria-label="بخش‌های دیگر">'+icon('more')+'</button></div></header>'+
 '<main id="main">'+content+'</main></div>'+
 '<div class="app-mobile-footer"><nav class="app-dock" aria-label="دسترسی سریع">'+mobile+'</nav><button class="app-quick" type="button" data-action="app-quick" aria-haspopup="dialog" aria-label="ثبت سریع">'+icon('plus')+'</button></div></div>';
}
const dt=x=>'<bdi>'+D(x)+'</bdi>', badge=(s,w=false)=>'<span class="badge '+(w?'warn':'')+'">'+E(s)+'</span>';
const rv=()=>[...data.prints].reverse();
const goodTitle=x=>x.result==='good'?'سالم':'خراب / ضایعات';
const productName=id=>W.find(data.products,id)?.name||'—';
const spoolName=id=>W.find(data.spools,id)?.name||'—';
const low=s=>W.remaining(data,s)<=(s.min??data.min);
const isCustomer=()=>/^#(?:v|s)=/.test(location.hash);
const moneyTile=(label,price,kind='')=>'<div class="money-tile '+kind+'"><span>'+label+'</span><strong><bdi>'+N(Math.round(price))+'</bdi></strong><small>تومان</small></div>';
function shopSnapshot(index){
 const p=W.snapshot(data,index);
 const selected=W.shopProducts(data,index);
 return {...p,items:p.items.map((row,i)=>{
  const thumb=productPhoto(selected[i]);
  const colors=data.shops[index].showColors===false?[]:W.productionColors(data,selected[i]);
  return {...row,...(thumb?{thumb}:{}),...(colors.length?{colors}:{})};
 })};
}
function publicView(){
 const hash=location.hash;
 const message=(title,body,busy=false)=>{app.innerHTML='<main class="ly-public"><section class="ly-public-message"><p class="eyebrow">ویترین Dijan Workspace</p><h1>'+E(title)+'</h1><p role="'+(busy?'status':'alert')+'">'+E(body)+'</p></section></main>';};
 const show=p=>{
  if(location.hash!==hash)return;
  if(!p){message('لینک ویترین در دسترس نیست','از فرستنده یک لینک تازه بگیر.');return;}
  app.innerHTML='<main class="ly-public"></main>';
  window.LayeCatalog.mount(app.firstElementChild,p);
 };
 if(hash.startsWith('#v=')){
  try{show(W.decode(hash.slice(3)));}catch{message('لینک ویترین معتبر نیست','آدرس را کامل باز کن یا از فرستنده یک لینک تازه بگیر.');}
  return;
 }
 message('ویترین Dijan Workspace','در حال دریافت محصولات…',true);
 const parts=new URLSearchParams(hash.slice(1));
 Promise.resolve().then(()=>window.LayeStorefront.read(parts.get('s'))).then(p=>{const snapshot=window.LayeStorefront.attachColors(p,parts.get('c'));show(snapshot&&!snapshot.livePrice&&parts.get('w')==='1'?{...snapshot,wholesale:true}:snapshot);})
  .catch(()=>{if(location.hash===hash)message('ویترین باز نشد','اتصال اینترنت را بررسی کن و صفحه را دوباره باز کن.');});
}
const openOrder=o=>!['done','cancel'].includes(o.status);
const byDue=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||b.date.localeCompare(a.date);
const dueText=o=>!o.due?'بدون موعد':o.due<today()&&openOrder(o)?'از موعد گذشته · '+D(o.due):o.due===today()?'تحویل امروز':'تحویل: '+D(o.due);
const todayLink=(action,title,sub,glyph,tone='')=>'<button type="button" class="today-link" data-action="'+E(action)+'"><span class="today-icon '+E(tone)+'">'+icon(glyph)+'</span><span class="today-copy"><strong>'+E(title)+'</strong><small>'+E(sub)+'</small></span><span class="today-arrow" aria-hidden="true">‹</span></button>';
function workToday(stock){
 const pending=data.orders.filter(openOrder).sort(byDue), due=pending.filter(o=>o.due&&o.due<=today());
 const ready=pending.filter(o=>o.status==='ready'&&!due.includes(o));
 const items=(rows,tone)=>rows.slice(0,4).map(o=>todayLink('order:'+o.id,productName(o.product),o.customer+' · '+dueText(o),'orders',tone)).join('');
 const group=(title,list,count)=>list?'<section class="today-group"><h2>'+title+' <span>'+N(count)+'</span></h2><div class="today-list">'+list+'</div></section>':'';
 return '<div class="today-groups">'+group('تحویل امروز و عقب‌افتاده',items(due,'attention'),due.length)+group('آمادهٔ تحویل',items(ready,'ok'),ready.length)+
 group('فیلامنت رو به اتمام',stock.slice(0,4).map(s=>todayLink('spool-adjust:'+s.id,s.name,N(W.remaining(data,s))+' گرم باقی‌مانده','spools','attention')).join(''),stock.length)+
 (!due.length&&!ready.length&&!stock.length?'<section class="today-calm"><span class="today-icon ok">'+icon('home')+'</span><div><h2>فعلاً کاری فوری نیست</h2><p>سفارش امروز یا هشدار کمبود فیلامنت نداری.</p></div></section>':'')+'</div>';
}
function home(){
 const s=W.stats(data);
 const metric=(glyph,a,v,f)=>'<article class="card app-metric"><div class="metric-head">'+icon(glyph)+'<span>'+a+'</span></div><strong>'+v+'</strong><small>'+f+'</small></article>';
 const openCount=data.orders.filter(openOrder).length;
 return '<div class="today-page"><header class="today-head"><div><p class="eyebrow">'+D(today())+'</p><h1>امروز در کارگاه</h1></div><div class="tools today-quick">'+b('order','سفارش جدید','quiet')+b('print','ثبت پرینت','primary')+'</div></header>'+
 '<div class="today-header-result">'+b('go:orders',N(openCount)+' سفارش باز')+b('go:spools',N(s.low.length)+' هشدار فیلامنت')+'</div>'+
 workToday(s.low)+
 '<details class="today-overview"><summary>آمار و گزارش کارگاه</summary><div class="grid metric-grid app-metrics">'+metric('spools','فیلامنت باقی‌مانده',N(s.grams)+' گرم',N(data.spools.length)+' قرقره در انبار')+metric('inventory','ارزش انبار آماده',M(s.inventory),'محصولات دارای هزینهٔ ساخت')+metric('prints','نرخ سلامت تولید',s.rate===null?'—':N(s.rate)+'٪',N(s.good)+' سالم از '+N(s.good+s.bad)+' نوبت')+metric('orders','سود سفارش‌های تحویل‌شده',M(s.profit),'پس از هزینهٔ ساخت و سفارش')+'</div>'+
 zone('خلاصهٔ تولید',row(card('<strong>'+N(s.waste)+' گرم ضایعات</strong><p class="muted">هزینهٔ ثبت‌شده: '+M(s.wasteCost)+'</p>')+b('go:prints','تاریخچهٔ تولید')))+
 zone('آخرین سفارش‌ها',orderTable([...data.orders].reverse().slice(0,5),false))+'</details></div>';
}
function stockTabs(active){
 return '<nav class="stock-tabs" aria-label="بخش انبار">'+[['inventory','قطعات آماده'],['spools','فیلامنت']].map(([key,label])=>b('go:'+key,label,'','aria-current="'+(active===key?'page':'false')+'"')).join('')+'</nav>';
}
function spoolPicture(color,mat='',live=false){
 const v=SpoolRender.colorFor(color);
 return '<div class="spool-stage" style="--filament:'+v.hex+'"'+(live?' id="spool-preview"':'')+'>'+
 '<span class="spool-scene-label"><i></i> پیش‌نمایش رنگ</span>'+SpoolRender.svg(color)+
 '<div class="spool-scene-key"><span class="spool-swatch"></span><span>'+E(color||'رنگ را وارد کن')+'</span></div>'+
 (mat?'<bdi class="spool-mat">'+E(mat)+'</bdi>':'')+'</div>';
}
function spoolAdjustmentLog(s){
 if(!s.adjustments?.length)return '';
 return '<details class="spool-history"><summary>سوابق اصلاح مانده ('+N(s.adjustments.length)+')</summary><ul>'+[...s.adjustments].reverse().map(x=>'<li><span>'+dt(x.date)+'</span><strong>'+N(x.before)+' ← '+N(x.after)+' گرم</strong>'+(x.note?'<small>'+E(x.note)+'</small>':'')+'</li>').join('')+'</ul></details>';
}
function spools(){const total=W.stats(data);return stockTabs('spools')+heading('انبار فیلامنت','قرقره‌ها، رنگ‌ها و میزان باقی‌مانده در یک نگاه.',b('spool','ثبت خرید قرقره','primary'))+
'<div class="inventory-meta"><span><strong>'+N(data.spools.length)+'</strong> قرقره</span><span><strong>'+N(total.grams)+'</strong> گرم باقی‌مانده</span>'+(total.low.length?'<span class="bad">'+N(total.low.length)+' قرقره رو به اتمام</span>':'')+'</div>'+
(data.spools.length?'<div class="grid spool-grid">'+data.spools.map(s=>{const n=W.remaining(data,s);const sw=SpoolRender.colorFor(s.color);return '<article class="card spool-card">'+spoolPicture(s.color,s.material)+'<div class="spool-copy"><div class="spool-compact-head"><span class="compact-swatch" aria-hidden="true" style="--color:'+E(sw.hex)+'"></span><div><h3><bdi>'+E(s.name)+'</bdi></h3><small>'+E([s.material,s.color].filter(Boolean).join(' · '))+'</small></div>'+badge(low(s)?'رو به اتمام':'در انبار',low(s))+'</div>'+'<label>موجودی: '+N(n)+' از '+N(s.weight)+' گرم<progress value="'+n+'" max="'+s.weight+'"></progress></label><p class="muted spool-threshold">آستانهٔ کمبود: '+N(s.min??data.min)+' گرم</p>'+row('<div class="spool-cost"><strong>'+M(s.price)+'</strong><small>'+N(W.gram(s))+' تومان / گرم</small></div>')+'<div class="tools spool-actions">'+b('spool-adjust:'+s.id,'ثبت مانده','primary')+b('spool:'+s.id,'ویرایش قرقره','quiet')+'</div>'+spoolAdjustmentLog(s)+'</div></article>'}).join('')+'</div>':box('هنوز قرقره‌ای اضافه نشده. از ثبت خرید شروع کن.'))}
let productView='active',productQuery='';
function productPhoto(p,source){
 if(p.photo!==undefined)return W.validProductPhoto(p.photo)?p.photo:'';
 const m=source||data.models?.find(x=>x.sourceKey===p.modelSource);
 return window.LayeStorefront?.safeThumb(m?.thumb)||'';
}
function productImage(src){return src?'<img loading="lazy" decoding="async" src="'+E(src)+'" alt="">':'<span aria-hidden="true">▣</span>';}
function productCards(){
 const q=productQuery.trim().toLocaleLowerCase();
 const a=data.products.filter(p=>!!p.archived===(productView==='archived')&&(!q||[p.name,p.description,spoolName(p.spool)].some(v=>v.toLocaleLowerCase().includes(q))));
 if(!a.length)return box(q?'محصولی با این جست‌وجو پیدا نشد.':productView==='archived'?'محصول بایگانی‌شده‌ای نیست.':'برای شروع «محصول جدید» را بزن.');
 return '<div class="grid product-grid">'+a.map(p=>{const prices=W.quote(data,p);return '<article class="card product-card"><div class="product-intro"><div class="product-photo">'+productImage(productPhoto(p))+'</div><div><h3>'+E(p.name)+'</h3><small>'+E(p.stockOnly?'فقط موجودی؛ قیمت‌گذاری نشده':spoolName(p.spool))+'</small></div></div>'+
 '<div class="product-stock"><span>آماده <b>'+N(W.onhand(data,p))+'</b></span><span>رزرو <b>'+N(W.reserved(data,p))+'</b></span><span>آزاد <b>'+N(Math.max(0,W.avail(data,p)))+'</b></span></div>'+
 (p.stockOnly?'<p class="muted">قیمت ساخت هنوز مشخص نشده.</p>':'<div class="model-quote">'+moneyTile('تکی',prices.retail,'retail')+moneyTile('عمده',prices.wholesale,'wholesale')+'<small class="model-cost">هزینهٔ ساخت: '+M(prices.cost)+'</small></div>')+
 '<div class="tools product-tools">'+b('product:'+p.id,p.stockOnly?'تکمیل قیمت‌گذاری':'ویرایش')+b('stock-edit:'+p.id,'ثبت موجودی')+(p.archived?b('product-restore:'+p.id,'بازگردانی','primary'):b('product-photo:'+p.id,productPhoto(p)?'تغییر عکس':'افزودن عکس')+b('product-archive:'+p.id,'حذف از فهرست','product-danger'))+'</div></article>'}).join('')+'</div>';
}
function products(){
 const active=W.activeProducts(data).length;
 return heading('محصولات کارگاه','عکس، قیمت و موجودی محصولات را از همین‌جا مدیریت کن.',b('product','محصول جدید','primary'))+
 zone('فهرست محصولات','<div class="product-list-bar"><label class="visually-hidden" for="product-search">جست‌وجوی محصول</label><input id="product-search" type="search" placeholder="جست‌وجوی محصول…" value="'+E(productQuery)+'"><div class="tools">'+
 [['active','فعال ('+N(active)+')'],['archived','بایگانی ('+N(data.products.length-active)+')']].map(([key,label])=>b('product-list:'+key,label,productView===key?'primary':'','aria-pressed="'+(productView===key)+'"')).join('')+'</div></div><div id="product-results">'+productCards()+'</div>')+renderModelSection();
}
let invFilter='ready',invQuery='';
const invNorm=s=>String(s??'').toLocaleLowerCase('fa').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[‌\s]+/g,' ').trim();
const stockN=(caption,count,highlight=false)=>'<div'+(highlight?' class="inv-highlight"':'')+'><strong>'+N(count)+'</strong><span>'+caption+'</span></div>';
function inventoryRows(){
 const q=invNorm(invQuery);
 const products=data.products.filter(p=>(invFilter==='all'||W.onhand(data,p)>0||W.reserved(data,p)>0)&&(!q||invNorm(p.name).includes(q)));
 if(!products.length)return box(q?'قطعه‌ای با این نام پیدا نشد.':'موجودی ثبت نشده. اگر از قبل چاپ کردی، تعدادش را ثبت کن.');
 return '<div class="grid product-grid">'+products.map(p=>{
  const physical=W.onhand(data,p),held=W.reserved(data,p),free=physical-held;
  return '<article class="card inv-card"><div class="product-intro"><div class="product-photo">'+productImage(productPhoto(p))+'</div><div><h3>'+E(p.name)+'</h3>'+
   '<small>'+E(p.archived?'محصول بایگانی‌شده':p.stockOnly?'فقط موجودی؛ قیمت‌گذاری نشده':'قطعهٔ کارگاه')+'</small></div></div>'+
   '<div class="inv-numbers">'+stockN('روی قفسه',physical,true)+stockN('رزروشده',held)+stockN('آزاد',Math.max(0,free))+'</div>'+
   (free<0?'<p class="bad">برای رزروها '+N(-free)+' قطعه کم است.</p>':'')+
   '<div class="tools">'+b('stock-edit:'+p.id,'ثبت شمارش')+b('stock-add:'+p.id,'افزودن تعداد','quiet')+'</div></article>';
 }).join('')+'</div>';
}
function inventory(){
 const totals=data.products.reduce((n,p)=>{const a=W.onhand(data,p),r=W.reserved(data,p);return [n[0]+a,n[1]+r,n[2]+Math.max(0,a-r)]},[0,0,0]);
 const changes=data.products.flatMap(p=>(p.stockAdjustments||[]).map(x=>({...x,product:p.name}))).sort((a,b)=>(b.created||b.date).localeCompare(a.created||a.date));
 return stockTabs('inventory')+heading('انبار قطعات','موجودی چاپ‌های قبلی، شمارش قفسه و وضعیت رزرو.',b('stock-edit','ثبت موجودی','primary')+b('stock-new','قطعهٔ جدید'))+
 '<div class="card inv-numbers inv-summary">'+stockN('کل قطعات روی قفسه',totals[0],true)+stockN('رزروشده',totals[1])+stockN('آمادهٔ تخصیص',totals[2])+'</div>'+
 zone('موجودی محصولات','<div class="product-list-bar"><label class="visually-hidden" for="inventory-search">جست‌وجوی قطعه</label><input id="inventory-search" type="search" placeholder="جست‌وجوی قطعه…" value="'+E(invQuery)+'"><div class="tools">'+
 [['ready','موجود یا رزروشده'],['all','همهٔ محصولات']].map(([key,label])=>b('inventory-view:'+key,label,invFilter===key?'primary':'','aria-pressed="'+(invFilter===key)+'"')).join('')+'</div></div><div id="inventory-results">'+inventoryRows()+'</div>')+
 '<details class="card inv-history"><summary>سوابق اصلاح موجودی ('+N(changes.length)+')</summary>'+
 table(['تاریخ','محصول','نوع ثبت','قبل ← بعد','یادداشت'],changes.map(x=>[dt(x.date),E(x.product),x.mode==='add'?'افزودن تعداد':'شمارش',N(x.before)+' ← '+N(x.after),E(x.note||'—')]),'هنوز اصلاح موجودی ثبت نشده.')+'</details>';
}
function prints(){const s=W.stats(data);const f=rv().filter(x=>filter==='all'||x.result===filter);return heading('ثبت تولید','پرینت سالم به انبار می‌رود؛ ضایعات تنها از فیلامنت کم می‌شود.',b('print','ثبت پرینت','primary'))+
'<p class="notice">'+N(s.good)+' پرینت سالم · '+N(s.bad)+' پرینت خراب · '+N(s.waste)+' گرم ضایعات · هزینهٔ ضایعات '+M(s.wasteCost)+'</p>'+
zone('تاریخچهٔ تولید','<div class="tools bar">'+[['all','همه'],['good','سالم'],['bad','خراب']].map(([v,l])=>b('filter:'+v,l,'','aria-pressed="'+(filter===v)+'"')).join('')+'</div>')+
zone('سوابق',table(['تاریخ','محصول / قرقره','نتیجه','مصرف / هزینه','فایل و یادداشت'],f.map(x=>[dt(x.date),E(productName(x.product))+'<small>'+E(spoolName(x.spool))+'</small>',badge(goodTitle(x),x.result==='bad')+(x.qty?'<small>'+N(x.qty)+' عدد</small>':''),N(x.grams)+' گرم<small>'+M(x.charge)+'</small>',x.file?'<bdi>'+E(x.file)+'</bdi><small class="desc">'+E(x.note)+'</small>':'<span class="desc">'+E(x.note||'—')+'</span>']),'در این فیلتر پرینتی ثبت نشده است.'))}
function orderTable(a,actions=true){return table(['مشتری / تاریخ','محصول / تعداد','وضعیت','مبلغ / سود',...(actions?['عملیات']:[])],a.map(x=>[E(x.customer)+'<small>'+dt(x.date)+(x.due?' · '+E(dueText(x)):'')+'</small>',E(productName(x.product))+'<small>'+N(x.qty)+' عدد · '+(x.type==='retail'?'تکی':'عمده')+'</small>',badge(statuses[x.status]),M(x.unit*x.qty)+'<small>'+ (x.status==='done'?'سود: '+M(W.profit(x)):'سود پس از تحویل')+'</small>',...(actions?[x.status==='done'?'—':b('order:'+x.id,'ویرایش وضعیت')]:[])]),'سفارشی در این نما ثبت نشده.')}
let orderView=null,orderStage='all';
const stageLabels={new:'ثبت‌شده',confirmed:'رزرو',printing:'در حال تولید',ready:'آمادهٔ تحویل'};
const stageNext={new:'confirmed',confirmed:'printing',printing:'ready',ready:'done'};
function orderBoard(active){
 const stages=Object.keys(stageLabels);
 const lane=(status)=>{
  const orders=active.filter(x=>x.status===status);
  return '<section class="ops-lane" aria-label="'+stageLabels[status]+'"><h3><span class="ops-stage" data-stage="'+status+'"></span>'+stageLabels[status]+' <small>'+N(orders.length)+'</small></h3>'+
  (orders.length?orders.map(o=>'<article class="ops-ticket"><div><strong>'+E(o.customer)+'</strong><p>'+E(productName(o.product))+' · '+N(o.qty)+' عدد</p></div><p class="'+(o.due&&o.due<today()?'bad':'muted')+'">'+E(dueText(o))+'</p><b>'+M(o.qty*o.unit)+'</b><div class="ops-actions">'+b('order:'+o.id,'ویرایش','quiet')+b('order-next:'+o.id,stageNext[o.status]==='done'?'ثبت تحویل':o.status==='new'?'تأیید و رزرو':o.status==='confirmed'?'شروع تولید':'آمادهٔ تحویل','primary')+'</div></article>').join(''):box('سفارشی در این مرحله نیست.'))+'</section>';
 };
 const choices=[['all','همهٔ مراحل ('+N(active.length)+')'],...stages.map(s=>[s,stageLabels[s]+' ('+N(active.filter(o=>o.status===s).length)+')'])];
 return '<label class="ops-stage-picker"><span>مرحلهٔ سفارش</span><select data-order-stage>'+choices.map(([s,l])=>'<option value="'+s+'"'+(orderStage===s?' selected':'')+'>'+E(l)+'</option>').join('')+'</select></label><div class="tools bar ops-stage-filter" aria-label="مرحلهٔ سفارش">'+choices.map(([s,l])=>b('order-stage:'+s,l,'','aria-pressed="'+(orderStage===s)+'"')).join('')+'</div><div class="ops-board"'+(orderStage==='all'?'':' data-single="true"')+'>'+stages.filter(s=>orderStage==='all'||orderStage===s).map(lane).join('')+'</div>';
}
function mobileOrderList(items){
 if(!items.length)return box('در این فیلتر سفارشی نیست.');
 return '<div class="clean-orders">'+items.map(o=>'<article class="clean-order"><div><span class="badge">'+E(statuses[o.status])+'</span><h3>'+E(productName(o.product))+'</h3><p>'+E(o.customer)+' · '+N(o.qty)+' عدد</p></div><div class="clean-order-price"><strong>'+M(o.unit*o.qty)+'</strong><small class="'+(o.due&&o.due<today()&&openOrder(o)?'bad':'muted')+'">'+E(dueText(o))+'</small></div>'+
 (openOrder(o)?'<div class="clean-order-actions">'+b('order:'+o.id,'ویرایش','quiet')+(stageNext[o.status]?b('order-next:'+o.id,{new:'تأیید و رزرو',confirmed:'شروع تولید',printing:'آمادهٔ تحویل',ready:'ثبت تحویل'}[o.status],'primary'):'')+'</div>':o.status==='cancel'?'<div class="clean-order-actions">'+b('order:'+o.id,'ویرایش','quiet')+'</div>':'')+'</article>').join('')+'</div>';
}
function orders(){
 const mode=orderView||(compactLayout.matches?'list':'board');
 const history=[...data.orders].reverse().filter(x=>filter==='all'||(filter==='open'?openOrder(x):x.status===filter));
 return heading('سفارش‌ها','سفارش‌های فعال و تاریخچهٔ تحویل.',b('order','سفارش جدید','primary'))+
'<div class="tools bar ops-view-switch" aria-label="نمای سفارش‌ها">'+[['board','تابلو'],['list','فهرست و سوابق']].map(([v,l])=>b('order-view:'+v,l,'','aria-pressed="'+(mode===v)+'"')).join('')+'</div>'+
(mode==='board'?orderBoard(data.orders.filter(openOrder).sort(byDue)):
 '<div class="tools bar">'+[['all','همه'],['open','باز'],['done','تکمیل‌شده'],['cancel','لغوشده']].map(([v,l])=>b('filter:'+v,l,'','aria-pressed="'+(filter===v)+'"')).join('')+'</div>'+
 zone('فهرست سفارش‌ها',compactLayout.matches?mobileOrderList(history):orderTable(history)));}
let shopPhone=false;
function shops(){
 const p=shopSnapshot(activeShop), sh=data.shops[activeShop],priceMode={retail:'تک',wholesale:'عمده',hidden:'مخفی'};
 return heading('ویترین‌های مشتری','انتخاب ویترین، پیش‌نمایش چیزی که مشتری می‌بیند و ساخت لینک.',b('shop','تنظیم ویترین')+(sync.ownerId()&&sh.price!=='hidden'?b('live-price','اتصال لینک قبلی'):'')+b('share','ساخت لینک مشتری','primary'))+
 '<div class="tools bar" aria-label="انتخاب ویترین">'+W.shops.map((s,i)=>b('shop-tab:'+i,s+' · '+N(W.shopProducts(data,i).length),i===activeShop?'primary':'','aria-pressed="'+(i===activeShop)+'"')).join('')+'</div>'+
 '<section class="zone"><div class="ly-preview-head"><h2>پیش‌نمایش مشتری</h2>'+b('shop-width',shopPhone?'پیش‌نمایش تمام‌عرض':'پیش‌نمایش گوشی','','aria-pressed="'+shopPhone+'"')+'</div>'+
 '<p class="notice">قیمت: '+priceMode[sh.price]+' · موجودی: '+(sh.stock?'نمایان':'مخفی')+' · رنگ‌ سفارش: '+(sh.showColors===false?'مخفی':'نمایان')+' · لینک تصویریِ زنده پس از همگام‌سازی، قیمت تازه را روی همان آدرس نشان می‌دهد.</p>'+
 '<div class="ly-preview" data-phone="'+shopPhone+'" id="shop-preview"></div></section>'+
 zone('نمای کلی مدیر',table(['ویترین','محصول','قیمت','موجودی'],W.shops.map((s,i)=>[E(s),N(W.shopProducts(data,i).length),priceMode[data.shops[i].price],data.shops[i].stock?'نمایش':'مخفی']),'—'));
}
function service(){return heading('سرویس پرینترها','سابقهٔ نگهداری، تعمیر و موعد سرویس بعدی.',b('service','ثبت سرویس','primary'))+
table(['پرینتر','تاریخ / نوع','هزینه','یادداشت','سرویس بعدی','عملیات'],[...data.service].reverse().map(x=>[E(x.printer),dt(x.date)+'<small>'+E(x.kind)+'</small>',M(x.cost),'<span class="desc">'+E(x.note||'—')+'</span>',x.next?(x.next<=today()?'<span class="bad">'+dt(x.next)+'</span>':dt(x.next)):'—',b('service:'+x.id,'ویرایش')]),'هنوز سابقهٔ سرویسی ثبت نشده.')}
function exportCopy(payload,label){
  const u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download='laye-'+label+'-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function syncLabel(s){
 if(!s.signedIn)return 'ورود و همگام‌سازی';
 if(s.mode==='error'||s.mode==='conflict'||s.mode==='first'||s.mode==='missing')return 'همگام‌سازی نیاز به بررسی دارد';
 return s.lastChecked?'همگام با فضای ابری':'حساب کارگاه متصل است';
}
function updatePrintFiles(){
 let host=$('#print-files-panel'); if(!host||!window.LayePrintFiles)return;
 const owner=sync.ownerId()||'';
 if(host.dataset.owner===owner)return;
 if(host.dataset.owner!==undefined){const changed=host.cloneNode(false);delete changed.dataset.printLibraryBound;host.replaceWith(changed);host=changed;}
 host.dataset.owner=owner;
 if(!owner){host.innerHTML='<h3>فایل‌های چاپ</h3><p class="muted">برای آپلود یا دانلود G-code با حساب خصوصی کارگاه وارد شو.</p>';return;}
 window.LayePrintFiles.mount(host,{ownerId:sync.ownerId,request:sync.privateFetch});
}
function updateSyncPanel(){
  const target=$('#sync-panel'), badge=$('#sync-badge'), s=sync.state();if(badge){const label=syncLabel(s);badge.textContent=compactLayout.matches?(s.signedIn?'همگام‌سازی':'ورود'):label;badge.setAttribute('aria-label',label);badge.title=label;badge.dataset.mode=s.mode;}
  updatePrintFiles();
  if(!target)return;
  const msg=s.busy?'در حال بررسی…':s.message;
  const old=target.querySelector('[data-sync-login]');
  if(sync.enabled&&!s.signedIn&&old){
    old.querySelector('button').disabled=s.busy;
    target.querySelector('[data-sync-status]').textContent=msg;return;
  }
  let content='';
  if(!sync.enabled)content='<p class="muted">همگام‌سازی ابری هنوز به پایگاه داده وصل نیست. بکاپ محلی همچنان در دسترس است.</p>';
  else if(!s.signedIn)content='<p class="muted">با حساب خصوصی کارگاه در هر دو دستگاه وارد شو.</p><form data-sync-login class="fields"><label>ایمیل<input type="email" name="email" autocomplete="username" required></label><label>رمز عبور<input type="password" name="secret" autocomplete="current-password" required></label><label class="sync-keep"><input type="checkbox" name="keep" checked> ورود در این دستگاه شخصی حفظ شود</label><button class="primary" type="submit" '+(s.busy?'disabled':'')+'>ورود به حساب کارگاه</button></form>';
  else{
    const manual=['first','missing','conflict'].includes(s.mode);
    content='<p class="muted">حساب خصوصی کارگاه متصل است. اطلاعات مشتری‌ها در گیت‌هاب منتشر نمی‌شود.</p><div class="tools">'+b('sync-now','بررسی نسخه‌ها','primary',s.busy?'disabled':'')+b('sync-out','خروج از حساب','quiet',s.busy?'disabled':'')+'</div>';
    if(manual)content+='<div class="tools">'+b('sync-push','ارسال نسخهٔ این دستگاه','primary',s.busy?'disabled':'')+(s.mode==='conflict'?b('sync-pull','دریافت نسخهٔ ابری','',s.busy?'disabled':''):'')+'</div>';
  }
  target.innerHTML='<h3>همگام‌سازی خصوصی</h3>'+content+'<p class="muted" role="status" data-sync-status>'+E(msg)+'</p>'+(s.lastChecked?'<small class="muted">آخرین بررسی: <bdi>'+E(new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit'}).format(s.lastChecked))+'</bdi></small>':'');
}
const sync=createLayeSync({
  raw:()=>localStorage.getItem(key) || JSON.stringify(W.fresh()),
  validate:payload=>{const x=W.restore(JSON.stringify(payload));if(x.models)x.models=x.models.map(ModelShelf.check);return x;},
  apply:payload=>{persist(payload);render();},
  empty:x=>['spools','models','products','prints','orders','service'].every(k=>!x[k]?.length)&&x.rate===5000&&x.min===150&&W.priceStep(x)===1000&&x.shops.every(s=>s.price==='retail'&&s.stock===true&&s.showColors!==false),
  blocked:()=>!!storageIssue||(dlg.open&&!['share','live-price'].includes(editor?.kind))||['model-search','product-search','inventory-search'].includes(document.activeElement?.id),
  backup:exportCopy,repaint:updateSyncPanel
});
function settings(){return heading('تنظیمات و بکاپ','همگام‌سازی خصوصی، تنظیمات هزینه و بکاپ دستی.')+
grid('<article id="sync-panel" class="card"></article>'+(window.LayePrintFiles?'<article id="print-files-panel" class="card"></article>':'')+card('<h3>هزینه‌ها و هشدار</h3><p>عمده: هزینهٔ ساخت ÷ ۰٫۶، گرد شده رو به بالا به مضرب ۵٬۰۰۰ تومان.</p><p>تکی: پیش‌فرض ۳ برابر هزینه با مبنای گران‌ترین قیمت هر گرم بین همهٔ فیلامنت‌ها، به‌جز ویترین کارخونه و علی، گرد شده رو به بالا به مضرب '+M(W.priceStep(data))+'</p><p>نرخ ساعت پرینت: '+M(data.rate)+'</p><p>آستانهٔ پیش‌فرض: '+N(data.min)+' گرم</p>'+b('prefs','ویرایش تنظیمات'))+
card('<h3>پشتیبان‌گیری</h3><p class="muted">برای انتقال بین دستگاه‌ها از بکاپ استفاده کن. فایل بکاپ شامل داده‌های خصوصی کارگاه است.</p><div class="tools">'+b('backup','دانلود بکاپ JSON','primary')+b('restore','بازیابی بکاپ')+'</div><input type="file" id="backup-in" accept=".json,application/json" hidden>'))}
function render(){if(isCustomer()){publicView();return}
const keepFiles=page==='settings'?$('#print-files-panel'):null;
data??=load();let v={home,spools,products,inventory,prints,orders,shops,service,settings};
app.innerHTML=appFrame((storageIssue?'<p class="notice bad">'+E(storageIssue)+'</p>':'')+v[page]());if(keepFiles?.isConnected===false)$('#print-files-panel')?.replaceWith(keepFiles);if(page==='shops')window.LayeCatalog.mount($('#shop-preview'),shopSnapshot(activeShop),{preview:true});updateSyncPanel();}
const input=(name,label,val='',type='text',extra='',wide=false)=>'<label class="'+(wide?'wide':'')+'">'+E(label)+'<input name="'+E(name)+'" type="'+type+'" value="'+E(val)+'" '+extra+'></label>';
const req=(n,l,v)=>input(n,l,v,'text','required maxlength="120"');
const no=(n,l,v,min=0,step='any',required=true)=>input(n,l,v,'number','min="'+min+'" step="'+step+'" '+(required?'required':''));
const date=(n,l,v,required=true)=>input(n,l,v,'date',required?'required':'');
const area=(n,l,v)=>'<label class="wide">'+E(l)+'<textarea name="'+E(n)+'" maxlength="1000">'+E(v)+'</textarea></label>';
const opts=(name,label,a,chosen='',wide=false)=>'<label class="'+(wide?'wide':'')+'">'+E(label)+'<select name="'+E(name)+'">'+a.map(([k,l])=>'<option value="'+E(k)+'" '+(String(k)===String(chosen)?'selected':'')+'>'+E(l)+'</option>').join('')+'</select></label>';
const chk=(n,l,on)=>'<label class="chk"><input type="checkbox" name="'+E(n)+'" '+(on?'checked':'')+'>'+E(l)+'</label>';
const sOpts=()=>data.spools.map(s=>[s.id,s.name+' · '+s.material+' · '+N(W.remaining(data,s))+' گرم']);
const pOpts=existing=>data.products.filter(p=>!p.stockOnly&&(!p.archived||p.id===existing)).map(p=>[p.id,p.name+(p.archived?' (بایگانی)':'')]);
const remember=()=>'<p class="wide notice" id="live"></p>';
const value=n=>form.elements.namedItem(n)?.value??'';
function productPhotoFields(p,source){
 return '<fieldset class="wide product-photo-editor"><legend>عکس محصول</legend><div class="product-photo" id="photo-preview">'+productImage(productPhoto(p,source))+'</div>'+
 '<label class="product-pick">انتخاب عکس<input id="product-photo-in" type="file" accept="image/*"></label>'+
 '<div class="tools">'+b('photo-clear','برداشتن عکس')+
 (source||p.modelSource?b('photo-default','استفاده از تصویر مدل'):'')+'</div>'+
 '<small>عکس کوچک‌سازی می‌شود. در لینک تصویری فقط اگر محصول را برای آن ویترین انتخاب کنی دیده می‌شود.</small>'+
 '<p id="photo-status" role="status"></p></fieldset>';
}
async function resizeProductPhoto(file){
 if(file.type==='image/svg+xml'||/\.svgz?$/i.test(file.name))throw Error('برای عکس محصول از JPG، PNG یا WebP استفاده کن.');
 if(file.size>20*1024*1024)throw Error('این عکس بیش از ۲۰ مگابایت است.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(Error('عکس باز نشد. یک فایل JPG یا PNG انتخاب کن.'));img.src=url;});
  const edge=Math.max(img.naturalHeight,img.naturalWidth);
  if(!edge||img.naturalHeight*img.naturalWidth>100000000)throw Error('ابعاد عکس قابل پردازش نیست.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('امکان آماده‌سازی عکس در این مرورگر نیست.');
  for(const [limit,quality] of [[640,.75],[512,.72],[420,.65],[320,.60],[240,.55]]){
   const ratio=Math.min(1,limit/edge);
   canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
   canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
   ctx.fillStyle='#f0f1f3';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const photo=canvas.toDataURL('image/jpeg',quality);
   if(W.validProductPhoto(photo)&&photo)return photo;
  }
  throw Error('عکس کوچک نشد؛ تصویر دیگری انتخاب کن.');
 }finally{URL.revokeObjectURL(url);}
}
function paintEditorPhoto(){
 const p=W.find(data.products,editor.id)||{};
 $('#photo-preview').innerHTML=productImage(productPhoto({...p,photo:editor.photo},editor.fromModel));
}
form.addEventListener('change',async e=>{
 if(e.target.id!=='product-photo-in'||!e.target.files?.length)return;
 const current=editor,file=e.target.files[0],ticket={};
 current.photoTicket=ticket;current.photoLoading=true;
 const status=$('#photo-status'),submit=$('#form button[type=submit]');
 submit.disabled=true;status.textContent='در حال آماده‌سازی عکس…';
 try{
  const photo=await resizeProductPhoto(file);
  if(editor!==current||!dlg.open||current.photoTicket!==ticket)return;
  current.photo=photo;paintEditorPhoto();status.textContent='پیش‌نمایش آماده است. برای ثبت، ذخیره را بزن.';
 }catch(error){if(editor===current&&dlg.open&&current.photoTicket===ticket)status.textContent=error.message;}
 finally{
  if(editor===current&&current.photoTicket===ticket){current.photoLoading=false;submit.disabled=false;e.target.value='';}
 }
});
form.addEventListener('click',e=>{
 const action=e.target.closest('[data-action]')?.dataset.action;
 if(!['photo-clear','photo-default'].includes(action))return;
 editor.photoTicket=null;editor.photoLoading=false;
 editor.photo=action==='photo-default'?undefined:'';
 $('#form button[type=submit]').disabled=false;
 paintEditorPhoto();$('#photo-status').textContent='برای ثبت تغییر، ذخیره را بزن.';
});
function open(kind,id,fromModel,nextStatus){
 let p,html='',title='';
 const get=k=>W.find(data[k],id);
 if(kind==='stock-edit'||kind==='stock-add'||kind==='stock-new'){
  const product=get('products');
  const mode=kind==='stock-edit'?'count':'add';
  title=kind==='stock-new'?'ثبت قطعهٔ جدید در انبار':mode==='count'?'ثبت شمارش انبار':'افزودن تعداد به انبار';
  let choice;
  if(kind==='stock-new')choice=req('stockName','نام قطعه','');
  else if(product)choice='<p class="wide notice"><strong>'+E(product.name)+'</strong></p><input type="hidden" name="stockTarget" value="'+E('p:'+product.id)+'">';
  else {
   const untied=(data.models||[]).filter(m=>!data.products.some(p=>p.modelSource===m.sourceKey||invNorm(p.name)===invNorm(m.name)));
   if(!data.products.length&&!untied.length){open('stock-new');return;}
   const option=(value,label)=>'<option value="'+E(value)+'">'+E(label)+'</option>';
   choice='<label class="wide">محصول یا مدل<select name="stockTarget" required><option value="">انتخاب کن</option>'+
    (data.products.length?'<optgroup label="محصولات کارگاه">'+data.products.map(p=>option('p:'+p.id,p.name+(p.archived?' (بایگانی)':''))).join('')+'</optgroup>':'')+
    (untied.length?'<optgroup label="مدل‌های کارگاه بدون محصول">'+untied.map(m=>option('m:'+m.sourceKey,m.name)).join('')+'</optgroup>':'')+'</select></label>';
  }
  html=choice+(kind==='stock-new'?'':opts('stockMode','نوع ثبت',[['count','شمارش: تعداد واقعی روی قفسه'],['add','افزودن: تعداد چاپ‌های قبلی که هنوز ثبت نشده']],mode,true))+
   input('stockQuantity','تعداد قطعه',mode==='count'&&product?W.onhand(data,product):'','number','min="0" max="1000000" step="1" inputmode="numeric" required',true)+
   input('stockNote','یادداشت (اختیاری)','','text','maxlength="200" placeholder="مثلاً چاپ‌های قبل از ثبت در اپ"',true)+
   '<p class="muted wide">از فیلامنت کم نمی‌شود و سابقهٔ تولید، قیمت‌ها و سفارش‌ها تغییر نمی‌کنند.</p>'+remember();
 }
 if(kind==='spool-adjust'){
  p=get('spools');if(!p){tell('قرقره پیدا نشد.');return;}
  title='ثبت ماندهٔ قرقره';
  html='<p class="wide notice"><strong>'+E(p.name)+'</strong><br>وزن اولیه: '+N(p.weight)+' گرم · ماندهٔ ثبت‌شده: '+N(W.remaining(data,p))+' گرم</p>'+
  input('measured','ماندهٔ واقعی بدون وزن قرقره (گرم)',W.remaining(data,p),'number','min="0" max="'+E(p.weight)+'" step="0.001" inputmode="decimal" required',true)+
  input('adjustNote','یادداشت (اختیاری)','','text','maxlength="200" placeholder="مثلاً مصرف قبل از ثبت در اپ"',true)+
  '<p class="muted wide">این کار فقط موجودی فیلامنت را اصلاح می‌کند؛ پرینت، ضایعات و قیمت خرید ثبت‌شده عوض نمی‌شوند.</p>'+remember();
 }
 if(kind==='spool'){p=get('spools')||{material:'PLA',weight:1000};title=id?'ویرایش قرقره':'ثبت خرید قرقره';
 html=req('name','نام / برند',p.name)+req('color','رنگ',p.color)+input('material','جنس فیلامنت',p.material,'text','required maxlength="32" list="materials"')+'<datalist id="materials">'+['PLA','PLA+','PETG','ABS','TPU','ASA','PA','PC'].map(x=>'<option value="'+x+'"></option>').join('')+'</datalist>'+
 no('weight','وزن اولیه (گرم)',p.weight,.001)+no('price','قیمت کل خرید (تومان)',p.price,0,1)+no('min','آستانهٔ این قرقره (اختیاری)',p.min,0,'any',false)+'<div class="wide spool-editor-preview">'+spoolPicture(p.color,p.material,true)+'</div>'+remember();}
 if(kind==='product-archive'||kind==='product-restore'||kind==='product-photo'){
  p=get('products');if(!p)return;
  title=kind==='product-archive'?'حذف از فهرست فعال':kind==='product-restore'?'بازگردانی محصول':'عکس محصول';
  html='<p class="notice wide"><strong>'+E(p.name)+'</strong></p>'+
   (kind==='product-photo'?productPhotoFields(p):'<p class="muted wide">'+(kind==='product-archive'
    ?'محصول به بایگانی می‌رود و از تولید، سفارش جدید و ویترین تازه کنار گذاشته می‌شود. سوابق و موجودی حفظ می‌شوند. لینک‌های مشتری که قبلاً ساخته شده‌اند تغییر نمی‌کنند.'
    :'محصول به فهرست فعال و ویترین‌های انتخاب‌شدهٔ قبلی برمی‌گردد. لینک‌های قبلی تغییر نمی‌کنند.')+'</p>');
 }
 if(kind==='product'){if(!data.spools.length){go('spools');tell('اول یک قرقره ثبت کن.');return}p=get('products')||{level:'simple',...W.defaultMarkup,opening:0,extra:0,channels:[],...(fromModel?{name:fromModel.name,spool:ModelShelf.spool(data,fromModel)?.id||'',grams:fromModel.grams,hours:fromModel.seconds?fromModel.seconds/3600:undefined}:{})};p={...p,...W.productMarkup(p)};if(p.stockOnly){p.grams=undefined;p.hours=undefined;}title=id?'ویرایش محصول':'تعریف محصول';
 html=productPhotoFields(p,fromModel)+req('name','نام محصول',p.name)+opts('spool','قرقرهٔ مبنای قیمت',fromModel||p.stockOnly?[['','قرقرهٔ هم‌جنس را تعیین کن'],...sOpts()]:sOpts(),p.spool)+no('grams','وزن هر عدد با ساپورت (گرم)',p.grams,.001)+no('hours','ساعت پرینت هر عدد',p.hours)+no('extra','هزینهٔ جانبی هر عدد (تومان)',p.extra,0,1)+opts('level','پیچیدگی',Object.entries(tier),p.level)+no('retail','سود افزودهٔ تک (%)',p.retail)+no('opening','موجودی اولیه (بدون ثبت پرینت)',p.opening,0,1)+area('description','توضیح قابل‌نمایش به مشتری (اختیاری)',p.description)+
 '<fieldset><legend>نمایش در ویترین‌ها</legend>'+W.shops.map((s,i)=>chk('c'+i,s,p.channels.includes(i))).join('')+'</fieldset>'+remember();}
 if(kind==='print'){if(!data.spools.length){go('spools');tell('اول یک قرقره ثبت کن.');return}const first=W.readyProducts(data)[0];p={result:first?'good':'bad'};title='ثبت پرینت';
 html='<fieldset class="wide ops-gcode"><legend>پر کردن از فایل اسلایسر</legend><label>فایل متنی G-code<input type="file" accept=".gcode,.gco" id="gcode-info-in"></label><p id="gcode-info-note" aria-live="polite">وزن و زمان را از فایل می‌خواند؛ چیزی آپلود نمی‌شود.</p><button type="button" id="gcode-info-apply" hidden>اعمال مقادیر خوانده‌شده</button></fieldset>'+date('date','تاریخ',today())+opts('result','نتیجهٔ تولید',[['good','سالم'],['bad','خراب / ضایعات']],p.result)+opts('product','محصول',[['','بدون محصول (فقط ضایعات)'],...pOpts()],first?.id||'')+opts('spool','قرقرهٔ مصرفی',sOpts(),first?.spool)+no('qty','تعداد قطعهٔ سالم',1,0,1)+no('grams','کل وزن مصرفی با ساپورت (گرم)','',.001)+no('hours','کل ساعت پرینت',0)+no('extra','هزینهٔ جانبی این نوبت (تومان)',0,0,1)+input('file','نام فایل STL / 3MF (اختیاری)','','text','maxlength="180"',true)+area('note','تنظیمات اسلایسر / علت خرابی','')+remember();}
 if(kind==='order'){const old=get('orders'),first=W.readyProducts(data)[0];if(!old&&!first){go('products');tell('اول یک محصول فعال تعریف کن.');return}p=old?{...old,status:nextStatus||old.status}:{product:first.id,date:today(),type:'retail',qty:1,extra:0,status:'new'};title=id?'ویرایش سفارش':'ثبت سفارش';
 html=req('customer','نام مشتری',p.customer)+date('date','تاریخ سفارش',p.date)+date('due','موعد تحویل (اختیاری)',p.due,false)+opts('product','محصول',pOpts(p.product),p.product)+opts('type','نوع فروش',[['retail','تکی'],['wholesale','عمده']],p.type)+no('qty','تعداد',p.qty,1,1)+no('unit','قیمت فروش هر عدد (تومان)',p.unit??W.quote(data,W.find(data.products,p.product))[p.type],0,1)+no('extra','هزینهٔ مستقیم سفارش (تومان)',p.extra,0,1)+opts('status','وضعیت',Object.entries(statuses),p.status)+area('note','یادداشت سفارش (اختیاری)',p.note)+remember();}
 if(kind==='service'){p=get('service')||{date:today(),cost:0,kind:'سرویس دوره‌ای'};title=id?'ویرایش سرویس':'ثبت سرویس پرینتر';
 html=req('printer','نام پرینتر',p.printer)+date('date','تاریخ انجام',p.date)+opts('kind','نوع خدمت',[['سرویس دوره‌ای','سرویس دوره‌ای'],['تعمیر','تعمیر'],['تعویض قطعه','تعویض قطعه'],['کالیبراسیون','کالیبراسیون']],p.kind)+no('cost','هزینه (تومان)',p.cost,0,1)+date('next','موعد بعدی (اختیاری)',p.next,false)+area('note','کار انجام‌شده / قطعات',''+(p.note??''));}
 if(kind==='shop'){p=data.shops[activeShop];title='تنظیمات '+W.shops[activeShop];
 html=opts('price','نمایش قیمت',[['retail','تک'],['wholesale','عمده'],['hidden','مخفی']],p.price)+'<fieldset><legend>موجودی</legend>'+chk('stock','نمایش موجود / ناموجود',p.stock)+'</fieldset><fieldset><legend>رنگ‌های قابل تولید</legend>'+chk('showColors','نمایش رنگ‌های قابل سفارش',p.showColors!==false)+'</fieldset>';}
 if(kind==='prefs'){title='پیش‌فرض‌های کارگاه';html=no('rate','نرخ ساعتی برق و استهلاک (تومان)',data.rate,0,1)+no('min','آستانهٔ کمبود (گرم)',data.min)+opts('priceRound','گرد کردن قیمت فروش به بالا',W.priceSteps.map(step=>[step,'مضرب '+M(step)]),W.priceStep(data),true);}
 if(kind==='live-price'){
  title='قیمت زندهٔ لینک قبلی';
  html='<p class="wide notice">لینک تصویری همین ویترین را وارد کن. از این به بعد فقط قیمت‌ها از کارگاه می‌آیند؛ آدرس، عکس‌ها و فهرست محصولات همان می‌ماند. حالت انتخاب‌شده: '+(data.shops[activeShop].price==='wholesale'?'عمده':'تکی')+'.</p>'+
   input('liveLink','آدرس کامل لینک مشتری','','url','required maxlength="22000" dir="ltr"',true);
 }
 if(kind==='share'){
  title='لینک '+W.shops[activeShop];const u=new URL(location.href);u.search='';
  const allowed=u.protocol==='https:'&&!['localhost','127.0.0.1','0.0.0.0','[::1]'].includes(u.hostname);
  if(!allowed)html='<p class="wide notice">برای ساخت لینک مشتری، اپ را با آدرس اصلی باز کن.</p>';
  else if(sync.ownerId()&&window.LayeStorefront){
   const snapshot=shopSnapshot(activeShop);
   html='<p class="wide notice">این لینک بدون ورود باز می‌شود. فقط '+N(snapshot.items.length)+' محصول این گروه و قیمت و موجودی مجازشان همراه تصاویرشان دیده می‌شود. فایل چاپ و اطلاعات کارگاه در لینک نیست. قیمت در لینک‌های تصویریِ زنده خودکار به‌روز می‌شود. اعتبار لینک ۹۰ روز است.</p><div id="storefront-link-box" class="wide"></div>';
  } else {
   const snapshot=shopSnapshot(activeShop);
   u.hash='v='+W.encode({...snapshot,items:snapshot.items.map(({thumb,...item})=>item)});
   html='<p class="wide notice">این لینک متنی است و قیمتش ثابت می‌ماند. برای قیمت زنده، ابتدا وارد حساب کارگاه شو.</p><label class="wide">آدرس ویترین<input id="share-link" class="snapshot-link" readonly value="'+E(u.href)+'"></label>';
  }
 }
 editor={kind,id,fromModel,photo:p?.photo,photoLoading:false};$('#dialog-title').textContent=title;fields.innerHTML=html;$('#err').textContent='';
 const submit=$('#form button[type=submit]');submit.hidden=kind==='share'&&!$('#share-link')&&!$('#storefront-link-box');submit.disabled=false;submit.textContent=kind==='share'?($('#share-link')?'کپی لینک':'ساخت لینک تصویری'):kind==='product-archive'?'بایگانی محصول':kind==='product-restore'?'بازگردانی':'ذخیره';
 dlg.showModal();
 live();
}
function go(v){page=v;filter='all';render();window.scrollTo({top:0});Array.from(document.querySelectorAll('nav [aria-current=page]')).find(el=>el.getClientRects().length)?.focus({preventScroll:true});}
function live(changed){const el=$('#live'),k=editor?.kind;if(!el)return;
const sp=W.find(data.spools,value('spool')), pr=W.find(data.products,value('product'));
const n=W.num;
if(['stock-edit','stock-add','stock-new'].includes(k)){
 const mode=value('stockMode')||'add',target=value('stockTarget');
 const p=target.startsWith('p:')?W.find(data.products,target.slice(2)):null;
 const before=p?W.onhand(data,p):0,held=p?W.reserved(data,p):0;
 const input=form.elements.stockQuantity;input.min=mode==='add'?1:0;
 if(changed==='stockTarget')input.value=mode==='count'?before:'';
 const effective=input.value;
 if(effective===''){el.textContent='تعداد را وارد کن.';return;}
 const after=mode==='add'?before+Number(effective):Number(effective);
 el.textContent='موجودی ثبت‌شده: '+N(before)+' ← پس از ذخیره: '+N(after)+(held?' · رزرو: '+N(held):'')+
  (after<held?' · شمارش کمتر از تعداد رزروشده است.':'');
 return;
}
if(k==='spool-adjust'){
 const s=W.find(data.spools,editor.id),raw=value('measured');if(!s||raw===''){el.textContent='ماندهٔ واقعی را وارد کن.';return;}
 const diff=Math.round((Number(raw)-W.remaining(data,s))*1000)/1000;
 el.textContent=diff?(diff<0?'کاهش موجودی: ':'افزایش موجودی: ')+N(Math.abs(diff))+' گرم':'مانده تغییری نمی‌کند.';
}
if(k==='spool'){el.textContent='قیمت هر گرم: '+N(n(value('price'))/Math.max(.001,n(value('weight'))))+' تومان';
 if(changed==='color'||changed==='material'){const view=$('#spool-preview');if(view)view.outerHTML=spoolPicture(value('color'),value('material'),true);}}

if(k==='product'){
 if(!sp||!value('grams')||!value('hours')){el.textContent='برای محاسبه، قرقره، وزن و زمان هر قطعه را مشخص کن.';return;}
 let q=W.quote(data,{spool:value('spool'),grams:n(value('grams')),hours:n(value('hours')),extra:n(value('extra')),retail:n(value('retail')),channels:W.shops.map((_,i)=>i).filter(i=>form.elements.namedItem('c'+i)?.checked)});
 el.textContent='هزینه: '+M(q.cost)+' · عمده: '+M(q.wholesale)+' · تک: '+M(q.retail);}
if(k==='print'){if(changed==='product'&&pr){form.elements.spool.value=pr.spool;applyRecipe(pr)}
 if(changed==='qty'&&pr&&value('result')==='good'&&!editor.gcodeApplied)applyRecipe(pr);
 if(changed==='result'&&value('result')==='good'){form.elements.qty.value=Math.max(1,n(value('qty')));if(pr)applyRecipe(pr);}
 if(!changed&&pr&&!value('grams')&&value('result')==='good')applyRecipe(pr);
 form.elements.qty.disabled=value('result')==='bad';
 const s=W.find(data.spools,value('spool'));el.textContent='ماندهٔ قرقره: '+N(s?W.remaining(data,s):0)+' گرم · هزینهٔ این نوبت: '+M(W.cost(n(value('grams')),n(value('hours')),n(value('extra')),W.gram(s),data.rate));}
if(k==='order'&&pr){if(changed==='type'||changed==='product')form.elements.unit.value=W.quote(data,pr)[value('type')];el.textContent='موجودی آزاد: '+N(Math.max(0,W.avail(data,pr)))+' · سود تخمینی: '+M(n(value('qty'))*(n(value('unit'))-W.quote(data,pr).cost)-n(value('extra')));}
}
function applyRecipe(p){if(value('result')!=='good'||editor?.gcodeApplied)return;const n=Math.max(1,W.num(value('qty')));for(const k of ['grams','hours','extra'])form.elements[k].value=Math.round(p[k]*n*1000)/1000;}
form.addEventListener('input',e=>{if(e.target.tagName!=='SELECT')live(e.target.name)});
form.addEventListener('change',e=>{if(e.target.tagName==='SELECT')live(e.target.name)});
form.addEventListener('change',async e=>{
 const f=e.target;if(f.id!=='gcode-info-in'||editor?.kind!=='print')return;
 const current=editor, file=f.files[0], note=$('#gcode-info-note'), apply=$('#gcode-info-apply');
 const ticket=Symbol();current.gcodeTicket=ticket;current.gcodeInfo=null;apply.hidden=true;
 if(!file){note.textContent='فایلی انتخاب نشده.';return;}
 note.textContent='در حال خواندن اطلاعات فایل…';
 try{
  const info=await LayeGcode.read(file);
  if(!dlg.open||editor!==current||current.gcodeTicket!==ticket)return;
  const parts=[info.grams?N(info.grams)+' گرم':null,info.seconds?N(Math.floor(info.seconds/60))+' دقیقه و '+N(Math.round(info.seconds%60))+' ثانیه':null].filter(Boolean);
  note.textContent=(parts.length?parts.join(' · ')+' برای کل نوبت چاپ.':'وزن یا زمان معتبر در فایل پیدا نشد.')+(info.multi?' فایل چندفیلامنته است؛ وزن به یک قرقره نسبت داده نشد.':'');
  current.gcodeInfo={...info,name:file.name.slice(0,180)};apply.hidden=!parts.length;
 }catch(err){if(dlg.open&&editor===current&&current.gcodeTicket===ticket)note.textContent=err.message;}
});
form.addEventListener('click',e=>{
 if(e.target.id!=='gcode-info-apply'||!editor?.gcodeInfo)return;
 const info=editor.gcodeInfo;
 if(info.grams)form.elements.grams.value=info.grams;
 if(info.seconds)form.elements.hours.value=Number((info.seconds/3600).toFixed(8));
 form.elements.file.value=info.name;editor.gcodeApplied=true;live('gcode');
 $('#gcode-info-note').textContent+=' به فرم اضافه شد؛ قبل از ثبت، قرقره و تعداد را بررسی کن.';
 e.target.hidden=true;form.elements.spool.focus();
});
function trim(s){return String(s??'').trim()}
form.addEventListener('submit',async e=>{
e.preventDefault();if(!editor||editor.photoLoading)return;const {kind,id,fromModel,photo}=editor;
if(kind==='live-price'){
 const current=editor,submit=form.querySelector('button[type=submit]'),raw=value('liveLink');
 submit.disabled=true;$('#err').textContent='';
 try{
  const url=new URL(raw),samePath=url.pathname.replace(/index\.html$/,'')===location.pathname.replace(/index\.html$/,'');
  const token=new URLSearchParams(url.hash.slice(1)).get('s');
  if(url.origin!==location.origin||!samePath||!LayeStorefront.isToken(token))throw Error('این لینک تصویری Dijan Workspace نیست؛ لینک متنیِ قدیمی قابل تبدیل نیست.');
  await sync.tick();if(editor!==current||!dlg.open)return;
  if(sync.state().mode!=='ready')throw Error('اول داده‌های کارگاه را همگام کن و دوباره بزن.');
  if(!await LayeStorefront.enableLive(token,activeShop,sync.privateFetch))throw Error('لینک فعالِ این حساب و ویترین پیدا نشد یا نام محصولاتش با ویترین فعلی یکی نیست.');
  if(editor===current&&dlg.open){dlg.close();tell('قیمت زنده روی همان لینک فعال شد.');}
 }catch(err){if(editor===current&&dlg.open)$('#err').textContent=err.message;}
 finally{if(editor===current)submit.disabled=false;}
 return;
}
if(kind==='share'){
 const el=$('#share-link'), host=$('#storefront-link-box'), submit=form.querySelector('button[type=submit]');
 if(!el&&host){
  const current=editor;submit.disabled=true;
  try{
   const live=data.shops[activeShop].price!=='hidden';
   if(live){await sync.tick();if(editor!==current||!dlg.open)return;if(sync.state().mode!=='ready')throw Error('برای قیمت زنده، اول داده‌های کارگاه را همگام کن.');}
   const snapshot=shopSnapshot(activeShop);
   const palette=window.LayeStorefront.colorFragment(snapshot.items);
   const token=await window.LayeStorefront.create(snapshot,sync.privateFetch,live?activeShop:undefined);
   if(editor!==current||!dlg.open)return;
   const u=new URL(location.href);u.hash='s='+token+(palette?'&c='+palette:'')+(snapshot.wholesale?'&w=1':'');u.search='';
   host.innerHTML='<label>آدرس ویترین<input id="share-link" class="snapshot-link" readonly value="'+E(u.href)+'"></label>';
   submit.textContent='کپی لینک';$('#share-link').focus();
  }catch(err){if(editor===current&&dlg.open)$('#err').textContent=err.message||'لینک ساخته نشد؛ دوباره تلاش کن.';}
  finally{if(editor===current)submit.disabled=false;}
  return;
 }
 if(!el)return;try{await navigator.clipboard.writeText(el.value);dlg.close();tell('لینک ویترین کپی شد.')}catch{el.select();$('#err').textContent='کپی خودکار در دسترس نیست؛ لینک انتخاب‌شده را کپی کن.'}return;
}
const f=new FormData(form), s=k=>trim(f.get(k)), n=k=>W.num(f.get(k)), next=structuredClone(data), i=id||W.uid();
const up=(k,x)=>{let pos=next[k].findIndex(a=>a.id===i);if(pos<0)next[k].push(x);else next[k][pos]=x};
try{
 if(['stock-edit','stock-add','stock-new'].includes(kind)){
  if(s('stockQuantity')==='')throw Error('تعداد قطعه را وارد کن.');
  const target=s('stockTarget'),mode=s('stockMode')||'add';
  let pid=target.startsWith('p:')?target.slice(2):null;
  if(!pid){
   const model=target.startsWith('m:')?next.models?.find(x=>x.sourceKey===target.slice(2)):null;
   if(kind!=='stock-new'&&!model)throw Error('ابتدا محصول یا مدل را انتخاب کن.');
   if(Number(s('stockQuantity'))<1)throw Error('برای ثبت قطعهٔ جدید، تعداد باید بیشتر از صفر باشد.');
   const p=W.stockProduct(next,i,model?.name||s('stockName'));pid=p.id;if(model)p.modelSource=model.sourceKey;
  }
  const event=W.stockMovement(next,pid,mode,Number(s('stockQuantity')),today(),s('stockNote'));
  if(!event){dlg.close();tell('موجودی تغییری نکرد.');return;}
  persist(next);dlg.close();render();tell('موجودی قطعه ثبت شد.');return;
 }
 if(kind==='spool'){if(!s('name')||!s('color')||!s('material'))throw Error('نام، رنگ و جنس قرقره را وارد کن.');
 const previous=W.find(next.spools,i);
 const x={id:i,name:s('name'),color:s('color'),material:s('material'),weight:n('weight'),price:n('price'),min:s('min')?n('min'):null,...(previous?.adjustments?{adjustments:previous.adjustments}:{})};
 if(W.remaining(next,x)<0||W.remaining(next,x)>Math.round(x.weight*1000)/1000)throw Error('وزن اولیه با مصرف و ماندهٔ ثبت‌شده سازگار نیست.');up('spools',x);}
 if(kind==='spool-adjust'){if(!s('measured'))throw Error('ماندهٔ واقعی را وارد کن.');const adjusted=W.adjustSpool(next,id,Number(s('measured')),today(),s('adjustNote'));if(!adjusted){dlg.close();return;}}
 if(kind==='product-archive'||kind==='product-restore')W.archiveProduct(next,id,kind==='product-archive');
 if(kind==='product-photo'){
  const p=W.find(next.products,id);if(!p)throw Error('محصول پیدا نشد.');
  if(photo===undefined)delete p.photo;else p.photo=photo;
 }
 if(kind==='product'){if(!s('name'))throw Error('نام محصول را وارد کن.');if(!W.find(next.spools,s('spool')))throw Error('قرقرهٔ مبنای قیمت را انتخاب کن.');const origin=fromModel?.sourceKey||W.find(next.products,i)?.modelSource;const previous=W.find(next.products,i);const p={id:i,pricePolicy:'custom',...(previous?.archived?{archived:true}:{}),...(previous?.stockAdjustments?{stockAdjustments:previous.stockAdjustments}:{}),...(photo!==undefined?{photo}:{}),...(origin?{modelSource:origin}:{}),name:s('name'),description:s('description'),spool:s('spool'),level:s('level'),grams:n('grams'),hours:n('hours'),extra:n('extra'),retail:n('retail'),wholesale:previous?.wholesale??W.defaultMarkup.wholesale,opening:n('opening'),channels:W.shops.map((_,i)=>i).filter(i=>f.has('c'+i))};if(W.onhand(next,p)<0)throw Error('این اصلاح موجودی آماده را منفی می‌کند.');up('products',p);}
 if(kind==='print')W.print(next,{id:i,date:s('date'),result:s('result'),product:s('product'),spool:s('spool'),qty:n('qty'),grams:n('grams'),hours:n('hours'),extra:n('extra'),file:s('file'),note:s('note')});
 if(kind==='order'){if(!s('customer'))throw Error('نام مشتری را وارد کن.');W.order(next,{id:i,customer:s('customer'),date:s('date'),...(s('due')?{due:s('due')}:{}),product:s('product'),type:s('type'),status:s('status'),qty:n('qty'),unit:n('unit'),extra:n('extra'),note:s('note')});}
 if(kind==='service'){if(!s('printer'))throw Error('نام پرینتر را وارد کن.');up('service',{id:i,printer:s('printer'),date:s('date'),kind:s('kind'),cost:n('cost'),next:s('next'),note:s('note')});}
 if(kind==='shop')next.shops[activeShop]={price:s('price'),stock:f.has('stock'),showColors:f.has('showColors')};
 if(kind==='prefs'){next.rate=n('rate');next.min=n('min');const step=n('priceRound');if(!W.priceSteps.includes(step))throw Error('مضرب گرد کردن معتبر نیست.');next.priceRound=step;}
 persist(next);dlg.close();render();
 if(kind==='product-archive'){tell('محصول به بایگانی رفت.');return;}
 if(kind==='product-restore'){tell('محصول به فهرست فعال برگشت.');return;}
 if(kind==='product-photo'){tell('عکس محصول به‌روز شد.');return;}
 if(kind==='spool-adjust'){tell('ماندهٔ قرقره ثبت شد.');return;}
 if(kind==='print'){const sp=W.find(data.spools,s('spool'));tell(low(sp)?'پرینت ثبت شد؛ قرقره به آستانهٔ کمبود رسیده.':'پرینت ثبت شد.')}else tell('ذخیره شد.');
}catch(err){$('#err').textContent=err.message;}
});
$('#close').onclick=$('#cancel').onclick=()=>dlg.close();
function renderMenu(which){
 const panel=$('#app-menu');if(!panel)return;
 const body=panel.querySelector('[data-menu-body]');
 panel.querySelector('h2').textContent=which==='install'?'نصب اپ':which==='quick'?'ثبت سریع':'بخش‌های کارگاه';
 if(which==='install'){
  body.innerHTML='<p class="muted">'+E(window.LayeInstall?.standalone()?'اپ همین حالا در حالت برنامه باز است.':'اپ را از صفحهٔ اصلی مثل یک اپ باز کن. اطلاعات خصوصی با همان حساب همگام می‌ماند.')+'</p>'+
   '<div class="install-guide"><p><strong>آیفون و آیپد:</strong> در Safari گزینهٔ اشتراک‌گذاری و سپس <bdi>Add to Home Screen</bdi> را بزن.</p><p><strong>اندروید و دسکتاپ:</strong> در منوی مرورگر «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را بزن.</p></div>';
 }else if(which==='quick'){
  body.innerHTML='<div class="app-menu-grid quick-menu-grid">'+[['print','ثبت پرینت','prints'],['order','سفارش جدید','orders'],['spool','خرید قرقره','spools'],['stock-edit','ثبت موجودی','inventory']].map(([action,label,glyph])=>'<button type="button" data-action="quick:'+action+'">'+icon(glyph)+E(label)+'</button>').join('')+'</div>';
 }else{
  body.innerHTML='<div class="app-menu-grid">'+['spools','prints','shops','service','settings'].map(k=>navItem(k)).join('')+'</div><button type="button" class="app-menu-install" data-action="app-install">'+icon('install')+'نصب اپ روی دستگاه</button>';
 }
 if(!panel.open)panel.showModal();
}
function installLaye(){
 const api=window.LayeInstall;
 if(api?.canPrompt())void api.prompt().catch(()=>renderMenu('install'));
 else renderMenu('install');
}
document.querySelector('#app-menu')?.addEventListener('click',e=>{
 const action=e.target.closest('[data-action]')?.dataset.action;if(!action)return;
 if(action==='app-install'){installLaye();return;}
 if(action.startsWith('quick:')){e.currentTarget.close();open(action.slice(6));return;}
 if(action==='app-menu-close'){e.currentTarget.close();return;}
 if(action.startsWith('go:')){e.currentTarget.close();go(action.slice(3));}
});
app.addEventListener('click',e=>{
 const bt=e.target.closest('[data-action]');if(!bt)return;
 const [k,v]=bt.dataset.action.split(':');
 if(k==='app-quick'){renderMenu('quick');return}
 if(k==='app-more'){renderMenu('more');return}
 if(k==='app-install'){installLaye();return}
 if(k==='sync-now'){sync.tick();return}
 if(k==='sync-out'){sync.signOut();return}
 if(k==='sync-push'||k==='sync-pull'){sync.choose(k==='sync-push'?'push':'pull');return}
 if(k==='go'){go(v);return}
 if(k==='filter'){filter=v;render();app.querySelector('[aria-pressed=true]')?.focus();return}
 if(k==='order-view'||k==='order-stage'){if(k==='order-view')orderView=v;else orderStage=v;render();app.querySelector('[data-action="'+k+':'+v+'"]')?.focus();return}
 if(k==='order-next'){const o=W.find(data.orders,v);if(o&&stageNext[o.status])open('order',v,undefined,stageNext[o.status]);return}
 if(k==='shop-width'){shopPhone=!shopPhone;render();$('[data-action=shop-width]')?.focus();return}
 if(k==='shop-tab'){activeShop=Number(v);render();app.querySelector('[aria-pressed=true]')?.focus();return}
 if(k==='backup'){if(storageIssue){tell(storageIssue);return}const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='laye-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);tell('بکاپ آماده شد.');return}
 if(k==='restore'){$('#backup-in').click();return}
 if(k==='models-import'){$('#models-in').click();return}
 if(k==='inventory-view'){invFilter=v;render();$('[data-action="inventory-view:'+v+'"]')?.focus();return}
 if(k==='product-list'){productView=v;render();app.querySelector('[data-action="product-list:'+v+'"]')?.focus();return}
 if(k==='model-group'){modelGroup=v;render();return}
 if(k==='model-new'){const m=(data.models||[]).find(x=>x.sourceKey===v);if(m)open('product',null,m);return}
 open(k,v);
});
app.addEventListener('submit',e=>{if(!e.target.matches('[data-sync-login]'))return;e.preventDefault();const f=e.target;const pass=f.elements.secret.value;f.elements.secret.value='';sync.signIn(f.elements.email.value,pass,!!f.elements.keep?.checked);});
app.addEventListener('input',e=>{if(e.target.id==='inventory-search'){invQuery=e.target.value;$('#inventory-results').innerHTML=inventoryRows();}else if(e.target.id==='product-search'){productQuery=e.target.value;$('#product-results').innerHTML=productCards();}else if(e.target.id==='model-search'){modelQuery=e.target.value;$('#model-results').innerHTML=modelCards();}});
app.addEventListener('change',async e=>{if(e.target.matches('[data-order-stage]')){orderStage=e.target.value;render();$('[data-order-stage]')?.focus();return;}if(e.target.id==='models-in'){
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{await importModelFile(f);}catch(err){tell('ورود مدل انجام نشد: '+err.message)}return;
}if(e.target.id!=='backup-in')return;const f=e.target.files[0];e.target.value='';if(!f)return;
 try{if(f.size>8000000)throw Error('فایل بکاپ بیش از حد بزرگ است.');const d=W.restore(await f.text());if(!confirm('بکاپ شامل '+N(d.spools.length)+' قرقره، '+N(d.products.length)+' محصول و '+N(d.orders.length)+' سفارش است. داده‌های فعلی جایگزین شوند؟'))return;persist(d,true);render();tell('بکاپ بازیابی شد.');}
 catch(err){tell('بازیابی انجام نشد: '+err.message)}
});
window.addEventListener('hashchange',render);
compactLayout.addEventListener?.('change',()=>{if(!isCustomer()&&!dlg.open)render()});
window.addEventListener('storage',e=>{sync.sessionEvent(e);if(e.key===key&&!isCustomer()){data=load();if(dlg.open)dlg.close();render();sync.changed();tell('داده از تب دیگری به‌روزرسانی شد.');}});
render();
if(sync.enabled){
  sync.tick();
  setInterval(()=>{if(!document.hidden)sync.tick();},15000);
  window.addEventListener('online',sync.tick);
  window.addEventListener('focus',sync.tick);
  window.addEventListener('pageshow',sync.tick);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync.tick();});
}
