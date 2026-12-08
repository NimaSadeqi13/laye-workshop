'use strict';
(function(root){
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const number=new Intl.NumberFormat('fa-IR');
 const n=x=>number.format(x);
 const collator=new Intl.Collator('fa',{numeric:true});
 const norm=s=>String(s??'').toLocaleLowerCase('fa').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d\s]+/g,' ').trim();
 const searchIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4 4"/></svg>';
 const layers='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m24 7 18 10-18 10L6 17 24 7Zm18 17L24 34 6 24m36 7L24 41 6 31"/></svg>';
 const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg>';
 const catalogArt='<svg class="ly-art" viewBox="0 0 480 290" fill="none" aria-hidden="true"><path d="M43 213 236 114l195 99-192 68L43 213Z" fill="#141d20" stroke="#698081"/><path d="m77 191 160-85 163 85-160 65-163-65Z" fill="#233132" stroke="#6b8a88"/><path d="m108 166 130-75 132 75-130 61-132-61Z" fill="#344545" stroke="#87a5a0"/><path d="m137 139 102-65 103 65-103 58-102-58Z" fill="#4a605d" stroke="#a9bdb3"/><path d="m162 117 77-64 78 64-78 52-77-52Z" fill="#71887c" stroke="#c8d6c9"/><path d="M184 97 239 34l55 63-55 44-55-44Z" fill="#d2dfc9" stroke="#e2eadb"/><path d="m239 141 55-44-55-63v107Z" fill="#a2b6a4"/><circle cx="370" cy="64" r="5" fill="#f3bd86"/><path d="M349 64h-26m47 21v19M110 109h19m-9-9v19" stroke="#e7b578" opacity=".8"/></svg>';
 function project(raw){
  const items=Array.isArray(raw?.items)?raw.items:[];
  return {title:String(raw?.title||'ویترین Emza Workshop'),wholesale:raw?.wholesale===true,livePrice:raw?.livePrice===true,items:items.map((x,id)=>{
   const item={id,name:String(x?.name||''),description:String(x?.description||''),thumb:root.LayeStorefront?.safeThumb(x?.thumb)||''};
   item.colors=root.LayeStorefront?.safeColors(x?.colors)||[];
   if(Number.isFinite(x?.price)&&x.price>=0)item.price=x.price;
   if(typeof x?.available==='boolean')item.available=x.available;
   return item;
  })};
 }
 function select(items,{query='',stock=false,sort='featured'}={}){
  const words=norm(query).split(' ').filter(Boolean);
  const a=items.filter(x=>(!stock||x.available===true)&&words.every(w=>norm(x.name+' '+x.description).includes(w)));
  if(sort==='name')return a.sort((a,b)=>collator.compare(a.name,b.name));
  if((sort==='asc'||sort==='desc')&&items.every(x=>typeof x.price==='number'))return a.sort((a,b)=>sort==='asc'?a.price-b.price:b.price-a.price);
  return a;
 }
 const photo=(x,lazy=true)=>x.thumb?'<img '+(lazy?'loading="lazy" decoding="async" ':'')+'src="'+esc(x.thumb)+'" alt="'+esc(x.name)+'">':'<div class="ly-no-photo">'+layers+'<span>تصویر ثبت نشده</span></div>';
 const price=x=>typeof x.price==='number'?'<p class="ly-price"><bdi>'+n(x.price)+'</bdi><span>تومان</span></p>':'';
 const availability=x=>typeof x.available==='boolean'?'<span class="ly-stock'+(x.available?' is-ready':'')+'">'+(x.available?'موجود':'ناموجود')+'</span>':'';
 const colors=x=>x.colors.length?'<div class="ly-colors"><strong>رنگ‌های قابل سفارش</strong><ul>'+x.colors.map(label=>{
   const hex=root.SpoolRender?.colorFor(label);
   return '<li>'+(hex?.known&&/^#[a-f0-9]{6}$/.test(hex.hex)?'<i aria-hidden="true" style="--swatch:'+hex.hex+'"></i>':'')+esc(label)+'</li>';
  }).join('')+'</ul></div>':'';
 const detailsButton=(id,cls,label)=>'<button type="button" class="'+cls+'" data-ly-details="'+id+'" aria-label="'+esc(label)+'">';
 function product(x){
  const details='جزئیات '+x.name;
  return '<article class="ly-card">'+detailsButton(x.id,'ly-media',details)+photo(x)+availability(x)+'</button>'+
   '<div class="ly-card-body"><h3>'+esc(x.name)+'</h3>'+price(x)+(x.description?'<p class="ly-desc">'+esc(x.description)+'</p>':'')+
   colors(x)+detailsButton(x.id,'ly-detail-btn',details)+'<span>مشاهدهٔ محصول</span>'+arrow+'</button></div></article>';
 }
 function intro(snapshot,preview){
  const titleTag=preview?'h3':'h1';
  const featured=snapshot.items.find(x=>x.thumb);
  return '<div class="ly-mast"><div class="ly-wordmark"><span>'+layers+'</span><div><strong><bdi lang="en">Emza Workshop</bdi></strong><small>استودیوی پرینت سه‌بعدی</small></div></div><span class="ly-mast-caption">کاتالوگ کارگاه</span></div>'+
   '<header class="ly-hero"><div class="ly-hero-copy"><p class="ly-kicker"><span></span> ویترین Emza Workshop</p><'+titleTag+' class="ly-title">'+esc(snapshot.title)+'</'+titleTag+'><p class="ly-hero-sub">محصولات پرینت سه‌بعدی کارگاه</p>'+(snapshot.wholesale?'<p class="ly-hero-sub">خرید عمده برای سفارش‌های بیش از ۱۰ عدد</p>':'')+
   (snapshot.items.length?'<button class="ly-browse" type="button" data-ly-browse>دیدن محصولات '+arrow+'</button>':'')+'</div>'+
   '<div class="ly-hero-art'+(featured?' ly-hero-photo':'')+'">'+(featured?photo(featured,false):catalogArt)+'</div></header>';
 }
 const shareForm=(item,wholesale)=>'<form class="ly-request" data-ly-request><h3>درخواست خرید</h3><div class="ly-request-fields"><label>تعداد<input name="quantity" type="number" inputmode="numeric" min="'+(wholesale?11:1)+'" max="9999" step="1" value="'+(wholesale?11:1)+'" required></label>'+
 (item.colors.length?'<label>رنگ<select name="color"><option value="">انتخاب نشده</option>'+item.colors.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('')+'</select></label>':'')+'</div>'+
 '<p class="ly-request-total" data-request-total aria-live="polite"></p><p class="ly-request-note">این قسمت فقط متن درخواست را می‌سازد. سفارش را برای فروشنده بفرست؛ موجودی و ارسال با او هماهنگ می‌شود.</p><button type="submit" class="ly-detail-btn">کپی متن درخواست</button><textarea rows="4" class="ly-request-message" aria-label="متن درخواست خرید" readonly hidden></textarea><p data-request-status role="status"></p></form>';
 function orderDraft(name,qty,color,price,wholesale){
  if(!Number.isSafeInteger(qty)||qty<(wholesale?11:1)||qty>9999)return null;
  const amount=Number.isSafeInteger(price)&&price>=0&&Number.isSafeInteger(price*qty)?price*qty:null;
  return {amount,text:'سلام، برای خرید '+n(qty)+' عدد «'+name+'»'+(color?' به رنگ '+color:'')+' پیام می‌دم.'+
   (amount===null?'':' مبلغ برآوردی ویترین: '+n(amount)+' تومان (بدون ارسال).')+' لطفاً موجودی و زمان تحویل را تأیید کنید.'};
 }
 function bindRequest(container,item,wholesale){
  const form=container.querySelector('[data-ly-request]'), total=form.querySelector('[data-request-total]'), status=form.querySelector('[data-request-status]'), output=form.querySelector('textarea');
  const getDraft=()=>orderDraft(item.name,form.elements.quantity.valueAsNumber,form.elements.color?.value,item.price,wholesale);
  const update=()=>{const d=getDraft();total.textContent=!d?(wholesale?'خرید عمده از ۱۱ عدد شروع می‌شود.':'تعداد معتبر وارد کن.'):d.amount===null?'قیمت با فروشنده هماهنگ می‌شود.':'برآورد جمع: '+n(d.amount)+' تومان، بدون هزینهٔ ارسال';return d;};
  form.addEventListener('input',()=>{status.textContent='';output.hidden=true;update();});
  form.addEventListener('submit',async e=>{e.preventDefault();const d=update();if(!d)return;
   output.value=d.text;
   try{await navigator.clipboard.writeText(d.text);status.textContent='متن کپی شد؛ برای فروشنده بفرست.';}
   catch{output.hidden=false;output.focus();output.select();status.textContent='متن را کپی کن و برای فروشنده بفرست.';}
  });
  update();
 }
 function mount(host,raw,{preview=false}={}){
  const snapshot=project(raw),items=snapshot.items;
  const priceShown=items.length>0&&items.every(x=>typeof x.price==='number');
  const stockShown=items.length>0&&items.every(x=>typeof x.available==='boolean');
  const state={query:'',sort:'featured',stock:false};
  host.innerHTML='<section class="ly-catalog">'+intro(snapshot,preview)+'<section class="ly-inventory">'+
   '<div class="ly-list-head"><div><p class="ly-kicker">کاتالوگ</p><h2 tabindex="-1" data-ly-anchor>محصولات</h2></div><p class="ly-result" data-ly-count aria-live="polite"></p></div>'+
   (items.length?'<div class="ly-controls"><label class="ly-search">'+searchIcon+'<span class="visually-hidden">جست‌وجوی محصول</span><input type="search" data-ly-search placeholder="جست‌وجوی محصول…"></label>'+
   (stockShown?'<button type="button" data-ly-stock aria-pressed="false">فقط موجودها</button>':'')+
   '<label class="ly-sort"><span class="visually-hidden">مرتب‌سازی</span><select data-ly-sort><option value="featured">ترتیب ویترین</option><option value="name">نام محصول</option>'+
   (priceShown?'<option value="asc">ارزان‌ترین</option><option value="desc">گران‌ترین</option>':'')+'</select></label></div>':'')+
   '<div data-ly-results></div></section>'+
   '<footer class="ly-footer"><span><bdi lang="en">Emza Workshop</bdi> / استودیوی پرینت سه‌بعدی</span>'+
   (items.length&&!preview&&(priceShown||stockShown)?'<small>'+(snapshot.livePrice?'قیمت‌ها با آخرین اطلاعات همگام‌شدهٔ کارگاه به‌روز می‌شوند.':'اطلاعات نمایش‌داده‌شده مربوط به زمان ساخت لینک است.')+'</small>':'')+'</footer>'+
   '<dialog class="ly-dialog" aria-label="جزئیات محصول"><div class="ly-detail" data-ly-detail></div></dialog></section>';
  const list=host.querySelector('[data-ly-results]'),dialog=host.querySelector('.ly-dialog');
  const refresh=()=>{
   const visible=select(items,state);
   host.querySelector('[data-ly-count]').textContent=n(visible.length)+' محصول';
   list.innerHTML=visible.length?'<div class="ly-grid">'+visible.map(product).join('')+'</div>':
    '<div class="ly-empty">'+layers+'<strong>'+(items.length?'محصولی با این فیلتر پیدا نشد.':'این ویترین هنوز محصولی ندارد.')+'</strong>'+
    (items.length?'<button type="button" data-ly-reset>پاک کردن فیلترها</button>':preview?'<span>از بخش محصولات، ویترین موردنظر را برای هر محصول انتخاب کن.</span>':'')+'</div>';
  };
  host.querySelector('[data-ly-search]')?.addEventListener('input',e=>{state.query=e.target.value;refresh();});
  host.querySelector('[data-ly-sort]')?.addEventListener('change',e=>{state.sort=e.target.value;refresh();});
  host.addEventListener('click',e=>{
   const target=e.target.closest('button');
   if(!target||!host.contains(target))return;
   if(target.hasAttribute('data-ly-browse')){
    const anchor=host.querySelector('[data-ly-anchor]');anchor.focus({preventScroll:true});anchor.scrollIntoView({block:'start'});return;
   }
   if(target.hasAttribute('data-ly-stock')&&stockShown){state.stock=!state.stock;target.setAttribute('aria-pressed',String(state.stock));refresh();return;}
   if(target.hasAttribute('data-ly-reset')){state.query='';state.stock=false;host.querySelector('[data-ly-stock]')?.setAttribute('aria-pressed','false');const input=host.querySelector('[data-ly-search]');input.value='';input.focus();refresh();return;}
   if(target.hasAttribute('data-ly-close')){dialog.close();return;}
   if(!target.hasAttribute('data-ly-details'))return;
   const item=items[Number(target.dataset.lyDetails)];if(!item)return;
   dialog.querySelector('[data-ly-detail]').innerHTML='<div class="ly-detail-top"><p class="ly-kicker">جزئیات محصول</p><button type="button" data-ly-close aria-label="بستن" autofocus>×</button></div>'+
    '<div class="ly-detail-media">'+photo(item,false)+'</div><div class="ly-detail-copy"><h2>'+esc(item.name)+'</h2>'+availability(item)+price(item)+colors(item)+(item.description?'<p>'+esc(item.description)+'</p>':'')+shareForm(item,snapshot.wholesale)+'</div>';
   bindRequest(dialog,item,snapshot.wholesale);
   dialog.showModal();
  });
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  refresh();
 }
 const api={mount,select,project,orderDraft};
 if(typeof module!=='undefined')module.exports=api;else root.LayeCatalog=api;
})(typeof window==='undefined'?globalThis:window);
