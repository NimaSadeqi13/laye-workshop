const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const source = fs.readFileSync(__dirname+'/sync.js','utf8');
let row=null, writes=0, authCalls=0;
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
async function fakeFetch(url, options) {
  const u=new URL(url), req=options.method;
  const ok=body=>({ok:true,status:200,json:async()=>structuredClone(body)});
  if(u.pathname==='/auth/v1/token'){
    authCalls++;
    return ok({access_token:'access',refresh_token:'refresh',expires_in:3600,user:{id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'}});
  }
  assert.equal(options.headers.Authorization,'Bearer access');
  if(req==='GET')return ok(row?[row]:[]);
  if(req==='PATCH'&&u.searchParams.get('revision')!=='eq.'+row.revision)return ok([]);
  if(req==='POST'&&row)return {ok:false,status:409};
  writes++;
  row={revision:(row?.revision||0)+1,payload:JSON.parse(options.body).payload};
  return ok([row]);
}
function device(initial={rate:5000,version:1},hash=''){
  let data=initial, blocked=false;
  const backups=[], timers=[];
  const loc={hash}, win={LayeSyncConfig:{url:'https://mock.supabase.co',key:'sb_publishable_fake'}};
  const context={window:win,location:loc,sessionStorage:storage(),localStorage:storage(),fetch:fakeFetch,
    setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout:()=>{},confirm:()=>true,
    crypto:webcrypto,TextEncoder,AbortSignal};
  vm.runInNewContext(source,context);
  const api=win.createLayeSync({raw:()=>JSON.stringify(data),empty:v=>v.rate===5000,
    validate:v=>{assert.equal(v.version,1);return v;},apply:v=>{data=v;},blocked:()=>blocked,backup:(v,t)=>backups.push([v,t]),repaint:()=>{}});
  return {api,backups,get:()=>data,set:v=>{data=v;},block:v=>{blocked=v;},loc,flush:async()=>{while(timers.length)await timers.shift()();}};
}
async function sign(d){await d.api.signIn('person@example.com','fake-password');await d.flush();}
(async()=>{
  const customer=device(undefined,'#v=example');await sign(customer);assert.equal(authCalls,0);
  const pc=device({version:1,rate:7000});await sign(pc);assert.equal(pc.api.state().mode,'first');assert.equal(writes,0);
  await pc.api.choose('push');assert.equal(row.payload.rate,7000);
  const phone=device();await sign(phone);assert.equal(phone.get().rate,7000);assert.equal(writes,1);
  pc.set({version:1,rate:9000});await pc.api.tick();assert.equal(row.payload.rate,9000);
  phone.block(true);await phone.api.tick();assert.equal(phone.get().rate,7000);
  phone.block(false);await phone.api.tick();assert.equal(phone.get().rate,9000);
  phone.set({version:1,rate:11000});await phone.api.tick();assert.equal(row.payload.rate,11000);
  pc.set({version:1,rate:10000});await pc.api.tick();assert.equal(pc.api.state().mode,'conflict');assert.equal(row.payload.rate,11000);
  await pc.api.choose('pull');assert.equal(pc.get().rate,11000);assert.equal(pc.backups[0][0].rate,10000);
  assert.equal(writes,3);console.log('PASS: mock transport for first migration, two-way sync, stale-write mitigation, local conflict backup, customer isolation');
})().catch(err=>{console.error(err);process.exit(1);});
