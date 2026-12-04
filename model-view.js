let modelGroup='all',modelQuery='';
const timeShort=secs=>N(Math.floor(secs/3600))+' ساعت و '+N(Math.floor((secs%3600)/60))+' دقیقه';
function modelCard(m){
 const p=data.products.find(p=>p.modelSource===m.sourceKey),q=p?(p.stockOnly?null:W.quote(data,p)):ModelShelf.quote(W,data,m);
 const img=m.thumb?'<img loading="lazy" src="'+E(m.thumb)+'" alt="پیش‌نمایش '+E(m.name)+'">':'<span class="model-placeholder" aria-hidden="true">◇</span><small>بدون تصویر منبع</small>';
 const method={'gcode-set':'مجموع فایل‌های چاپ','gcode-plate':'فایل چاپ','sliced-unit':'اسلایس پروژه','sliced-set':'اسلایس مجموعه','sliced-batch-unit':'میانگین هر عدد در چاپ دسته‌ای'};
 const stats=m.grams?'<p class="model-facts"><strong>'+N(m.grams)+' گرم</strong><span>'+timeShort(m.seconds)+'</span></p><small>'+method[m.measure]+'</small>':
 m.plates?.length?'<small>آمار صفحهٔ چاپ موجود است؛ مقدار هر محصول تأیید نشده.</small>':'<small>وزن و زمان معتبر هنوز موجود نیست.</small>';
 const costs=q?'<div class="model-quote">'+moneyTile('تکی',q.retail,'retail')+moneyTile('عمده',q.wholesale,'wholesale')+'<small class="model-cost">هزینهٔ ساخت: '+M(q.cost)+(p?'':' · بدون هزینهٔ جانبی')+'</small></div>':
 p?.stockOnly?'<small>موجودی ثبت شده؛ قیمت‌گذاری در انتظار تکمیل.</small>':m.grams?'<small>نرخ قرقرهٔ '+E(m.material||'هم‌جنس')+' برای قیمت‌گذاری لازم است.</small>':'';
 return '<article class="card model-card"><div class="model-cover">'+img+'</div><div class="model-body">'+row(badge(ModelShelf.labels[m.group])+badge(p?(p.archived?'محصول بایگانی شده':'محصول تعریف شد'):m.status==='candidate'?'تست تأیید نشده':'پیش‌نویس',!p))+'<h3>'+E(m.name)+'</h3>'+(m.material?'<small>جنس پروژه: <bdi>'+E(m.material)+'</bdi></small>':'')+stats+costs+
 '<details><summary>فایل‌ها و جزئیات</summary><ul>'+m.files.map(x=>'<li><bdi>'+E(x)+'</bdi></li>').join('')+'</ul>'+
 (m.plates?.length?'<ol>'+m.plates.map(x=>'<li>'+N(x.grams)+' گرم · '+timeShort(x.seconds)+(x.count!=null?' · '+N(x.count)+' قطعه':'')+'</li>').join('')+'</ol>':'')+'</details>'+
 b(p?(p.archived?'product-restore:':'product:')+p.id:'model-new:'+m.sourceKey,p?(p.archived?'بازگردانی محصول':'ویرایش محصول'):'تعریف محصول از مدل','quiet')+'</div></article>';
}
function modelCards(){const q=modelQuery.trim().toLocaleLowerCase();const a=(data.models||[]).filter(m=>(modelGroup==='all'||m.group===Number(modelGroup))&&(!q||m.name.toLocaleLowerCase().includes(q)||m.material.toLocaleLowerCase().includes(q)||m.files.some(f=>f.toLocaleLowerCase().includes(q))));return a.length?'<div class="grid model-grid">'+a.map(modelCard).join('')+'</div>':box((data.models||[]).length?'مدلی با این فیلتر پیدا نشد.':'برای افزودن فایل آماده، «وارد کردن مدل‌ها» را بزن.');}
function renderModelSection(){return zone('مدل‌های کارگاه ('+N((data.models||[]).length)+')',
 '<div class="row split model-tools"><p class="muted">ورود خصوصی؛ هیچ پیش‌نمایش، قیمت یا مدلی خودکار به مشتری نشان داده نمی‌شود.</p>'+b('models-import','وارد کردن مدل‌ها')+'</div>'+
 '<input type="file" id="models-in" accept=".json,application/json" hidden>'+
 '<div class="model-search"><label class="visually-hidden" for="model-search">جست‌وجوی مدل</label><input id="model-search" type="search" placeholder="جست‌وجوی مدل یا فایل…" value="'+E(modelQuery)+'"></div>'+
 '<div class="tools bar model-filters">'+[['all','همه'],...ModelShelf.labels.map((s,i)=>[String(i),s])].map(([v,l])=>b('model-group:'+v,l,'','aria-pressed="'+(modelGroup===v)+'"')).join('')+'</div><div id="model-results">'+modelCards()+'</div>');}
function importedData(d,models){
 const result=ModelShelf.merge(d,models), products=[...d.products];let priced=0;
 for(const m of models){
  const base=ModelShelf.spool(d,m);
  const current=products.findIndex(p=>p.modelSource===m.sourceKey);
  if(current>=0){
    const p=products[current],old=d.models?.find(x=>x.sourceKey===m.sourceKey);
    if(m.grams&&old?.grams===p.grams&&old.seconds/3600===p.hours&&m.material===old.material)
      products[current]={...p,grams:m.grams,hours:m.seconds/3600};
    continue;
  }
  if(m.status==='candidate'||!m.grams||!base||products.some(p=>p.name.trim()===m.name))continue;
  products.push({id:'catalog-'+m.sourceKey,modelSource:m.sourceKey,name:m.name,description:'',level:'simple',spool:base.id,grams:m.grams,hours:m.seconds/3600,extra:0,...W.defaultMarkup,opening:0,channels:[]});priced++;
 }
 return {...result,priced,data:{...d,products,models:result.models}};
}
async function importModelFile(f){
 if(f.size>4000000)throw Error('فایل بیش از ۴ مگابایت است.');
 const result=importedData(data,ModelShelf.read(await f.text()));
 persist(result.data);modelGroup='all';modelQuery='';render();tell(N(result.created)+' مدل افزوده، '+N(result.updated)+' به‌روز و '+N(result.priced)+' محصول قیمت‌گذاری شد.');
}
