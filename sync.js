'use strict';
window.createLayeSync = function createLayeSync(io) {
  const cfg = window.LayeSyncConfig || {}, authKey = 'laye.sync.session.v1';
  const rememberedKey = 'laye.sync.remembered.v1';
  const enabled = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(cfg.url || '') && /^sb_publishable_[a-zA-Z0-9_-]+$/.test(cfg.key || '');
  let session = null, busy = false, remote = null, mode = '', message = '', timer, remember=false, lastChecked=null, refreshFlight=null, epoch=0;
  const refresh = () => io.repaint();
  const status = (kind,msg) => { mode=kind; message=msg; if(kind==='ready')lastChecked=Date.now(); refresh(); };
  const allowed = () => enabled && !/^#(?:v|s)=/.test(location.hash);
  const getSession = () => {try {return JSON.parse(sessionStorage.getItem(authKey));}catch{return null;}};
  const getRemembered = () => {try{return JSON.parse(localStorage.getItem(rememberedKey));}catch{return null;}};
  if (enabled&&allowed()) { const saved=getSession();session=saved||getRemembered();remember=!!session&&!saved; }
  const getMeta = () => {try {return JSON.parse(localStorage.getItem('laye.sync.marker.v1:'+session.user.id));}catch{return null;}};
  const mark = (r,digest) => localStorage.setItem('laye.sync.marker.v1:'+session.user.id,JSON.stringify({revision:r,digest}));
  const scrub = value => Array.isArray(value)?value.map(scrub):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,scrub(value[k])])):value;
  const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(scrub(value))))),n=>n.toString(16).padStart(2,'0')).join('');
  const checkSession = s => s && s.user && /^[0-9a-f-]{36}$/i.test(s.user.id) && typeof s.access_token==='string' && typeof s.refresh_token==='string';
  function sessionSave(s) {
    if (!checkSession(s)) throw Error('پاسخ ورود معتبر نبود.');
    session = {user:{id:s.user.id},access_token:s.access_token,refresh_token:s.refresh_token,localExpiry:Date.now()+Number(s.expires_in || 3600)*1000};
    try {
      if(remember){localStorage.setItem(rememberedKey,JSON.stringify(session));sessionStorage.removeItem(authKey);}
      else sessionStorage.setItem(authKey,JSON.stringify(session));
    } catch {try{sessionStorage.setItem(authKey,JSON.stringify(session));}catch{}}

  }
  function timeout(ms){
    if(typeof AbortSignal.timeout==='function')return AbortSignal.timeout(ms);
    const guard=new AbortController();setTimeout(()=>guard.abort(),ms);return guard.signal;
  }
  async function request(path, {body, method='GET', auth, prefer}={}) {
    const headers={apikey:cfg.key};
    if (auth) headers.Authorization='Bearer '+auth;
    if (body!==undefined) headers['Content-Type']='application/json';
    if (prefer) headers.Prefer=prefer;
    const res=await fetch(cfg.url+path,{method,headers,cache:'no-store',credentials:'omit',redirect:'error',signal:timeout(20000),body:body===undefined?undefined:JSON.stringify(body)});
    if (!res.ok) {const err=Error('خطای ارتباط با سرویس.'); err.http=res.status; throw err;}
    return res.status===204?null:res.json();
  }
  async function token() {
    if (!session) throw Error('ابتدا وارد حساب شو.');
    if (Date.now()+60000 < session.localExpiry) return session.access_token;
    if(refreshFlight)return refreshFlight;
    const runRefresh=async()=>{
      if(!session)throw Error('ابتدا وارد حساب شو.');
      if(remember){const saved=getRemembered(); if(checkSession(saved)&&saved.user.id===session.user.id&&saved.localExpiry>session.localExpiry)session=saved;}
      if(Date.now()+60000<session.localExpiry)return session.access_token;
      const attempt=epoch;
      try{
        const next=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}});
        if(epoch!==attempt)throw Error('نشست عوض شد؛ دوباره تلاش کن.');
        sessionSave(next);return session.access_token;
      }catch(e){if(epoch===attempt&&(e.http===400||e.http===401))clearSession();throw e;}
    };
    refreshFlight=(remember&&typeof navigator!=='undefined'&&navigator.locks
      ? navigator.locks.request(rememberedKey,runRefresh):runRefresh()).finally(()=>{refreshFlight=null;});
    return refreshFlight;
  }
  function clearSession() {
    const uid=session?.user?.id;epoch++;session=null;remote=null;lastChecked=null;
    try{sessionStorage.removeItem(authKey);if(remember&&getRemembered()?.user?.id===uid)localStorage.removeItem(rememberedKey);}catch{}
    remember=false;
  }
  async function privateFetch(path,init={}) {
    if(!allowed()||!/^\/(storage\/v1|rest\/v1)\//.test(path)||path.includes('\\'))throw Error('مسیر درخواست معتبر نیست.');
    const attempt=epoch, auth=await token(), headers=new Headers(init.headers);if(epoch!==attempt||!allowed())throw Error('نشست عوض شد؛ دوباره تلاش کن.');
    headers.set('apikey',cfg.key);headers.set('Authorization','Bearer '+auth);
    return fetch(cfg.url+path,{...init,headers,cache:'no-store',credentials:'omit',redirect:'error',signal:init.signal||timeout(path.startsWith('/storage/')?120000:20000)});
  }
  const route='/rest/v1/laye_workshop_state';
  async function read() {
    const auth=await token();
    const rows=await request(route+'?select=revision,payload',{auth});
    const r=rows[0]||null;
    if(r&&(!Number.isSafeInteger(r.revision)||r.revision<1))throw Error('نسخهٔ ابری معتبر نیست.');
    if(r)r.payload=io.validate(r.payload);
    return r;
  }
  async function write(local, revision) {
    const auth=await token();
    const rows=await request(route+(revision===null?'':'?revision=eq.'+revision),{auth,method:revision===null?'POST':'PATCH',body:{payload:local},prefer:'return=representation'});
    if(!Array.isArray(rows)||rows.length!==1||!Number.isSafeInteger(rows[0].revision))throw Error('دادهٔ ابری از دستگاه دیگری تغییر کرد. دوباره همگام کن.');
    return rows[0].revision;
  }
  async function run(work) {
    if (!allowed()||busy)return;
    busy=true;refresh();
    try {await work();}
    catch(e){
      if(e.http===401){clearSession();status('error','نشست منقضی شد؛ دوباره وارد شو.');}
      else if(e.http===409)status('error','نسخهٔ ابری تغییر کرد؛ دوباره بررسی کن.');
      else if(e.http===404)status('error','پایگاه دادهٔ دیژان ورک‌اسپیس هنوز آماده نیست.');
      else status('error',['TypeError','TimeoutError','AbortError'].includes(e.name)?'اتصال برقرار نشد؛ دادهٔ محلی دست‌نخورده است.':e.message);
    }
    finally {busy=false;refresh();}
  }
  async function tick() {
    if(!session||!allowed()||io.blocked())return;
    return run(async()=>{
      const attempt=epoch, raw=io.raw(), local=JSON.parse(raw), m=getMeta();
      const cloud=await read();if(epoch!==attempt)return;remote=cloud;
      const localHash=await digest(local), serverHash=cloud?await digest(cloud.payload):null;
      if(epoch!==attempt||raw!==io.raw()||io.blocked()||!allowed())return;
      if(!cloud){
        status(m?'missing':'first',m?'نسخهٔ ابری پیدا نشد. ارسال دوباره فقط با انتخاب تو انجام می‌شود.':'حساب وصل شد. برای شروع، نسخهٔ فعلی این دستگاه را به فضای خصوصی بفرست.');
      }else if(localHash===serverHash){
        mark(cloud.revision,serverHash);status('ready','آخرین نسخه روی این دستگاه است.');
      }else if((m&&localHash===m.digest)||(!m&&io.empty(local))){
        io.apply(cloud.payload);mark(cloud.revision,serverHash);status('ready','نسخهٔ ابری دریافت شد.');
      }else if(m&&cloud.revision===m.revision&&serverHash===m.digest){
        const revision=await write(local,cloud.revision);if(epoch!==attempt)return;mark(revision,localHash);status('ready','تغییرات ذخیره و همگام شد.');
      }else{
        status('conflict','این دستگاه و فضای ابری داده‌های متفاوت دارند. اول بکاپ بگیر، بعد نسخهٔ موردنظر را انتخاب کن.');
      }
    });
  }
  async function choose(direction) {
    const previous=remote;
    if(!session||io.blocked()||!['conflict','first','missing'].includes(mode))return;
    if(direction==='push'&&!confirm(previous?'نسخهٔ این دستگاه جایگزین نسخهٔ ابری شود؟':'داده‌های این دستگاه به فضای خصوصی حساب منتقل شوند؟'))return;
    if(direction==='pull'&&!confirm('نسخهٔ ابری جایگزین نسخهٔ این دستگاه شود؟'))return;
    return run(async()=>{
      const attempt=epoch, raw=io.raw(), cloud=await read();
      if(epoch!==attempt||(cloud?.revision??null)!==(previous?.revision??null)||raw!==io.raw()||io.blocked()||!allowed())throw Error('یکی از نسخه‌ها تغییر کرد؛ دوباره بررسی کن.');
      if(direction==='push'){
        const local=JSON.parse(raw), hash=await digest(local);
        if(epoch!==attempt||raw!==io.raw()||io.blocked()||!allowed())return;
        if(cloud)io.backup(cloud.payload,'cloud-before-sync');
        const r=await write(local,cloud?.revision??null);if(epoch!==attempt)return;mark(r,hash);
        status('ready','نسخهٔ این دستگاه همگام شد.');
      }else if(cloud){
        const hash=await digest(cloud.payload);
        if(epoch!==attempt||raw!==io.raw()||io.blocked()||!allowed())return;
        io.backup(JSON.parse(raw),'local-before-sync');
        io.apply(cloud.payload);mark(cloud.revision,hash);status('ready','نسخهٔ ابری دریافت شد.');
      }
    });
  }
  const signIn = (email,password,keep=false) => run(async()=>{
    try{remember=keep;sessionSave(await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}}));}
    catch(e){if(e.http===400||e.http===401)throw Error('ایمیل یا رمز درست نیست. همان حسابی را بزن که برای خودِ دیژان ورک‌اسپیس ساختی.');throw e;}
    status('waiting','در حال بررسی نسخه‌ها…');setTimeout(tick,0);
  });
  const signOut = async () => {
    if(busy||!session)return;
    const old=session.access_token;clearSession();status('idle','از حساب خارج شدی. داده‌های این دستگاه پاک نشده‌اند.');
    try{await request('/auth/v1/logout?scope=local',{method:'POST',auth:old});}catch{}
  };
  const changed=()=>{clearTimeout(timer);timer=setTimeout(tick,450);};
  const sessionEvent=e=>{
    if(e.key!==rememberedKey||!allowed()||(!remember&&session))return;
    epoch++;const next=getRemembered();
    session=checkSession(next)?next:null;remember=!!session;remote=null;lastChecked=null;
    status(session?'waiting':'idle',session?'در حال بررسی نسخه‌ها…':'ورود این دستگاه بسته شد.');if(session)setTimeout(tick,0);
  };
  return {enabled,state:()=>({busy,mode,message,signedIn:!!session,lastChecked}),ownerId:()=>session?.user?.id||null,privateFetch,sessionEvent,signIn,signOut,tick,choose,changed};
};
