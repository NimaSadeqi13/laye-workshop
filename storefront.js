'use strict';

(function(root) {
  const tokenRx = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const maxThumb = 80000;
  const maxPayload = 5000000;
  const maxItems = 100;
  const expiresInDays = 90;

  function safeThumb(value) {
    if (typeof value !== 'string' || value.length > maxThumb) return '';
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!m || m[2].length % 4 !== 0) return '';
    try {
      const prefix = atob(m[2].slice(0,16));
      const sig = m[1] === 'jpeg' ? prefix.startsWith('\xff\xd8\xff') :
        m[1] === 'png' ? prefix.startsWith('\x89PNG\r\n\x1a\n') :
        prefix.startsWith('RIFF') && prefix.slice(8,12) === 'WEBP';
      return sig ? value : '';
    } catch { return ''; }
  }

  function bounded(value,max) {
    return typeof value === 'string' ? Array.from(value.trim()).slice(0,max).join('') : '';
  }

  function safeColors(value){
    if(!Array.isArray(value))return [];
    return [...new Set(value.filter(x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=36&&!/[\u0000-\u001f]/.test(x)).map(x=>x.trim()))].slice(0,12);
  }
  // The backend store continues accepting the original snapshot schema. Color options
  // are a compact, optional presentation add-on in the same link, with no private IDs.
  function colorFragment(items){
    const labels=[],sets=[],refs=[];
    for(const item of items){
      const ids=safeColors(item?.colors).map(label=>{
        if(!labels.includes(label))labels.push(label);
        return labels.indexOf(label);
      }).sort((a,b)=>a-b);
      const key=ids.join(',');
      if(!sets.some(set=>set.join(',')===key))sets.push(ids);
      refs.push(sets.findIndex(set=>set.join(',')===key));
    }
    if(!labels.length)return '';
    const packed=btoa(Array.from(new TextEncoder().encode(JSON.stringify([labels,sets,refs])),c=>String.fromCharCode(c)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    if(packed.length>18000)throw Error('تعداد رنگ‌ها برای یک لینک زیاد است؛ ویترین را به گروه‌های کوچک‌تر تقسیم کن.');
    return packed;
  }
  function attachColors(snapshot,packed){
    if(!snapshot||typeof packed!=='string'||packed.length>18000||!/^[A-Za-z0-9_-]+$/.test(packed))return snapshot;
    try{
      const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(packed.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
      if(!Array.isArray(data)||data.length!==3)return snapshot;
      const [labels,sets,refs]=data;
      if(!Array.isArray(labels)||!Array.isArray(sets)||!Array.isArray(refs)||labels.length>1200||sets.length>100||refs.length!==snapshot.items.length||
        !refs.every(x=>Number.isSafeInteger(x)&&x>=0&&x<sets.length))return snapshot;
      if(!sets.every(a=>Array.isArray(a)&&a.length<=12&&a.every(i=>Number.isSafeInteger(i)&&i>=0&&i<labels.length)))return snapshot;
      return {...snapshot,items:snapshot.items.map((item,i)=>({...item,colors:safeColors(sets[refs[i]].map(j=>labels[j]))}))};
    }catch{return snapshot;}
  }

  function clean(snapshot) {
    if (!snapshot || snapshot.v !== 1 || !Array.isArray(snapshot.items)) {
      throw Error('اطلاعات ویترین معتبر نیست.');
    }
    const title = bounded(snapshot.title,120);
    if (!title) throw Error('نام ویترین معتبر نیست.');
    if (snapshot.items.length > maxItems) throw Error('هر ویترین حداکثر ۱۰۰ محصول دارد.');
    const items = snapshot.items.map(item => {
      const name = bounded(item?.name,160);
      if (!name) throw Error('یکی از محصولات ویترین نام معتبر ندارد.');
      const out = {name,description:bounded(item.description,800)};
      if (Number.isSafeInteger(item.price) && item.price >= 0 && item.price <= 1e12) out.price = item.price;
      if (typeof item.available === 'boolean') out.available = item.available;
      const thumb = safeThumb(item.thumb);
      if (thumb) out.thumb = thumb;
      return out;
    });
    const output = {v:1,title,items};
    if (new TextEncoder().encode(JSON.stringify(output)).length > maxPayload) {
      throw Error('حجم این ویترین زیاد است؛ تعداد محصولات آن را کمتر کن.');
    }
    return output;
  }

  const isToken = token => typeof token === 'string' && tokenRx.test(token);
  const jsonInit = data => ({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});

  async function create(snapshot, request, shopIndex) {
    if (typeof request !== 'function') throw Error('ابتدا وارد حساب کارگاه شو.');
    const live=Number.isInteger(shopIndex)&&shopIndex>=0&&shopIndex<4;
    const res = await request('/rest/v1/rpc/'+(live?'laye_create_live_storefront':'laye_create_storefront'),jsonInit({snapshot:clean(snapshot),...(live?{shop_index:shopIndex}:{})}));
    if (res.status===401 || res.status===403) throw Error('برای ساخت لینک، دوباره وارد حساب کارگاه شو.');
    if (res.status===404) throw Error('سرویس لینک تصویری هنوز آماده نیست.');
    if (!res.ok) throw Error(live?'لینک زنده ساخته نشد. همگام‌سازی و نام‌های تکراری محصولات این ویترین را بررسی کن.':'ساخت لینک تصویری انجام نشد.');
    const token = await res.json();
    if (!isToken(token)) throw Error('لینک برگشتی معتبر نیست.');
    return token;
  }

  async function read(token) {
    if (!isToken(token)) return null;
    const c = root.LayeSyncConfig;
    if (!c || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(c.url||'') ||
      !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(c.key||'')) throw Error('سرویس ویترین آماده نیست.');
    const init = jsonInit({link_token:token});
    init.headers.apikey = c.key;
    const res = await fetch(c.url+'/rest/v1/rpc/laye_read_storefront',{
      ...init,credentials:'omit',cache:'no-store',redirect:'error',
      ...(typeof AbortSignal?.timeout==='function' ? {signal:AbortSignal.timeout(15000)} : {})
    });
    if (!res.ok) throw Error('گرفتن ویترین انجام نشد.');
    const snapshot = await res.json();
    return snapshot === null ? null : {...clean(snapshot),...(snapshot.livePrice===true?{livePrice:true,wholesale:snapshot.wholesale===true}:{})};
  }

  async function enableLive(token,shopIndex,request){
    if(!isToken(token)||!Number.isInteger(shopIndex)||shopIndex<0||shopIndex>3||typeof request!=='function')return false;
    const res=await request('/rest/v1/rpc/laye_enable_live_prices',jsonInit({link_token:token,shop_index:shopIndex}));
    if(!res.ok)throw Error('اتصال قیمت زنده انجام نشد؛ ورود و اتصال را بررسی کن.');
    return (await res.json())===true;
  }
  async function revoke(token,request) {
    if (!isToken(token) || typeof request !== 'function') return false;
    const res=await request('/rest/v1/rpc/laye_revoke_storefront',jsonInit({link_token:token}));
    if (!res.ok) throw Error('غیرفعال‌کردن لینک انجام نشد.');
    return (await res.json())===true;
  }

  root.LayeStorefront=Object.freeze({safeThumb,safeColors,colorFragment,attachColors,clean,isToken,create,read,enableLive,revoke,expiresInDays});
})(typeof window==='undefined' ? globalThis : window);
