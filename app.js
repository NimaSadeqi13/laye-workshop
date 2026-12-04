'use strict';
const W=Workshop, $=s=>document.querySelector(s), app=$('#app'), dlg=$('#editor'), form=$('#form'), fields=$('#fields');
const key='laye.workshop.v1', persian=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=x=>persian.format(x), M=x=>N(Math.round(x))+' تومان', D=x=>{try{return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium'}).format(new Date(x+'T12:00:00'))}catch{return E(x)||'—'}};
const today=()=>{let d=new Date();return [d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-')};
const nav=[['home','◈','داشبورد'],['spools','◉','فیلامنت'],['products','▣','محصولات'],['prints','▤','تولید'],['orders','☷','سفارش‌ها'],['shops','▥','ویترین‌ها'],['service','⚙','سرویس پرینتر'],['settings','⬇','تنظیمات و بکاپ']];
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
 products:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
 prints:'<path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7zm9-3h1"/>',
 orders:'<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 10h6m-6 4h6m-6 4h4"/>',
 shops:'<path d="M4 9l2-5h12l2 5m-16 0c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M5 12v8h14v-8m-9 8v-6h4v6"/>',
 service:'<path d="m14 6 4-2 2 2-2 4-4 1-7 8-3 1 1-3 8-7z"/>',
 settings:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><circle cx="12" cy="12" r="3"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 install:'<path d="M12 3v11m-4-4 4 4 4-4M5 15v5h14v-5"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>'
};
const icon=k=>'<svg class="shell-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+glyphs[k]+'</svg>';
const wordmark=()=>'<span class="mark app-mark" aria-hidden="true"><img src="icons/laye.svg" alt="" width="44" height="44"></span>';
const brand=()=>'<div class="brand app-brand">'+wordmark()+'<div><strong>لایه</strong><p>مدیریت کارگاه پرینت سه‌بعدی</p></div></div>';
const primaryMobile=['home','spools','products','orders'];
const sections=[
 ['کارگاه',['home','spools','products','prints','orders']],
 ['مدیریت',['shops','service','settings']]
];
const navItem=(key,label='')=>{
 const n=nav.find(x=>x[0]===key);
 return '<button type="button" class="app-nav-item" data-action="go:'+key+'" aria-current="'+(key===page?'page':'false')+'">'+icon(key)+'<span>'+E(label||n[2])+'</span></button>';
};
function appFrame(content){
 const mobile=primaryMobile.map(k=>navItem(k,k==='home'?'خانه':'')).join('');
 const menu=sections.map(([title,keys])=>'<p class="nav-caption">'+title+'</p><div class="app-side-section">'+keys.map(k=>navItem(k)).join('')+'</div>').join('');
 return '<div class="shell laye-app"><aside class="rail app-rail">'+brand()+
 '<nav aria-label="ناوبری کارگاه">'+menu+'</nav><button type="button" class="rail-install" data-action="app-install">'+icon('install')+'<span>نصب لایه</span></button></aside>'+
 '<div class="app-workspace"><header class="app-topbar"><div class="app-mobile-brand">'+brand()+'</div><p class="app-crumb"><span>فضای کار</span><span aria-hidden="true"> / </span><strong>'+E(nav.find(n=>n[0]===page)?.[2]||'داشبورد')+'</strong></p><button type="button" id="sync-badge" data-action="go:settings" class="quiet app-sync"></button></header>'+
 '<main id="main">'+content+'</main></div>'+
 '<nav class="app-dock" aria-label="دسترسی سریع">'+mobile+'<button type="button" class="app-nav-item" data-action="app-more" aria-haspopup="dialog" aria-current="'+(primaryMobile.includes(page)?'false':'page')+'">'+icon('more')+'<span>بیشتر</span></button></nav></div>';
}
const dt=x=>'<bdi>'+D(x)+'</bdi>', badge=(s,w=false)=>'<span class="badge '+(w?'warn':'')+'">'+E(s)+'</span>';
const rv=()=>[...data.prints].reverse();
const goodTitle=x=>x.result==='good'?'سالم':'خراب / ضایعات';
const productName=id=>W.find(data.products,id)?.name||'—';
const spoolName=id=>W.find(data.spools,id)?.name||'—';
const low=s=>W.remaining(data,s)<=(s.min??data.min);
const isCustomer=()=>/^#(?:v|s)=/.test(location.hash);
const moneyTile=(label,price,kind='')=>'<div class="money-tile '+kind+'"><span>'+label+'</span><strong><bdi>'+N(Math.round(price))+'</bdi></strong><small>تومان</small></div>';
function publicItems(p){
 return p.items.length?'<div class="shop-grid">'+p.items.map(x=>{
  const thumb=window.LayeStorefront?.safeThumb(x.thumb)||'';
  const picture=thumb?'<img loading="lazy" decoding="async" src="'+E(thumb)+'" alt="'+E(x.name)+'">':'<div class="shop-no-photo"><span aria-hidden="true">≋</span><small>بدون تصویر</small></div>';
  return '<article class="shop-item"><div class="shop-media">'+picture+'</div><div class="shop-copy"><h3>'+E(x.name)+'</h3>'+
   (x.description?'<p class="muted desc">'+E(x.description)+'</p>':'')+
   ('price'in x?moneyTile('قیمت فروش',x.price,'retail'):'')+
   ('available'in x?'<span class="shop-stock '+(x.available?'in-stock':'')+'">'+(x.available?'موجود':'ناموجود')+'</span>':'')+'</div></article>';
 }).join('')+'</div>':box('فعلاً محصولی در این ویترین نیست.');
}
function shopFrame(title,body,kicker='ویترین مشتری'){
 return '<main class="public storefront">'+brand()+'<header class="shop-hero"><p class="eyebrow">'+E(kicker)+'</p><h1>'+E(title)+'</h1></header>'+body+'</main>';
}
function shopSnapshot(index){
 const p=W.snapshot(data,index);
 const selected=data.products.filter(x=>x.channels.includes(index));
 return {...p,items:p.items.map((row,i)=>{
  const m=data.models?.find(x=>x.sourceKey===selected[i]?.modelSource);
  const thumb=window.LayeStorefront?.safeThumb(m?.thumb)||'';
  return thumb?{...row,thumb}:row;
 })};
}
function publicView(){
 const hash=location.hash;
 if(hash.startsWith('#v=')){
  try{const p=W.decode(hash.slice(3));app.innerHTML=shopFrame(p.title,publicItems(p)+'<p class="muted zone">قیمت و موجودی مربوط به زمان ساخت لینک است.</p>');}
  catch{app.innerHTML=shopFrame('لینک ویترین',box('لینک ویترین ناقص یا نامعتبر است.'));}
  return;
 }
 app.innerHTML=shopFrame('ویترین لایه','<p role="status">در حال دریافت ویترین…</p>');
 Promise.resolve().then(()=>window.LayeStorefront.read(hash.slice(3))).then(p=>{
  if(location.hash===hash)app.innerHTML=shopFrame(p.title,publicItems(p)+'<p class="muted zone">قیمت و موجودی مربوط به زمان ساخت لینک است.</p>');
 }).catch(()=>{if(location.hash===hash)app.innerHTML=shopFrame('لینک ویترین',box('ویترین پیدا نشد یا اتصال برقرار نیست.'));});
}
function home(){
const s=W.stats(data);
const metric=(glyph,a,v,f)=>'<article class="card app-metric"><div class="metric-head">'+icon(glyph)+'<span>'+a+'</span></div><strong>'+v+'</strong><small>'+f+'</small></article>';
const openOrders=data.orders.filter(o=>!['done','cancel'].includes(o.status)).length;
const countModels=(data.models||[]).length;
return '<section class="work-summary"><div class="work-copy"><p class="eyebrow">داشبورد کارگاه</p><h1>کارگاه لایه</h1><p class="muted">'+(s.low.length?N(s.low.length)+' قرقره نزدیک به اتمام است':'موجودی، تولید و سفارش‌ها در یک نگاه')+'</p>'+
 '<div class="work-actions">'+b('print','ثبت پرینت','primary')+b('order','ثبت سفارش','quiet')+'</div></div>'+
 '<div class="work-counts"><div><strong>'+N(countModels)+'</strong><span>مدل در کارگاه</span></div><div><strong>'+N(openOrders)+'</strong><span>سفارش باز</span></div><div><strong>'+N(data.spools.length)+'</strong><span>قرقره</span></div></div></section>'+
 '<div class="grid metric-grid app-metrics">'+metric('spools','فیلامنت باقی‌مانده',N(s.grams)+' گرم',N(data.spools.length)+' قرقره در انبار')+metric('products','ارزش انبار آماده',M(s.inventory),'با هزینهٔ ساخت امروز')+metric('prints','نرخ سلامت تولید',s.rate===null?'—':N(s.rate)+'٪',N(s.good)+' سالم از '+N(s.good+s.bad)+' نوبت')+metric('orders','سود سفارش‌های تحویل‌شده',M(s.profit),'پس از هزینهٔ ساخت و سفارش')+'</div>'+
zone('هشدارها',s.low.length?grid(s.low.map(x=>card('<h3>'+E(x.name)+'</h3><p class="bad">'+N(W.remaining(data,x))+' گرم باقی مانده</p>')).join('')):box('هشدار کمبود فیلامنت ثبت نشده.'))+
zone('خلاصهٔ تولید',row(card('<strong>'+N(s.waste)+' گرم ضایعات</strong><p class="muted">هزینهٔ ثبت‌شده: '+M(s.wasteCost)+'</p>')+b('go:prints','تاریخچهٔ تولید')))+
zone('آخرین سفارش‌ها',orderTable([...data.orders].reverse().slice(0,5),false));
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
function spools(){const total=W.stats(data);return heading('انبار فیلامنت','قرقره‌ها، رنگ‌ها و میزان باقی‌مانده در یک نگاه.',b('spool','ثبت خرید قرقره','primary'))+
'<div class="inventory-meta"><span><strong>'+N(data.spools.length)+'</strong> قرقره</span><span><strong>'+N(total.grams)+'</strong> گرم باقی‌مانده</span>'+(total.low.length?'<span class="bad">'+N(total.low.length)+' قرقره رو به اتمام</span>':'')+'</div>'+
(data.spools.length?'<div class="grid spool-grid">'+data.spools.map(s=>{const n=W.remaining(data,s);return '<article class="card spool-card">'+spoolPicture(s.color,s.material)+'<div class="spool-copy">'+row('<h3><bdi>'+E(s.name)+'</bdi></h3>'+badge(low(s)?'رو به اتمام':'در انبار',low(s)))+'<label>موجودی: '+N(n)+' از '+N(s.weight)+' گرم<progress value="'+n+'" max="'+s.weight+'"></progress></label><p class="muted spool-threshold">آستانهٔ کمبود: '+N(s.min??data.min)+' گرم</p>'+row('<div class="spool-cost"><strong>'+M(s.price)+'</strong><small>'+N(W.gram(s))+' تومان / گرم</small></div>')+'<div class="tools spool-actions">'+b('spool-adjust:'+s.id,'ثبت مانده','primary')+b('spool:'+s.id,'ویرایش قرقره','quiet')+'</div>'+spoolAdjustmentLog(s)+'</div></article>'}).join('')+'</div>':box('هنوز قرقره‌ای اضافه نشده. از ثبت خرید شروع کن.'))}
function products(){return heading('محصولات آماده','دستور ساخت، قیمت پیشنهادی و موجودی آماده یا رزروشده.',b('product','محصول جدید','primary'))+renderModelSection()+zone('محصولات آماده',table(['محصول','آماده / رزرو','هزینهٔ ساخت','تک / عمده','عملیات'],data.products.map(p=>{const q=W.quote(data,p);return ['<strong>'+E(p.name)+'</strong><small>'+E(tier[p.level])+' · '+E(spoolName(p.spool))+'</small>',N(W.onhand(data,p))+' / '+N(W.reserved(data,p))+'<small>آزاد: '+N(Math.max(0,W.avail(data,p)))+'</small>',M(q.cost),'<span class="owner-price"><small>تکی</small><strong>'+M(q.retail)+'</strong><small>عمده: '+M(q.wholesale)+'</small></span>',b('product:'+p.id,'ویرایش')]}),'ابتدا یک قرقره و سپس اولین محصول را بساز.'))}
function prints(){const s=W.stats(data);const f=rv().filter(x=>filter==='all'||x.result===filter);return heading('ثبت تولید','پرینت سالم به انبار می‌رود؛ ضایعات تنها از فیلامنت کم می‌شود.',b('print','ثبت پرینت','primary'))+
'<p class="notice">'+N(s.good)+' پرینت سالم · '+N(s.bad)+' پرینت خراب · '+N(s.waste)+' گرم ضایعات · هزینهٔ ضایعات '+M(s.wasteCost)+'</p>'+
zone('تاریخچهٔ تولید','<div class="tools bar">'+[['all','همه'],['good','سالم'],['bad','خراب']].map(([v,l])=>b('filter:'+v,l,'','aria-pressed="'+(filter===v)+'"')).join('')+'</div>')+
zone('سوابق',table(['تاریخ','محصول / قرقره','نتیجه','مصرف / هزینه','فایل و یادداشت'],f.map(x=>[dt(x.date),E(productName(x.product))+'<small>'+E(spoolName(x.spool))+'</small>',badge(goodTitle(x),x.result==='bad')+(x.qty?'<small>'+N(x.qty)+' عدد</small>':''),N(x.grams)+' گرم<small>'+M(x.charge)+'</small>',x.file?'<bdi>'+E(x.file)+'</bdi><small class="desc">'+E(x.note)+'</small>':'<span class="desc">'+E(x.note||'—')+'</span>']),'در این فیلتر پرینتی ثبت نشده است.'))}
function orderTable(a,actions=true){return table(['مشتری / تاریخ','محصول / تعداد','وضعیت','مبلغ / سود',...(actions?['عملیات']:[])],a.map(x=>[E(x.customer)+'<small>'+dt(x.date)+'</small>',E(productName(x.product))+'<small>'+N(x.qty)+' عدد · '+(x.type==='retail'?'تکی':'عمده')+'</small>',badge(statuses[x.status]),M(x.unit*x.qty)+'<small>'+ (x.status==='done'?'سود: '+M(W.profit(x)):'سود پس از تحویل')+'</small>',...(actions?[x.status==='done'?'—':b('order:'+x.id,'ویرایش وضعیت')]:[])]),'سفارشی در این نما ثبت نشده.')}
function orders(){return heading('سفارش‌های مشتریان','از ثبت اولیه تا تحویل؛ قیمت فروش سفارش ثبت‌شده عوض نمی‌شود.',b('order','ثبت سفارش','primary'))+
'<div class="tools bar">'+[['all','همه'],['open','باز'],['done','تکمیل‌شده'],['cancel','لغوشده']].map(([v,l])=>b('filter:'+v,l,'','aria-pressed="'+(filter===v)+'"')).join('')+'</div>'+
zone('فهرست سفارش‌ها',orderTable([...data.orders].reverse().filter(x=>filter==='all'||(filter==='open'?!['done','cancel'].includes(x.status):x.status===filter))))}
function shops(){const p=shopSnapshot(activeShop), sh=data.shops[activeShop];return heading('ویترین‌های مشتری','پیش‌نمایش مدیر و کنترل قیمت و موجودی هر گروه.',b('shop','تنظیم ویترین')+b('share','ساخت لینک','primary'))+
'<div class="tools bar">'+W.shops.map((s,i)=>b('shop-tab:'+i,s,'','aria-pressed="'+(i===activeShop)+'"')).join('')+'</div>'+
zone('پیش‌نمایش '+p.title,'<p class="notice">قیمت: '+({retail:'تک',wholesale:'عمده',hidden:'مخفی'}[sh.price])+' · موجودی: '+(sh.stock?'نمایان':'مخفی')+' · لینک، عکس لحظه‌ای از همین اطلاعات است و قابل ارسال مجدد است.</p><div class="zone">'+publicItems(p)+'</div>')+
zone('نمای کلی مدیر',table(['ویترین','محصول','قیمت','موجودی'],W.shops.map((s,i)=>[E(s),N(W.snapshot(data,i).items.length),({retail:'تک',wholesale:'عمده',hidden:'مخفی'}[data.shops[i].price]),data.shops[i].stock?'نمایش':'مخفی']),'—'))}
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
  const target=$('#sync-panel'), badge=$('#sync-badge'), s=sync.state();if(badge){badge.textContent=syncLabel(s);badge.dataset.mode=s.mode;}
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
  empty:x=>['spools','models','products','prints','orders','service'].every(k=>!x[k]?.length)&&x.rate===5000&&x.min===150&&W.priceStep(x)===1000&&x.shops.every(s=>s.price==='retail'&&s.stock===true),
  blocked:()=>!!storageIssue||dlg.open||document.activeElement?.id==='model-search',
  backup:exportCopy,repaint:updateSyncPanel
});
function settings(){return heading('تنظیمات و بکاپ','همگام‌سازی خصوصی، تنظیمات هزینه و بکاپ دستی.')+
grid('<article id="sync-panel" class="card"></article>'+(window.LayePrintFiles?'<article id="print-files-panel" class="card"></article>':'')+card('<h3>هزینه‌ها و هشدار</h3><p>پیش‌فرض قیمت: عمده ۱٫۵ برابر و تک ۳ برابر هزینهٔ ساخت.</p><p>گرد کردن قیمت فروش: رو به بالا، به مضرب '+M(W.priceStep(data))+'</p><p>نرخ ساعت پرینت: '+M(data.rate)+'</p><p>آستانهٔ پیش‌فرض: '+N(data.min)+' گرم</p>'+b('prefs','ویرایش تنظیمات'))+
card('<h3>پشتیبان‌گیری</h3><p class="muted">برای انتقال بین دستگاه‌ها از بکاپ استفاده کن. فایل بکاپ شامل داده‌های خصوصی کارگاه است.</p><div class="tools">'+b('backup','دانلود بکاپ JSON','primary')+b('restore','بازیابی بکاپ')+'</div><input type="file" id="backup-in" accept=".json,application/json" hidden>'))}
function render(){if(isCustomer()){publicView();return}
const keepFiles=page==='settings'?$('#print-files-panel'):null;
data??=load();let v={home,spools,products,prints,orders,shops,service,settings};
app.innerHTML=appFrame((storageIssue?'<p class="notice bad">'+E(storageIssue)+'</p>':'')+v[page]());if(keepFiles?.isConnected===false)$('#print-files-panel')?.replaceWith(keepFiles);updateSyncPanel();}
const input=(name,label,val='',type='text',extra='',wide=false)=>'<label class="'+(wide?'wide':'')+'">'+E(label)+'<input name="'+E(name)+'" type="'+type+'" value="'+E(val)+'" '+extra+'></label>';
const req=(n,l,v)=>input(n,l,v,'text','required maxlength="120"');
const no=(n,l,v,min=0,step='any',required=true)=>input(n,l,v,'number','min="'+min+'" step="'+step+'" '+(required?'required':''));
const date=(n,l,v,required=true)=>input(n,l,v,'date',required?'required':'');
const area=(n,l,v)=>'<label class="wide">'+E(l)+'<textarea name="'+E(n)+'" maxlength="1000">'+E(v)+'</textarea></label>';
const opts=(name,label,a,chosen='',wide=false)=>'<label class="'+(wide?'wide':'')+'">'+E(label)+'<select name="'+E(name)+'">'+a.map(([k,l])=>'<option value="'+E(k)+'" '+(String(k)===String(chosen)?'selected':'')+'>'+E(l)+'</option>').join('')+'</select></label>';
const chk=(n,l,on)=>'<label class="chk"><input type="checkbox" name="'+E(n)+'" '+(on?'checked':'')+'>'+E(l)+'</label>';
const sOpts=()=>data.spools.map(s=>[s.id,s.name+' · '+s.material+' · '+N(W.remaining(data,s))+' گرم']);
const pOpts=()=>data.products.map(p=>[p.id,p.name]);
const remember=()=>'<p class="wide notice" id="live"></p>';
const value=n=>form.elements.namedItem(n)?.value??'';
function open(kind,id,fromModel){
 let p,html='',title='';
 const get=k=>W.find(data[k],id);
 if(kind==='spool-adjust'){
  p=get('spools');if(!p){tell('قرقره پیدا نشد.');return;}
  title='ثبت ماندهٔ قرقره';
  html='<p class="wide notice"><strong>'+E(p.name)+'</strong><br>وزن اولیه: '+N(p.weight)+' گرم · ماندهٔ ثبت‌شده: '+N(W.remaining(data,p))+' گرم</p>'+
  input('measured','ماندهٔ واقعی بدون وزن قرقره (گرم)',W.remaining(data,p),'number','min="0" max="'+E(p.weight)+'" step="0.001" inputmode="decimal" required',true)+
  input('adjustNote','یادداشت (اختیاری)','','text','maxlength="200" placeholder="مثلاً مصرف قبل از ثبت در لایه"',true)+
  '<p class="muted wide">این کار فقط موجودی فیلامنت را اصلاح می‌کند؛ پرینت، ضایعات و قیمت خرید ثبت‌شده عوض نمی‌شوند.</p>'+remember();
 }
 if(kind==='spool'){p=get('spools')||{material:'PLA',weight:1000};title=id?'ویرایش قرقره':'ثبت خرید قرقره';
 html=req('name','نام / برند',p.name)+req('color','رنگ',p.color)+input('material','جنس فیلامنت',p.material,'text','required maxlength="32" list="materials"')+'<datalist id="materials">'+['PLA','PLA+','PETG','ABS','TPU','ASA','PA','PC'].map(x=>'<option value="'+x+'"></option>').join('')+'</datalist>'+
 no('weight','وزن اولیه (گرم)',p.weight,.001)+no('price','قیمت کل خرید (تومان)',p.price,0,1)+no('min','آستانهٔ این قرقره (اختیاری)',p.min,0,'any',false)+'<div class="wide spool-editor-preview">'+spoolPicture(p.color,p.material,true)+'</div>'+remember();}
 if(kind==='product'){if(!data.spools.length){go('spools');tell('اول یک قرقره ثبت کن.');return}p=get('products')||{level:'simple',...W.defaultMarkup,opening:0,extra:0,channels:[],...(fromModel?{name:fromModel.name,spool:ModelShelf.spool(data,fromModel)?.id||'',grams:fromModel.grams,hours:fromModel.seconds?fromModel.seconds/3600:undefined}:{})};p={...p,...W.productMarkup(p)};title=id?'ویرایش محصول':'تعریف محصول';
 html=req('name','نام محصول',p.name)+opts('spool','قرقرهٔ مبنای قیمت',fromModel?[['','قرقرهٔ هم‌جنس را تعیین کن'],...sOpts()]:sOpts(),p.spool)+no('grams','وزن هر عدد با ساپورت (گرم)',p.grams,.001)+no('hours','ساعت پرینت هر عدد',p.hours)+no('extra','هزینهٔ جانبی هر عدد (تومان)',p.extra,0,1)+opts('level','پیچیدگی',Object.entries(tier),p.level)+no('wholesale','سود افزودهٔ عمده (%)',p.wholesale)+no('retail','سود افزودهٔ تک (%)',p.retail)+no('opening','موجودی اولیه (بدون ثبت پرینت)',p.opening,0,1)+area('description','توضیح قابل‌نمایش به مشتری (اختیاری)',p.description)+
 '<fieldset><legend>نمایش در ویترین‌ها</legend>'+W.shops.map((s,i)=>chk('c'+i,s,p.channels.includes(i))).join('')+'</fieldset>'+remember();}
 if(kind==='print'){if(!data.spools.length){go('spools');tell('اول یک قرقره ثبت کن.');return}p={result:data.products.length?'good':'bad'};title='ثبت پرینت';
 html=date('date','تاریخ',today())+opts('result','نتیجهٔ تولید',[['good','سالم'],['bad','خراب / ضایعات']],p.result)+opts('product','محصول',[['','بدون محصول (فقط ضایعات)'],...pOpts()],data.products[0]?.id||'')+opts('spool','قرقرهٔ مصرفی',sOpts(),data.products[0]?.spool)+no('qty','تعداد قطعهٔ سالم',1,0,1)+no('grams','کل وزن مصرفی با ساپورت (گرم)','',.001)+no('hours','کل ساعت پرینت',0)+no('extra','هزینهٔ جانبی این نوبت (تومان)',0,0,1)+input('file','نام فایل STL / 3MF (اختیاری)','','text','maxlength="180"',true)+area('note','تنظیمات اسلایسر / علت خرابی','')+remember();}
 if(kind==='order'){if(!data.products.length){go('products');tell('اول یک محصول تعریف کن.');return}p=get('orders')||{product:data.products[0].id,date:today(),type:'retail',qty:1,extra:0,status:'new'};title=id?'ویرایش سفارش':'ثبت سفارش';
 html=req('customer','نام مشتری',p.customer)+date('date','تاریخ سفارش',p.date)+opts('product','محصول',pOpts(),p.product)+opts('type','نوع فروش',[['retail','تکی'],['wholesale','عمده']],p.type)+no('qty','تعداد',p.qty,1,1)+no('unit','قیمت فروش هر عدد (تومان)',p.unit??W.quote(data,W.find(data.products,p.product))[p.type],0,1)+no('extra','هزینهٔ مستقیم سفارش (تومان)',p.extra,0,1)+opts('status','وضعیت',Object.entries(statuses),p.status)+area('note','یادداشت سفارش (اختیاری)',p.note)+remember();}
 if(kind==='service'){p=get('service')||{date:today(),cost:0,kind:'سرویس دوره‌ای'};title=id?'ویرایش سرویس':'ثبت سرویس پرینتر';
 html=req('printer','نام پرینتر',p.printer)+date('date','تاریخ انجام',p.date)+opts('kind','نوع خدمت',[['سرویس دوره‌ای','سرویس دوره‌ای'],['تعمیر','تعمیر'],['تعویض قطعه','تعویض قطعه'],['کالیبراسیون','کالیبراسیون']],p.kind)+no('cost','هزینه (تومان)',p.cost,0,1)+date('next','موعد بعدی (اختیاری)',p.next,false)+area('note','کار انجام‌شده / قطعات',''+(p.note??''));}
 if(kind==='shop'){p=data.shops[activeShop];title='تنظیمات '+W.shops[activeShop];
 html=opts('price','نمایش قیمت',[['retail','تک'],['wholesale','عمده'],['hidden','مخفی']],p.price)+'<fieldset><legend>موجودی</legend>'+chk('stock','نمایش موجود / ناموجود',p.stock)+'</fieldset>';}
 if(kind==='prefs'){title='پیش‌فرض‌های کارگاه';html=no('rate','نرخ ساعتی برق و استهلاک (تومان)',data.rate,0,1)+no('min','آستانهٔ کمبود (گرم)',data.min)+opts('priceRound','گرد کردن قیمت فروش به بالا',W.priceSteps.map(step=>[step,'مضرب '+M(step)]),W.priceStep(data),true);}
 if(kind==='share'){
  title='لینک '+W.shops[activeShop];const u=new URL(location.href);u.search='';
  const allowed=u.protocol==='https:'&&!['localhost','127.0.0.1','0.0.0.0','[::1]'].includes(u.hostname);
  if(!allowed)html='<p class="wide notice">برای ساخت لینک مشتری، لایه را با آدرس اصلی باز کن.</p>';
  else if(sync.ownerId()&&window.LayeStorefront){
   const snapshot=shopSnapshot(activeShop);
   html='<p class="wide notice">این لینک بدون ورود باز می‌شود. فقط '+N(snapshot.items.length)+' محصول این گروه و قیمت و موجودی مجازشان همراه تصاویرشان دیده می‌شود. فایل چاپ و اطلاعات کارگاه در لینک نیست. لینک تصویری تا ۹۰ روز اعتبار دارد.</p><div id="storefront-link-box" class="wide"></div>';
  } else {
   u.hash='v='+W.encode(W.snapshot(data,activeShop));
   html='<p class="wide notice">این لینک متنی است. برای لینک تصویری ابتدا وارد حساب کارگاه شو.</p><label class="wide">آدرس ویترین<input id="share-link" class="snapshot-link" readonly value="'+E(u.href)+'"></label>';
  }
 }
 editor={kind,id,fromModel};$('#dialog-title').textContent=title;fields.innerHTML=html;$('#err').textContent='';
 const submit=$('#form button[type=submit]');submit.hidden=kind==='share'&&!$('#share-link')&&!$('#storefront-link-box');submit.disabled=false;submit.textContent=kind==='share'?($('#share-link')?'کپی لینک':'ساخت لینک تصویری'):'ذخیره';
 dlg.showModal();
 live();
}
function go(v){page=v;filter='all';render();window.scrollTo({top:0});Array.from(document.querySelectorAll('nav [aria-current=page]')).find(el=>el.getClientRects().length)?.focus({preventScroll:true});}
function live(changed){const el=$('#live'),k=editor?.kind;if(!el)return;
const sp=W.find(data.spools,value('spool')), pr=W.find(data.products,value('product'));
const n=W.num;
if(k==='spool-adjust'){
 const s=W.find(data.spools,editor.id),raw=value('measured');if(!s||raw===''){el.textContent='ماندهٔ واقعی را وارد کن.';return;}
 const diff=Math.round((Number(raw)-W.remaining(data,s))*1000)/1000;
 el.textContent=diff?(diff<0?'کاهش موجودی: ':'افزایش موجودی: ')+N(Math.abs(diff))+' گرم':'مانده تغییری نمی‌کند.';
}
if(k==='spool'){el.textContent='قیمت هر گرم: '+N(n(value('price'))/Math.max(.001,n(value('weight'))))+' تومان';
 if(changed==='color'||changed==='material'){const view=$('#spool-preview');if(view)view.outerHTML=spoolPicture(value('color'),value('material'),true);}}

if(k==='product'){
 let q=W.quote(data,{spool:value('spool'),grams:n(value('grams')),hours:n(value('hours')),extra:n(value('extra')),retail:n(value('retail')),wholesale:n(value('wholesale'))});
 el.textContent='هزینه: '+M(q.cost)+' · عمده: '+M(q.wholesale)+' · تک: '+M(q.retail);}
if(k==='print'){if(changed==='product'&&pr){form.elements.spool.value=pr.spool;applyRecipe(pr)}
 if(changed==='qty'&&pr&&value('result')==='good')applyRecipe(pr);
 if(changed==='result'&&value('result')==='good'){form.elements.qty.value=Math.max(1,n(value('qty')));if(pr)applyRecipe(pr);}
 if(!changed&&pr&&!value('grams')&&value('result')==='good')applyRecipe(pr);
 form.elements.qty.disabled=value('result')==='bad';
 const s=W.find(data.spools,value('spool'));el.textContent='ماندهٔ قرقره: '+N(s?W.remaining(data,s):0)+' گرم · هزینهٔ این نوبت: '+M(W.cost(n(value('grams')),n(value('hours')),n(value('extra')),W.gram(s),data.rate));}
if(k==='order'&&pr){if(changed==='type'||changed==='product')form.elements.unit.value=W.quote(data,pr)[value('type')];el.textContent='موجودی آزاد: '+N(Math.max(0,W.avail(data,pr)))+' · سود تخمینی: '+M(n(value('qty'))*(n(value('unit'))-W.quote(data,pr).cost)-n(value('extra')));}
}
function applyRecipe(p){if(value('result')!=='good')return;const n=Math.max(1,W.num(value('qty')));for(const k of ['grams','hours','extra'])form.elements[k].value=Math.round(p[k]*n*1000)/1000;}
form.addEventListener('input',e=>{if(e.target.tagName!=='SELECT')live(e.target.name)});
form.addEventListener('change',e=>{if(e.target.tagName==='SELECT')live(e.target.name)});
function trim(s){return String(s??'').trim()}
form.addEventListener('submit',async e=>{
e.preventDefault();const {kind,id,fromModel}=editor;
if(kind==='share'){
 const el=$('#share-link'), host=$('#storefront-link-box'), submit=form.querySelector('button[type=submit]');
 if(!el&&host){
  const current=editor;submit.disabled=true;
  try{
   const token=await window.LayeStorefront.create(shopSnapshot(activeShop),sync.privateFetch);
   if(editor!==current||!dlg.open)return;
   const u=new URL(location.href);u.hash='s='+token;u.search='';
   host.innerHTML='<label>آدرس ویترین<input id="share-link" class="snapshot-link" readonly value="'+E(u.href)+'"></label>';
   submit.textContent='کپی لینک';$('#share-link').focus();
  }catch{if(editor===current&&dlg.open)$('#err').textContent='لینک ساخته نشد. اتصال و ورود را بررسی کن و دوباره بزن.';}
  finally{if(editor===current)submit.disabled=false;}
  return;
 }
 if(!el)return;try{await navigator.clipboard.writeText(el.value);dlg.close();tell('لینک ویترین کپی شد.')}catch{el.select();$('#err').textContent='کپی خودکار در دسترس نیست؛ لینک انتخاب‌شده را کپی کن.'}return;
}
const f=new FormData(form), s=k=>trim(f.get(k)), n=k=>W.num(f.get(k)), next=structuredClone(data), i=id||W.uid();
const up=(k,x)=>{let pos=next[k].findIndex(a=>a.id===i);if(pos<0)next[k].push(x);else next[k][pos]=x};
try{
 if(kind==='spool'){if(!s('name')||!s('color')||!s('material'))throw Error('نام، رنگ و جنس قرقره را وارد کن.');
 const previous=W.find(next.spools,i);
 const x={id:i,name:s('name'),color:s('color'),material:s('material'),weight:n('weight'),price:n('price'),min:s('min')?n('min'):null,...(previous?.adjustments?{adjustments:previous.adjustments}:{})};
 if(W.remaining(next,x)<0||W.remaining(next,x)>Math.round(x.weight*1000)/1000)throw Error('وزن اولیه با مصرف و ماندهٔ ثبت‌شده سازگار نیست.');up('spools',x);}
 if(kind==='spool-adjust'){if(!s('measured'))throw Error('ماندهٔ واقعی را وارد کن.');const adjusted=W.adjustSpool(next,id,Number(s('measured')),today(),s('adjustNote'));if(!adjusted){dlg.close();return;}}
 if(kind==='product'){if(!s('name'))throw Error('نام محصول را وارد کن.');if(!W.find(next.spools,s('spool')))throw Error('قرقرهٔ مبنای قیمت را انتخاب کن.');const origin=fromModel?.sourceKey||W.find(next.products,i)?.modelSource;const p={id:i,pricePolicy:'custom',...(origin?{modelSource:origin}:{}),name:s('name'),description:s('description'),spool:s('spool'),level:s('level'),grams:n('grams'),hours:n('hours'),extra:n('extra'),retail:n('retail'),wholesale:n('wholesale'),opening:n('opening'),channels:W.shops.map((_,i)=>i).filter(i=>f.has('c'+i))};if(W.onhand(next,p)<0)throw Error('این اصلاح موجودی آماده را منفی می‌کند.');up('products',p);}
 if(kind==='print')W.print(next,{id:i,date:s('date'),result:s('result'),product:s('product'),spool:s('spool'),qty:n('qty'),grams:n('grams'),hours:n('hours'),extra:n('extra'),file:s('file'),note:s('note')});
 if(kind==='order'){if(!s('customer'))throw Error('نام مشتری را وارد کن.');W.order(next,{id:i,customer:s('customer'),date:s('date'),product:s('product'),type:s('type'),status:s('status'),qty:n('qty'),unit:n('unit'),extra:n('extra'),note:s('note')});}
 if(kind==='service'){if(!s('printer'))throw Error('نام پرینتر را وارد کن.');up('service',{id:i,printer:s('printer'),date:s('date'),kind:s('kind'),cost:n('cost'),next:s('next'),note:s('note')});}
 if(kind==='shop')next.shops[activeShop]={price:s('price'),stock:f.has('stock')};
 if(kind==='prefs'){next.rate=n('rate');next.min=n('min');const step=n('priceRound');if(!W.priceSteps.includes(step))throw Error('مضرب گرد کردن معتبر نیست.');next.priceRound=step;}
 persist(next);dlg.close();render();if(kind==='spool-adjust')tell('ماندهٔ قرقره ثبت شد.');
 if(kind==='print'){const sp=W.find(data.spools,s('spool'));tell(low(sp)?'پرینت ثبت شد؛ قرقره به آستانهٔ کمبود رسیده.':'پرینت ثبت شد.')}else tell('ذخیره شد.');
}catch(err){$('#err').textContent=err.message;}
});
$('#close').onclick=$('#cancel').onclick=()=>dlg.close();
function renderMenu(which){
 const panel=$('#app-menu');if(!panel)return;
 const body=panel.querySelector('[data-menu-body]');
 panel.querySelector('h2').textContent=which==='install'?'نصب لایه':'بخش‌های کارگاه';
 if(which==='install'){
  body.innerHTML='<p class="muted">'+E(window.LayeInstall?.standalone()?'لایه همین حالا در حالت برنامه باز است.':'لایه را از صفحهٔ اصلی مثل یک اپ باز کن. اطلاعات خصوصی با همان حساب همگام می‌ماند.')+'</p>'+
   '<div class="install-guide"><p><strong>آیفون و آیپد:</strong> در Safari گزینهٔ اشتراک‌گذاری و سپس <bdi>Add to Home Screen</bdi> را بزن.</p><p><strong>اندروید و دسکتاپ:</strong> در منوی مرورگر «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را بزن.</p></div>';
 }else{
  body.innerHTML='<div class="app-menu-grid">'+['prints','shops','service','settings'].map(k=>navItem(k)).join('')+'</div><button type="button" class="app-menu-install" data-action="app-install">'+icon('install')+'نصب لایه روی دستگاه</button>';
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
 if(action==='app-menu-close'){e.currentTarget.close();return;}
 if(action.startsWith('go:')){e.currentTarget.close();go(action.slice(3));}
});
app.addEventListener('click',e=>{
 const bt=e.target.closest('[data-action]');if(!bt)return;
 const [k,v]=bt.dataset.action.split(':');
 if(k==='app-more'){renderMenu('more');return}
 if(k==='app-install'){installLaye();return}
 if(k==='sync-now'){sync.tick();return}
 if(k==='sync-out'){sync.signOut();return}
 if(k==='sync-push'||k==='sync-pull'){sync.choose(k==='sync-push'?'push':'pull');return}
 if(k==='go'){go(v);return}
 if(k==='filter'){filter=v;render();app.querySelector('[aria-pressed=true]')?.focus();return}
 if(k==='shop-tab'){activeShop=Number(v);render();app.querySelector('[aria-pressed=true]')?.focus();return}
 if(k==='backup'){if(storageIssue){tell(storageIssue);return}const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='laye-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);tell('بکاپ آماده شد.');return}
 if(k==='restore'){$('#backup-in').click();return}
 if(k==='models-import'){$('#models-in').click();return}
 if(k==='model-group'){modelGroup=v;render();return}
 if(k==='model-new'){const m=(data.models||[]).find(x=>x.sourceKey===v);if(m)open('product',null,m);return}
 open(k,v);
});
app.addEventListener('submit',e=>{if(!e.target.matches('[data-sync-login]'))return;e.preventDefault();const f=e.target;const pass=f.elements.secret.value;f.elements.secret.value='';sync.signIn(f.elements.email.value,pass,!!f.elements.keep?.checked);});
app.addEventListener('input',e=>{if(e.target.id==='model-search'){modelQuery=e.target.value;$('#model-results').innerHTML=modelCards();}});
app.addEventListener('change',async e=>{if(e.target.id==='models-in'){
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{await importModelFile(f);}catch(err){tell('ورود مدل انجام نشد: '+err.message)}return;
}if(e.target.id!=='backup-in')return;const f=e.target.files[0];e.target.value='';if(!f)return;
 try{if(f.size>8000000)throw Error('فایل بکاپ بیش از حد بزرگ است.');const d=W.restore(await f.text());if(!confirm('بکاپ شامل '+N(d.spools.length)+' قرقره، '+N(d.products.length)+' محصول و '+N(d.orders.length)+' سفارش است. داده‌های فعلی جایگزین شوند؟'))return;persist(d,true);render();tell('بکاپ بازیابی شد.');}
 catch(err){tell('بازیابی انجام نشد: '+err.message)}
});
window.addEventListener('hashchange',render);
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
