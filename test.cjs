const A=require('node:assert/strict'), W=require('./core.js');
const d=W.fresh(), s={id:'s',name:'قرقرهٔ نمونه',color:'مشکی',material:'PLA+',weight:1000,price:1000000,min:null};
const p={id:'p',name:'قطعه فارسی',description:'فقط برای مشتری',spool:s.id,level:'medium',grams:100,hours:2,extra:10000,wholesale:35,retail:55,opening:0,channels:[0,2]};
d.spools.push(s);d.products.push(p);
A.equal(W.gram(s),1000);
A.deepEqual(W.quote(d,p),{cost:120000,retail:186000,wholesale:162000});
A.deepEqual(W.defaultMarkup,{wholesale:50,retail:200});
const legacy={...p,id:'catalog-model-abcdef',modelSource:'model-abcdef',wholesale:30,retail:50};
A.deepEqual(W.quote(d,legacy),{cost:120000,retail:360000,wholesale:180000});
A.deepEqual(W.quote(d,{...legacy,pricePolicy:'custom'}),{cost:120000,retail:180000,wholesale:156000});
A.deepEqual(W.quote(d,{...legacy,wholesale:45}),{cost:120000,retail:180000,wholesale:174000});
const rounded={...W.fresh(),spools:[{...s,price:100000}],rate:0};
const roundProduct={...p,grams:491,hours:0,extra:0,...W.defaultMarkup};
A.deepEqual(W.quote(rounded,roundProduct),{cost:49100,retail:148000,wholesale:74000});
A.deepEqual(W.quote({...rounded,priceRound:5000},roundProduct),{cost:49100,retail:150000,wholesale:75000});
A.equal(W.quote(rounded,{...roundProduct,grams:500}).retail,150000);
const make=(id,result,grams,qty)=>({id,result,grams,qty,product:p.id,spool:s.id,hours:2,extra:10000,date:'2026-12-04',file:'part.3mf',note:'نازل ۰٫۴'});
W.print(d,make('p1','good',100,2)); W.print(d,make('p2','bad',750,0));
A.equal(W.remaining(d,s),150); A.equal(W.onhand(d,p),2);
A.equal(W.stats(d).low.length,1); A.equal(W.stats(d).waste,750); A.equal(W.stats(d).rate,50);
A.throws(()=>W.print(d,make('p3','good',151,1)));
s.price=2000000; A.equal(W.quote(d,p).cost,220000); A.equal(d.prints[0].charge,120000);
const o={id:'o',customer:'نام خصوصی',date:'2026-12-04',product:'p',status:'confirmed',type:'retail',qty:1,unit:330000,extra:10000};
W.order(d,o); A.equal(W.avail(d,p),1);
A.throws(()=>W.order(d,{...o,id:'too-many',qty:2,status:'done'}));
W.order(d,{...o,status:'done'}); A.equal(W.onhand(d,p),1); A.equal(W.stats(d).profit,100000);
s.price=3000000; A.equal(W.stats(d).profit,100000); A.throws(()=>W.order(d,{...o,status:'ready'}));
d.shops[2]={price:'hidden',stock:false};
const shared=W.snapshot(d,2), raw=W.encode(shared);
A.deepEqual(W.decode(raw),{v:1,title:'کارخونه',items:[{name:p.name,description:p.description}]});
A.equal(W.snapshot(d,1).items.length,0);
A.equal(W.snapshot(d,0).items[0].available,true);
A.ok(!JSON.stringify(shared).includes(o.customer));
d.service.push({id:'m',printer:'Centauri Carbon',date:'2026-12-04',kind:'تعمیر',cost:0,note:'تنظیم محور',next:''});
A.deepEqual(W.restore(JSON.stringify(d)),d);
A.throws(()=>W.restore(JSON.stringify({...d,version:99})));
console.log('PASS: cost, repricing, stock, warnings, scrap, orders, margins, selective links, backup');
const R=require('./render-spool.js');
A.deepEqual(R.colorFor('سفید'),{hex:'#f0eee7',known:true});
A.deepEqual(R.colorFor('سبز دریایی'),{hex:'#359c84',known:true});
A.deepEqual(R.colorFor('سبز‌دریایی'),R.colorFor('سبز دریایی'));
A.equal(R.colorFor('#2f5599').hex,'#2f5599');
A.equal(R.colorFor('<script>alert(1)</script>').known,false);
A.ok(!R.svg('<script>alert(1)</script>').includes('<script'));
A.notEqual(R.svg('سفید').match(/id="[^"]+"/)[0],R.svg('سفید').match(/id="[^"]+"/)[0]);
console.log('PASS: color matching, safe SVG, and unique rendering IDs');
const S=require('./model-shelf.js');
const entry={sourceKey:'model-12345678901234567890',name:'نمونه',group:0,files:['sample.3mf'],material:'PLA+',status:'review',grams:12,seconds:720,measure:'sliced-unit'};
const parsed=S.read(JSON.stringify({format:'laye-models',version:1,models:[entry]}));
A.equal(parsed[0].grams,12); A.equal(S.merge(d,parsed).created,1);A.equal(S.merge({...d,models:parsed},parsed).updated,1);
A.ok(S.quote(W,d,entry).retail>0);A.equal(S.quote(W,d,{...entry,material:'ABS'}),null);
A.throws(()=>S.check({...entry,thumb:'data:image/svg+xml;base64,abc'}));
A.throws(()=>S.check({...entry,files:['../sample.3mf']}));
const vm=require('node:vm'),fs=require('node:fs'),ctx=vm.createContext({Window: class {},console, Intl, globalThis: {}, document:{querySelector:s=>['#sync-panel','#sync-badge','#print-files-panel'].includes(s)?null:({addEventListener:()=>{}})},window:{addEventListener:()=>{}},location:{hash:''},localStorage:{getItem:()=>null}});
vm.runInContext('globalThis=this; window=this; window.addEventListener=()=>{}; let seeded;',ctx);
ctx.URLSearchParams=URLSearchParams;ctx.setInterval=()=>0;ctx.document.addEventListener=()=>{};
for(const f of ['core.js','render-spool.js','model-shelf.js','model-view.js','sync-config.js','sync.js','app.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
vm.runInContext('go=function(){}; page="products";render()',ctx);
A.ok(vm.runInContext('app.innerHTML.includes("مدل‌های کارگاه")',ctx));
A.equal(vm.runInContext('Workshop.fresh().products.length',ctx),0);
console.log('PASS: guarded model import, deduplication, material matching and product-page rendering');

const stock=W.fresh(), kg={id:'kg',name:'قرقره نمونه',color:'سفید',material:'PLA',weight:1000,price:4333333,min:150};
stock.spools.push(kg);
A.equal(W.adjustSpool(stock,kg.id,180,'2026-12-04','مصرف قبلی').delta,-820);
A.equal(W.remaining(stock,kg),180);A.equal(W.stats(stock).grams,180);
A.equal(kg.weight,1000);A.equal(W.gram(kg),4333.333);A.equal(stock.prints.length,0);
A.equal(W.adjustSpool(stock,kg.id,180,'2026-12-04'),null);
A.throws(()=>W.adjustSpool(stock,kg.id,1001,'2026-12-04'));
A.throws(()=>W.adjustSpool(stock,kg.id,-1,'2026-12-04'));
W.print(stock,{id:'failed',result:'bad',spool:kg.id,grams:30,hours:0,extra:0,date:'2026-12-04',file:'',note:''});
A.equal(W.remaining(stock,kg),150);A.equal(W.stats(stock).low.length,1);A.equal(W.stats(stock).waste,30);
const saved=W.restore(JSON.stringify(stock));
A.equal(W.remaining(saved,saved.spools[0]),150);
W.adjustSpool(saved,'kg',200,'2026-12-04','اصلاح توزین');A.equal(W.remaining(saved,saved.spools[0]),200);
const invalid=structuredClone(stock);invalid.spools[0].adjustments[0].delta=999;
A.throws(()=>W.restore(JSON.stringify(invalid)));
console.log('PASS: 180 g spool count, unchanged cost basis, audit history, restored output and later print consumption');

{
 const d=W.fresh();
 d.spools.push({id:'s',name:'PLA',color:'سفید',material:'PLA',weight:1000,price:2000});
 const product={id:'p',modelSource:'sample',name:'گلدان',description:'تست',spool:'s',level:'simple',grams:5,hours:.1,extra:0,...W.defaultMarkup,opening:5,channels:[0]};
 d.products.push(product);
 W.print(d,{id:'pr',date:'2026-12-04',product:'p',spool:'s',result:'good',qty:1,grams:5,hours:.1,extra:0,file:'vase.stl',note:''});
 const sale={id:'o',customer:'test',date:'2026-12-04',product:'p',qty:1,type:'retail',unit:5000,extra:0,status:'confirmed',note:''};
 W.order(d,{...sale});
 const stock=W.onhand(d,product);
 const inventory=W.stats(d).inventory;
 W.archiveProduct(d,'p',true);
 A.equal(W.activeProducts(d).length,0);
 A.equal(W.snapshot(d,0).items.length,0);
 A.equal(W.onhand(d,product),stock);
 A.equal(W.stats(d).inventory,inventory);
 A.equal(W.restore(JSON.stringify(d)).prints[0].product,'p');
 A.throws(()=>W.order(d,{...sale,id:'another'}),/فعال/);
 A.throws(()=>W.print(d,{...d.prints[0],id:'another'}),/فعال/);
 W.order(d,{...sale,status:'done'});
 A.equal(d.orders[0].status,'done');
 W.archiveProduct(d,'p',false);
 A.equal(W.snapshot(d,0).items.length,1);
 product.photo='data:image/jpeg;base64,/9j/AAAA';
 A.equal(W.restore(JSON.stringify(d)).products[0].photo,product.photo);
 for(const invalid of ['https://example.com/image.jpg','data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,/9j/'+ 'A'.repeat(32000)]){
  product.photo=invalid;
  A.throws(()=>W.restore(JSON.stringify(d)),/ناسازگار/);
 }
 console.log('PASS: archive/restore, retained print/orders/stock, filtered storefront, photo backup guards');
}

{
 const d=W.fresh(), date='2026-12-04';
 const p=W.stockProduct(d,'stock-01','گلدان');
 W.stockMovement(d,p.id,'add',6,date,'چاپ‌های قبلی');
 A.equal(W.onhand(d,p),6);
 A.equal(d.prints.length,0);
 A.equal(d.orders.length,0);
 A.equal(W.readyProducts(d).length,0);
 A.equal(W.stats(d).inventory,0);
 A.equal(W.snapshot(d,0).items.length,0);
 A.equal(W.restore(JSON.stringify(d)).products[0].stockAdjustments[0].delta,6);
 A.throws(()=>W.stockProduct(d,'x','  گلدان  '),/قبلاً/);
 A.throws(()=>W.stockMovement(d,p.id,'add',0,date),/صحیح/);
 A.throws(()=>W.stockMovement(d,p.id,'count',2.5,date),/صحیح/);
 d.spools.push({id:'s',name:'PLA',color:'سفید',material:'PLA',weight:1000,price:2000});
 delete p.stockOnly;Object.assign(p,{spool:'s',grams:5,hours:.1,channels:[0]});
 W.order(d,{id:'o',product:p.id,customer:'تست',date,type:'retail',qty:2,unit:5000,extra:0,status:'ready',note:''});
 A.equal(W.avail(d,p),4);
 W.stockMovement(d,p.id,'count',1,date);
 A.equal(W.onhand(d,p),1);
 A.equal(W.reserved(d,p),2);
 A.equal(W.avail(d,p),-1);
 A.equal(W.snapshot(d,0).items[0].available,false);
 A.equal(W.remaining(d,d.spools[0]),1000);
 A.equal(W.stockMovement(d,p.id,'count',1,date),null);
 W.print(d,{id:'pr',date,spool:'s',product:p.id,qty:1,grams:5,hours:.1,extra:0,result:'good',file:'',note:''});
 A.equal(W.onhand(d,p),2);
 A.equal(W.remaining(d,d.spools[0]),995);
 A.equal(W.restore(JSON.stringify(d)).products[0].stockAdjustments.length,2);
 console.log('PASS: historical stock, warehouse-only items, recount and reservation, correct filament handling, backup');
}

{
 const d=W.fresh();
 d.spools.push(...[
  ['a','PLA','سفید',100],['b','pla','سفید',100],['c','PLA','مشکی',80],
  ['d','PLA','آبی',9],['e','PETG','قرمز',100],['f','تأیید نشده','سبز دریایی',100],['g','PLA+','طلایی',100]
 ].map(([id,material,color,weight])=>({id,material,color,weight,price:2000,name:'قرقره'})));
 A.deepEqual(W.productionColors(d,{spool:'a',grams:10}),['سفید','مشکی']);
 A.deepEqual(W.productionColors(d,{spool:'f',grams:10}),[]);
 A.deepEqual(W.productionColors(d,{spool:'g',grams:10}),['طلایی']);
 A.deepEqual(W.productionColors(d,{spool:'a',grams:0}),[]);
 console.log('PASS: selectable colors require verified matching material, enough filament, and no duplicates');
}
