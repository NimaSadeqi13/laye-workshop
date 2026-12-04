'use strict';
const W=Workshop, $=s=>document.querySelector(s), app=$('#app'), dlg=$('#editor'), form=$('#form'), fields=$('#fields');
const key='laye.workshop.v1', persian=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=x=>persian.format(x), M=x=>N(Math.round(x))+' تومان', D=x=>{try{return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium'}).format(new Date(x+'T12:00:00'))}catch{return E(x)||'—'}};
const today=()=>{let d=new Date();return [d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-')};
const nav=[['home','◈','داشبورد'],['spools','◉','فیلامنت'],['products','▣','محصولات'],['prints','▤','تولید'],['orders','☷','سفارش‌ها'],['shops','▥','ویترین‌ها'],['service','⚙','سرویس پرینتر'],['settings','⬇','تنظیمات و بکاپ']];
const statuses={new:'ثبت اولیه',confirmed:'تأیید / رزرو',printing:'در حال تولید',ready:'آماده تحویل',done:'تکمیل‌شده',cancel:'لغوشده'};
const tier={simple:'ساده',medium:'متوسط',fine:'پیچیده / ظریف'};
let data,storageIssue='',page='home',filter='all',activeShop=0,editor,toastTime;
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
const table=(headers,rows,empty)=>rows.length?'<div class="tbl" tabindex="0" aria-label="جدول قابل پیمایش"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+E(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':box(empty);
const brand=()=>'<div class="brand"><span class="mark" aria-hidden="true">≋</span><div><strong>لایه</strong><p>کارگاه پرینت سه‌بعدی</p></div></div>';
const dt=x=>'<bdi>'+D(x)+'</bdi>', badge=(s,w=false)=>'<span class="badge '+(w?'warn':'')+'">'+E(s)+'</span>';
const rv=()=>[...data.prints].reverse();
const goodTitle=x=>x.result==='good'?'سالم':'خراب / ضایعات';
const productName=id=>W.find(data.products,id)?.name||'—';
const spoolName=id=>W.find(data.spools,id)?.name||'—';
const low=s=>W.remaining(data,s)<=(s.min??data.min);
function publicItems(p){return p.items.length?grid(p.items.map(x=>card('<h3>'+E(x.name)+'</h3>'+(x.description?'<p class="muted desc">'+E(x.description)+'</p>':'')+('price'in x?'<p class="accent"><strong>'+M(x.price)+'</strong></p>':'')+('available'in x?'<p class="'+(x.available?'good':'muted')+'">'+(x.available?'موجود':'ناموجود')+'</p>':''))).join('')):box('فعلاً محصولی در این ویترین نیست.')}
function publicView(){try{let p=W.decode(location.hash.slice(3));app.innerHTML='<main class="public">'+brand()+'<header class="heading"><div><p class="eyebrow">ویترین مشتری</p><h1>'+E(p.title)+'</h1></div></header>'+publicItems(p)+'<p class="muted zone">این نسخهٔ ویترین مربوط به زمان ساخت لینک است.</p></main>'}catch{app.innerHTML='<main class="public">'+brand()+box('لینک ویترین ناقص یا نامعتبر است.')+'</main>'}}
function home(){
const s=W.stats(data);
const metric=(a,v,f)=>card('<div class="metric"><span class="muted">'+a+'</span><strong>'+v+'</strong><small>'+f+'</small></div>');
return heading('داشبورد کارگاه','موجودی، سرعت تولید و فروش را یک‌جا دنبال کن.',b('print','ثبت پرینت','primary')+b('order','ثبت سفارش'))+
'<section class="hero"><div><p class="eyebrow">نمای کلی امروز</p><h2>'+ (s.low.length?N(s.low.length)+' قرقره نزدیک به اتمام است':'کارگاه آمادهٔ ثبت تولید است')+'</h2><p class="muted">'+N(data.orders.filter(o=>!['done','cancel'].includes(o.status)).length)+' سفارش باز • '+N(data.products.length)+' محصول تعریف‌شده</p></div>'+b('go:spools','نمایش فیلامنت')+'</section>'+
'<div class="grid metric-grid">'+metric('فیلامنت باقی‌مانده',N(s.grams)+' گرم',N(data.spools.length)+' قرقره')+metric('ارزش انبار آماده',M(s.inventory),'با هزینه جایگزینی امروز')+metric('نرخ سلامت تولید',s.rate===null?'—':N(s.rate)+'٪',N(s.good)+' سالم از '+N(s.good+s.bad)+' نوبت')+metric('سود سفارش‌های تکمیل‌شده',M(s.profit),'پس از هزینه ساخت و هزینهٔ سفارش')+'</div>'+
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
function spools(){const total=W.stats(data);return heading('انبار فیلامنت','قرقره‌ها، رنگ‌ها و میزان باقی‌مانده در یک نگاه.',b('spool','ثبت خرید قرقره','primary'))+
'<div class="inventory-meta"><span><strong>'+N(data.spools.length)+'</strong> قرقره</span><span><strong>'+N(total.grams)+'</strong> گرم باقی‌مانده</span>'+(total.low.length?'<span class="bad">'+N(total.low.length)+' قرقره رو به اتمام</span>':'')+'</div>'+
(data.spools.length?'<div class="grid spool-grid">'+data.spools.map(s=>{const n=W.remaining(data,s);return '<article class="card spool-card">'+spoolPicture(s.color,s.material)+'<div class="spool-copy">'+row('<h3><bdi>'+E(s.name)+'</bdi></h3>'+badge(low(s)?'رو به اتمام':'در انبار',low(s)))+'<label>موجودی: '+N(n)+' از '+N(s.weight)+' گرم<progress value="'+n+'" max="'+s.weight+'"></progress></label><p class="muted spool-threshold">آستانهٔ کمبود: '+N(s.min??data.min)+' گرم</p>'+row('<div class="spool-cost"><strong>'+M(s.price)+'</strong><small>'+N(W.gram(s))+' تومان / گرم</small></div>'+b('spool:'+s.id,'ویرایش','quiet'))+'</div></article>'}).join('')+'</div>':box('هنوز قرقره‌ای اضافه نشده. از ثبت خرید شروع کن.'))}
function products(){return heading('محصولات آماده','دستور ساخت، قیمت پیشنهادی و موجودی آماده یا رزروشده.',b('product','محصول جدید','primary'))+renderModelSection()+zone('محصولات آماده',table(['محصول','آماده / رزرو','هزینهٔ ساخت','تک / عمده','عملیات'],data.products.map(p=>{const q=W.quote(data,p);return ['<strong>'+E(p.name)+'</strong><small>'+E(tier[p.level])+' · '+E(spoolName(p.spool))+'</small>',N(W.onhand(data,p))+' / '+N(W.reserved(data,p))+'<small>آزاد: '+N(Math.max(0,W.avail(data,p)))+'</small>',M(q.cost),M(q.retail)+'<small>'+M(q.wholesale)+'</small>',b('product:'+p.id,'ویرایش')]}),'ابتدا یک قرقره و سپس اولین محصول را بساز.'))}
function prints(){const s=W.stats(data);const f=rv().filter(x=>filter==='all'||x.result===filter);return heading('ثبت تولید','پرینت سالم به انبار می‌رود؛ ضایعات تنها از فیلامنت کم می‌شود.',b('print','ثبت پرینت','primary'))+
'<p class="notice">'+N(s.good)+' پرینت سالم · '+N(s.bad)+' پرینت خراب · '+N(s.waste)+' گرم ضایعات · هزینهٔ ضایعات '+M(s.wasteCost)+'</p>'+
zone('تاریخچهٔ تولید','<div class="tools bar">'+[['all','همه'],['good','سالم'],['bad','خراب']].map(([v,l])=>b('filter:'+v,l,'','aria-pressed="'+(filter===v)+'"')).join('')+'</div>')+
zone('سوابق',table(['تاریخ','محصول / قرقره','نتیجه','مصرف / هزینه','فایل و یادداشت'],f.map(x=>[dt(x.date),E(productName(x.product))+'<small>'+E(spoolName(x.spool))+'</small>',badge(goodTitle(x),x.result==='bad')+(x.qty?'<small>'+N(x.qty)+' عدد</small>':''),N(x.grams)+' گرم<small>'+M(x.charge)+'</small>',x.file?'<bdi>'+E(x.file)+'</bdi><small class="desc">'+E(x.note)+'</small>':'<span class="desc">'+E(x.note||'—')+'</span>']),'در این فیلتر پرینتی ثبت نشده است.'))}
function orderTable(a,actions=true){return table(['مشتری / تاریخ','محصول / تعداد','وضعیت','مبلغ / سود',...(actions?['عملیات']:[])],a.map(x=>[E(x.customer)+'<small>'+dt(x.date)+'</small>',E(productName(x.product))+'<small>'+N(x.qty)+' عدد · '+(x.type==='retail'?'تکی':'عمده')+'</small>',badge(statuses[x.status]),M(x.unit*x.qty)+'<small>'+ (x.status==='done'?'سود: '+M(W.profit(x)):'سود پس از تحویل')+'</small>',...(actions?[x.status==='done'?'—':b('order:'+x.id,'ویرایش وضعیت')]:[])]),'سفارشی در این نما ثبت نشده.')}
function orders(){return heading('سفارش‌های مشتریان','از ثبت اولیه تا تحویل؛ قیمت فروش سفارش ثبت‌شده عوض نمی‌شود.',b('order','ثبت سفارش','primary'))+
'<div class="tools bar">'+[['all','همه'],['open','باز'],['done','تکمیل‌شده'],['cancel','لغوشده']].map(([v,l])=>b('filter:'+v,l,'','aria-pressed="'+(filter===v)+'"')).join('')+'</div>'+
zone('فهرست سفارش‌ها',orderTable([...data.orders].reverse().filter(x=>filter==='all'||(filter==='open'?!['done','cancel'].includes(x.status):x.status===filter))))}
function shops(){const p=W.snapshot(data,activeShop), sh=data.shops[activeShop];return heading('ویترین‌های مشتری','پیش‌نمایش مدیر و کنترل قیمت و موجودی هر گروه.',b('shop','تنظیم ویترین')+b('share','ساخت لینک','primary'))+
'<div class="tools bar">'+W.shops.map((s,i)=>b('shop-tab:'+i,s,'','aria-pressed="'+(i===activeShop)+'"')).join('')+'</div>'+
zone('پیش‌نمایش '+p.title,'<p class="notice">قیمت: '+({retail:'تک',wholesale:'عمده',hidden:'مخفی'}[sh.price])+' · موجودی: '+(sh.stock?'نمایان':'مخفی')+' · لینک، عکس لحظه‌ای از همین اطلاعات است و قابل ارسال مجدد است.</p><div class="zone">'+publicItems(p)+'</div>')+
zone('نمای کلی مدیر',table(['ویترین','محصول','قیمت','موجودی'],W.shops.map((s,i)=>[E(s),N(W.snapshot(data,i).items.length),({retail:'تک',wholesale:'عمده',hidden:'مخفی'}[data.shops[i].price]),data.shops[i].stock?'نمایش':'مخفی']),'—'))}
function service(){return heading('سرویس پرینترها','سابقهٔ نگهداری، تعمیر و موعد سرویس بعدی.',b('service','ثبت سرویس','primary'))+
table(['پرینتر','تاریخ / نوع','هزینه','یادداشت','سرویس بعدی','عملیات'],[...data.service].reverse().map(x=>[E(x.printer),dt(x.date)+'<small>'+E(x.kind)+'</small>',M(x.cost),'<span class="desc">'+E(x.note||'—')+'</span>',x.next?(x.next<=today()?'<span class="bad">'+dt(x.next)+'</span>':dt(x.next)):'—',b('service:'+x.id,'ویرایش')]),'هنوز سابقهٔ سرویسی ثبت نشده.')}
function exportCopy(payload,label){
  const u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download='laye-'+label+'-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function updateSyncPanel(){
  const target=$('#sync-panel');if(!target)return;
  const s=sync.state();
  const msg=s.busy?'در حال بررسی…':s.message;
  const old=target.querySelector('[data-sync-login]');
  if(sync.enabled&&!s.signedIn&&old){
    old.querySelector('button').disabled=s.busy;
    target.querySelector('[data-sync-status]').textContent=msg;return;
  }
  let content='';
  if(!sync.enabled)content='<p class="muted">همگام‌سازی ابری هنوز به پایگاه داده وصل نیست. بکاپ محلی همچنان در دسترس است.</p>';
  else if(!s.signedIn)content='<p class="muted">با حساب خصوصی کارگاه در هر دو دستگاه وارد شو.</p><form data-sync-login class="fields"><label>ایمیل<input type="email" name="email" autocomplete="username" required></label><label>رمز عبور<input type="password" name="secret" autocomplete="current-password" required></label><button class="primary" type="submit" '+(s.busy?'disabled':'')+'>ورود به حساب کارگاه</button></form>';
  else{
    const manual=['first','missing','conflict'].includes(s.mode);
    content='<p class="muted">حساب خصوصی کارگاه متصل است. اطلاعات مشتری‌ها در گیت‌هاب منتشر نمی‌شود.</p><div class="tools">'+b('sync-now','بررسی نسخه‌ها','primary',s.busy?'disabled':'')+b('sync-out','خروج از حساب','quiet',s.busy?'disabled':'')+'</div>';
    if(manual)content+='<div class="tools">'+b('sync-push','ارسال نسخهٔ این دستگاه','primary',s.busy?'disabled':'')+(s.mode==='conflict'?b('sync-pull','دریافت نسخهٔ ابری','',s.busy?'disabled':''):'')+'</div>';
  }
  target.innerHTML='<h3>همگام‌سازی خصوصی</h3>'+content+'<p class="muted" role="status" data-sync-status>'+E(msg)+'</p>';
}
const sync=createLayeSync({
  raw:()=>localStorage.getItem(key) || JSON.stringify(W.fresh()),
  validate:payload=>{const x=W.restore(JSON.stringify(payload));if(x.models)x.models=x.models.map(ModelShelf.check);return x;},
  apply:payload=>{persist(payload);render();},
  empty:x=>['spools','models','products','prints','orders','service'].every(k=>!x[k]?.length)&&x.rate===5000&&x.min===150&&x.shops.every(s=>s.price==='retail'&&s.stock===true),
  blocked:()=>!!storageIssue||dlg.open||document.activeElement?.id==='model-search',
  backup:exportCopy,repaint:updateSyncPanel
});
function settings(){return heading('تنظیمات و بکاپ','همگام‌سازی خصوصی، تنظیمات هزینه و بکاپ دستی.')+
grid('<article id="sync-panel" class="card"></article>'+card('<h3>هزینه‌ها و هشدار</h3><p>نرخ ساعت پرینت: '+M(data.rate)+'</p><p>آستانهٔ پیش‌فرض: '+N(data.min)+' گرم</p>'+b('prefs','ویرایش تنظیمات'))+
card('<h3>پشتیبان‌گیری</h3><p class="muted">برای انتقال بین دستگاه‌ها از بکاپ استفاده کن. فایل بکاپ شامل داده‌های خصوصی کارگاه است.</p><div class="tools">'+b('backup','دانلود بکاپ JSON','primary')+b('restore','بازیابی بکاپ')+'</div><input type="file" id="backup-in" accept=".json,application/json" hidden>'))}
function render(){if(location.hash.startsWith('#v=')){publicView();return}
data??=load();let v={home,spools,products,prints,orders,shops,service,settings};
app.innerHTML='<div class="shell"><aside class="rail">'+brand()+'<nav aria-label="بخش‌ها">'+nav.map(([k,i,t])=>'<button type="button" data-action="go:'+k+'" aria-current="'+(k===page)+'"><span aria-hidden="true" class="icon">'+i+'</span><span class="nav-label">'+t+'</span></button>').join('')+'</nav><p class="local">◉ نسخهٔ محلی این دستگاه</p></aside><main id="main">'+(storageIssue?'<p class="notice bad">'+E(storageIssue)+'</p>':'')+v[page]()+'</main></div>';updateSyncPanel();}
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
 if(kind==='spool'){p=get('spools')||{material:'PLA',weight:1000};title=id?'ویرایش قرقره':'ثبت خرید قرقره';
 html=req('name','نام / برند',p.name)+req('color','رنگ',p.color)+input('material','جنس فیلامنت',p.material,'text','required maxlength="32" list="materials"')+'<datalist id="materials">'+['PLA','PLA+','PETG','ABS','TPU','ASA','PA','PC'].map(x=>'<option value="'+x+'"></option>').join('')+'</datalist>'+
 no('weight','وزن اولیه (گرم)',p.weight,.001)+no('price','قیمت کل خرید (تومان)',p.price,0,1)+no('min','آستانهٔ این قرقره (اختیاری)',p.min,0,'any',false)+'<div class="wide spool-editor-preview">'+spoolPicture(p.color,p.material,true)+'</div>'+remember();}
 if(kind==='product'){if(!data.spools.length){go('spools');tell('اول یک قرقره ثبت کن.');return}p=get('products')||{level:'simple',wholesale:30,retail:50,opening:0,extra:0,channels:[],...(fromModel?{name:fromModel.name,spool:ModelShelf.spool(data,fromModel)?.id||'',grams:fromModel.grams,hours:fromModel.seconds?fromModel.seconds/3600:undefined}:{})};title=id?'ویرایش محصول':'تعریف محصول';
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
 if(kind==='prefs'){title='پیش‌فرض‌های کارگاه';html=no('rate','نرخ ساعتی برق و استهلاک (تومان)',data.rate,0,1)+no('min','آستانهٔ کمبود (گرم)',data.min);}
 if(kind==='share'){title='لینک '+W.shops[activeShop];const u=new URL(location.href);u.hash='v='+W.encode(W.snapshot(data,activeShop));u.search='';const allowed=/^https?:$/.test(u.protocol)&&!['localhost','127.0.0.1','0.0.0.0','[::1]'].includes(u.hostname);html='<p class="wide notice">'+(allowed?'بدون ورود باز می‌شود؛ هر کس لینک را داشته باشد همین اطلاعات را می‌بیند. با تغییر قیمت یا موجودی لینک جدید بساز.':'برای لینک قابل ارسال، برنامه را از آدرس GitHub Pages باز کن. لینک محلی روی دستگاه مشتری باز نمی‌شود.')+'</p>'+(allowed?'<label class="wide">آدرس ویترین<input id="share-link" class="snapshot-link" readonly value="'+E(u.href)+'"></label>'+(u.href.length>7000?'<p class="wide bad">لینک بلند است؛ برای پیام‌رسان بهتر است تعداد محصولات این ویترین را کمتر کنی.</p>':''):'');}
 editor={kind,id,fromModel};$('#dialog-title').textContent=title;fields.innerHTML=html;$('#err').textContent='';
 const submit=$('#form button[type=submit]');submit.hidden=kind==='share'&&!$('#share-link');submit.textContent=kind==='share'?'کپی لینک':'ذخیره';
 dlg.showModal();
 live();
}
function go(v){page=v;filter='all';render();window.scrollTo({top:0});document.querySelector('nav [aria-current=true]')?.focus({preventScroll:true});}
function live(changed){const el=$('#live'),k=editor?.kind;if(!el)return;
const sp=W.find(data.spools,value('spool')), pr=W.find(data.products,value('product'));
const n=W.num;
if(k==='spool'){el.textContent='قیمت هر گرم: '+N(n(value('price'))/Math.max(.001,n(value('weight'))))+' تومان';
 if(changed==='color'||changed==='material'){const view=$('#spool-preview');if(view)view.outerHTML=spoolPicture(value('color'),value('material'),true);}}

if(k==='product'){if(changed==='level'){const [w,r]=W.levels[value('level')];form.elements.wholesale.value=w;form.elements.retail.value=r}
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
if(kind==='share'){const el=$('#share-link');if(!el)return;try{await navigator.clipboard.writeText(el.value);dlg.close();tell('لینک ویترین کپی شد.')}catch{el.select();$('#err').textContent='کپی خودکار در دسترس نیست؛ لینک انتخاب‌شده را کپی کن.'}return}
const f=new FormData(form), s=k=>trim(f.get(k)), n=k=>W.num(f.get(k)), next=structuredClone(data), i=id||W.uid();
const up=(k,x)=>{let pos=next[k].findIndex(a=>a.id===i);if(pos<0)next[k].push(x);else next[k][pos]=x};
try{
 if(kind==='spool'){if(!s('name')||!s('color')||!s('material'))throw Error('نام، رنگ و جنس قرقره را وارد کن.');
 const x={id:i,name:s('name'),color:s('color'),material:s('material'),weight:n('weight'),price:n('price'),min:s('min')?n('min'):null};
 if(W.remaining(next,x)<0)throw Error('وزن اولیه نمی‌تواند کمتر از وزن مصرف‌شده باشد.');up('spools',x);}
 if(kind==='product'){if(!s('name'))throw Error('نام محصول را وارد کن.');if(!W.find(next.spools,s('spool')))throw Error('قرقرهٔ مبنای قیمت را انتخاب کن.');const origin=fromModel?.sourceKey||W.find(next.products,i)?.modelSource;const p={id:i,...(origin?{modelSource:origin}:{}),name:s('name'),description:s('description'),spool:s('spool'),level:s('level'),grams:n('grams'),hours:n('hours'),extra:n('extra'),retail:n('retail'),wholesale:n('wholesale'),opening:n('opening'),channels:W.shops.map((_,i)=>i).filter(i=>f.has('c'+i))};if(W.onhand(next,p)<0)throw Error('این اصلاح موجودی آماده را منفی می‌کند.');up('products',p);}
 if(kind==='print')W.print(next,{id:i,date:s('date'),result:s('result'),product:s('product'),spool:s('spool'),qty:n('qty'),grams:n('grams'),hours:n('hours'),extra:n('extra'),file:s('file'),note:s('note')});
 if(kind==='order'){if(!s('customer'))throw Error('نام مشتری را وارد کن.');W.order(next,{id:i,customer:s('customer'),date:s('date'),product:s('product'),type:s('type'),status:s('status'),qty:n('qty'),unit:n('unit'),extra:n('extra'),note:s('note')});}
 if(kind==='service'){if(!s('printer'))throw Error('نام پرینتر را وارد کن.');up('service',{id:i,printer:s('printer'),date:s('date'),kind:s('kind'),cost:n('cost'),next:s('next'),note:s('note')});}
 if(kind==='shop')next.shops[activeShop]={price:s('price'),stock:f.has('stock')};
 if(kind==='prefs'){next.rate=n('rate');next.min=n('min');}
 persist(next);dlg.close();render();
 if(kind==='print'){const sp=W.find(data.spools,s('spool'));tell(low(sp)?'پرینت ثبت شد؛ قرقره به آستانهٔ کمبود رسیده.':'پرینت ثبت شد.')}else tell('ذخیره شد.');
}catch(err){$('#err').textContent=err.message;}
});
$('#close').onclick=$('#cancel').onclick=()=>dlg.close();
app.addEventListener('click',e=>{
 const bt=e.target.closest('[data-action]');if(!bt)return;
 const [k,v]=bt.dataset.action.split(':');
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
app.addEventListener('submit',e=>{if(!e.target.matches('[data-sync-login]'))return;e.preventDefault();const f=e.target;const pass=f.elements.secret.value;f.elements.secret.value='';sync.signIn(f.elements.email.value,pass);});
app.addEventListener('input',e=>{if(e.target.id==='model-search'){modelQuery=e.target.value;$('#model-results').innerHTML=modelCards();}});
app.addEventListener('change',async e=>{if(e.target.id==='models-in'){
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{await importModelFile(f);}catch(err){tell('ورود مدل انجام نشد: '+err.message)}return;
}if(e.target.id!=='backup-in')return;const f=e.target.files[0];e.target.value='';if(!f)return;
 try{if(f.size>8000000)throw Error('فایل بکاپ بیش از حد بزرگ است.');const d=W.restore(await f.text());if(!confirm('بکاپ شامل '+N(d.spools.length)+' قرقره، '+N(d.products.length)+' محصول و '+N(d.orders.length)+' سفارش است. داده‌های فعلی جایگزین شوند؟'))return;persist(d,true);render();tell('بکاپ بازیابی شد.');}
 catch(err){tell('بازیابی انجام نشد: '+err.message)}
});
window.addEventListener('hashchange',render);
window.addEventListener('storage',e=>{if(e.key===key&&!location.hash.startsWith('#v=')){data=load();if(dlg.open)dlg.close();render();tell('داده از تب دیگری به‌روزرسانی شد.');}});
render();
if(sync.enabled){
  sync.tick();
  setInterval(()=>{if(!document.hidden)sync.tick();},15000);
  window.addEventListener('online',sync.tick);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync.tick();});
}
