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
