'use strict';
const assert=require('node:assert/strict');
require('./storefront.js');
const S=globalThis.LayeStorefront;
const thumb='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mMAAQAABQABDQottAAAAABJRU5ErkJggg==';
const hidden = {v:1,title:'ویترین',items:[{name:'نمونه',description:'توضیح',thumb,cost:123,spool:'private',filename:'private'}],spools:['private']};
const snapshot=S.clean(hidden);
assert.deepEqual(snapshot,{v:1,title:'ویترین',items:[{name:'نمونه',description:'توضیح',thumb}]});
assert.equal(S.safeThumb('data:image/svg+xml;base64,PHN2Zz4='),'');
assert.equal(S.safeThumb('data:image/jpeg;base64,PHN2Zz4='),'');
assert.equal(S.safeThumb('https://elsewhere.test/track.png'),'');
assert.equal(S.safeThumb('data:image/webp;base64,'+'A'.repeat(80001)),'');
assert.equal(S.clean({v:1,title:'ویترین',items:[{name:'نمونه',price:0,available:false}]}).items[0].available,false);
assert.equal(S.clean({v:1,title:'ویترین',items:[{name:'نمونه',price:0,available:false}]}).items[0].price,0);
assert.throws(()=>S.clean({v:1,title:'ویترین',items:Array.from({length:101},()=>({name:'x'}))}));
const token='9f4f2dc5-edbc-464c-8540-79a0db635925';
const ok = value=>({ok:true,status:200,json:async()=>value});
(async()=>{
  assert.equal(await S.create(hidden, async(path,init)=>{
    assert.match(path,/\/laye_create_storefront$/);
    assert.deepEqual(JSON.parse(init.body),{snapshot});
    return ok(token);
  }),token);
  assert.equal(await S.read('bad-token'),null);
  globalThis.LayeSyncConfig={url:'https://demo.supabase.co',key:'sb_publishable_fake'};
  globalThis.fetch=async(path,init)=>{
    assert.match(path,/\/laye_read_storefront$/);
    assert.equal(init.credentials,'omit');
    assert.equal(init.headers.Authorization,undefined);
    assert.deepEqual(JSON.parse(init.body),{link_token:token});
    return ok(hidden);
  };
  assert.deepEqual(await S.read(token),snapshot);
  assert.equal(await S.revoke(token,async(path,init)=>{assert.match(path,/\/laye_revoke_storefront$/);return ok(true);}),true);
  console.log('PASS: storefront field projection, image signatures, price/availability privacy, scoped link fetch and revoke');
})().catch(err=>{console.error(err);process.exit(1);});

{
 const C=require('./catalog-view.js');
 const rows=C.project({title:'فروش تکی',items:[
  {name:'گلدان بافت‌دار',description:'توضیح',thumb,price:200,available:false,filename:'secret.gcode'},
  {name:'استند',thumb:'https://elsewhere.test/track.png',price:100,available:true},
 ]}).items;
 assert.equal(rows[0].thumb,thumb);
 assert.equal(rows[1].thumb,'');
 assert.equal('filename' in rows[0],false);
 assert.deepEqual(C.select(rows,{query:'گلدان بافت دار'}).map(x=>x.id),[0]);
 assert.deepEqual(C.select(rows,{stock:true}).map(x=>x.id),[1]);
 assert.deepEqual(C.select(rows,{sort:'asc'}).map(x=>x.id),[1,0]);
 const hidden=C.project({items:[{name:'بدون قیمت'},{name:'قیمت دارد',price:100}]}).items;
 assert.equal('available' in hidden[0],false);
 assert.equal('price' in hidden[0],false);
 assert.deepEqual(C.select(hidden,{sort:'asc'}).map(x=>x.id),[0,1]);
 console.log('PASS: redesigned catalog normalizes Persian search and only uses visible price and stock data');
}

{
 const original={v:1,title:'ویترین',items:[{name:'اول',description:'توضیح'},{name:'دوم',description:''},{name:'سوم',description:''}]};
 const rows=[{colors:['سفید','مشکی','سفید']},{colors:[]},{colors:['سفید','مشکی']}];
 const side=S.colorFragment(rows);
 assert.match(side,/^[a-zA-Z0-9_-]+$/);
 assert.deepEqual(S.attachColors(original,side).items.map(x=>x.colors),[['سفید','مشکی'],[],['سفید','مشکی']]);
 assert.equal(S.attachColors(original,'bad+payload'),original);
 assert.equal(S.attachColors({...original,items:[]},side).items.length,0);
 assert.equal(S.colorFragment([{colors:[]}]),'');
 assert.equal(S.clean({...original,items:[{name:'نمونه',colors:['قرمز']}]}).items[0].colors,undefined);
 console.log('PASS: color metadata is compact, optional, and cannot alter the backend snapshot');
}
