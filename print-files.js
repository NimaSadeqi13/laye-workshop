/* Private, authenticated print-file library. Files never enter catalog snapshots. */
(function(root){
  'use strict';
  const bucket='laye-print-files', limit=32*1024*1024, pageSize=50, base='/storage/v1/object';
  const sourceLimit=192*1024*1024;
  const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const objectName=/^([a-f0-9-]{36})--([a-zA-Z0-9_-]{1,250})\.gcode$/;
  function cleanName(name){
    if(typeof name!=='string')throw Error('نام فایل معتبر نیست.');
    const n=name.normalize('NFC').trim();
    if(!/^.+\.(?:gcode|gco|g)$/iu.test(n)||/[\\/\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(n))throw Error('فقط فایل G-code با نام معتبر پذیرفته می‌شود.');
    if(new TextEncoder().encode(n).length>185)throw Error('نام فایل خیلی طولانی است؛ نام کوتاه‌تری انتخاب کن.');
    return n;
  }
  function encodeName(name, id){
    if(!uuid.test(id))throw Error('شناسهٔ فایل معتبر نیست.');
    const bin=String.fromCharCode(...new TextEncoder().encode(cleanName(name)));
    return id.toLowerCase()+'--'+btoa(bin).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')+'.gcode';
  }
  function decodeName(key){
    const m=typeof key==='string'&&key.match(objectName);
    if(!m||!uuid.test(m[1]))return null;
    try{
      const data=Uint8Array.from(atob(m[2].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
      return cleanName(new TextDecoder('utf-8',{fatal:true}).decode(data));
    }catch{return null;}
  }
  function errorFor(response){
    if(response.status===401||response.status===403)return Error('دسترسی به فایل‌ها برقرار نشد؛ وضعیت ورود را بررسی کن.');
    if(response.status===404)return Error('فضای خصوصی فایل‌ها یا این فایل هنوز در دسترس نیست.');
    if(response.status===409)return Error('این نسخه قبلاً ثبت شده است.');
    if(response.status===413)return Error('حجم فایل از حد مجاز فضای ذخیره‌سازی بیشتر است.');
    return Error('ارتباط با فضای فایل‌ها موفق نبود.');
  }
  function client({ownerId, request}){
    function owner(expected){
      const id=ownerId();
      if(typeof id!=='string'||!uuid.test(id))throw Error('برای دسترسی به فایل‌های چاپ، اول وارد حساب دیژان ورک‌اسپیس شو.');
      if(expected&&expected!==id)throw Error('حساب کارگاه عوض شده است؛ دوباره تلاش کن.');
      return id;
    }
    const route=(prefix,id,key)=>base+prefix+'/'+bucket+'/'+encodeURIComponent(id)+'/'+encodeURIComponent(key);
    async function list(offset=0){
      const id=owner();
      if(!Number.isSafeInteger(offset)||offset<0)throw Error('شمارهٔ صفحه معتبر نیست.');
      const r=await request(base+'/list/'+bucket,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefix:id,limit:pageSize,offset,sortBy:{column:'created_at',order:'desc'}})});
      if(!r.ok)throw errorFor(r);
      const rows=await r.json();owner(id);
      if(!Array.isArray(rows))throw Error('فهرست فایل‌ها معتبر نیست.');
      return {id,more:rows.length===pageSize,files:rows.flatMap(row=>{
        const name=decodeName(row?.name);
        const size=row?.metadata?.size;
        return name?[{id,key:row.name,name,size:Number.isSafeInteger(size)&&size>0?size:null}]:[];
      })};
    }
    async function upload(file, expectedOwner){
      const id=owner(expectedOwner);
      if(!(file instanceof Blob)||file.size<1)throw Error('فایل خالی یا نامعتبر است.');
      if(file.size>sourceLimit)throw Error('فایل چاپ از ۱۹۲ مگابایت بزرگ‌تر است.');
      const key=encodeName(file.name,crypto.randomUUID());
      let payload=file;
      if(file.size>256*1024&&typeof CompressionStream!=='undefined'){
        const packed=await new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).blob();
        if(packed.size<file.size)payload=packed;
      }
      if(payload.size>limit)throw Error('حجم این فایل پس از فشرده‌سازی هنوز از ۳۲ مگابایت بیشتر است.');
      owner(id);
      const r=await request(route('',id,key),{method:'POST',headers:{'Content-Type':'application/octet-stream','x-upsert':'false','cache-control':'0'},body:payload});
      if(!r.ok)throw errorFor(r);
      owner(id);
    }
    async function download(entry){
      const id=owner(entry?.id);
      if(!decodeName(entry?.key))throw Error('نام فایل معتبر نیست.');
      const r=await request(route('/authenticated',id,entry.key),{method:'GET',cache:'no-store'});
      if(!r.ok)throw errorFor(r);
      const blob=await r.blob();owner(id);
      if(!blob.size||blob.size>limit)throw Error('فایل دریافت‌شده معتبر نیست.');
      const prefix=new Uint8Array(await blob.slice(0,3).arrayBuffer());
      if(prefix[0]===31&&prefix[1]===139&&prefix[2]===8){
        if(typeof DecompressionStream==='undefined')throw Error('برای باز کردن فایل فشرده، دیژان ورک‌اسپیس را در مرورگر به‌روز باز کن.');
        const stream=blob.stream().pipeThrough(new DecompressionStream('gzip'));
        let size=0;
        const bounded=stream.pipeThrough(new TransformStream({transform(chunk,controller){
          size+=chunk.byteLength;
          if(size>sourceLimit)throw Error('حجم فایل بازشده از حد مجاز بیشتر است.');
          controller.enqueue(chunk);
        }}));
        const expanded=await new Response(bounded).blob();owner(id);
        return new Blob([expanded],{type:'application/octet-stream'});
      }
      return new Blob([blob],{type:'application/octet-stream'});
    }
    return {list,upload,download};
  }
  function el(tag, text, props={}){
    const n=document.createElement(tag); if(text)n.textContent=text;
    for(const [k,v] of Object.entries(props))n[k]=v;
    return n;
  }
  function mount(target, options){
    if(!target||target.dataset.printLibraryBound)return;
    target.dataset.printLibraryBound='true';
    const api=client(options);
    target.replaceChildren();
    target.append(el('h3','فایل‌های چاپ (G-code)'),el('p','برای دانلود روی گوشی، فایل را اینجا اضافه کن. فایل‌ها فقط در حساب خصوصی کارگاه در دسترس‌اند و وارد ویترین نمی‌شوند.',{className:'muted'}));
    if(!options.ownerId()){
      target.append(el('p','اول از بخش همگام‌سازی وارد حساب دیژان ورک‌اسپیس شو.',{className:'muted'}));
      return;
    }
    const controls=el('div','',{className:'tools'}), choose=el('button','افزودن فایل چاپ',{type:'button',className:'primary'}), reload=el('button','تازه‌سازی',{type:'button',className:'quiet'}), picker=el('input','',{type:'file',multiple:true,accept:'.gcode,.gco,.g',hidden:true}), status=el('p','',{className:'muted'}), body=el('div',''), more=el('button','فایل‌های بیشتر',{type:'button',className:'quiet',hidden:true}), saved=el('div',''), objects=new Set();
    status.setAttribute('role','status');
    controls.append(choose,reload,picker);target.append(controls,status,body,more,saved);
    let offset=0, busy=false;
    const valid=()=>target.isConnected&&target.dataset.printLibraryBound==='true';
    const errorText=e=>e instanceof TypeError||e.name==='AbortError'||e.name==='TimeoutError'?'اتصال به فضای فایل‌ها برقرار نشد؛ اینترنت را بررسی کن.':e.message;
    const setBusy=b=>{busy=b;choose.disabled=b;reload.disabled=b;more.disabled=b;};
    function clearLinks(){
      for(const u of objects)URL.revokeObjectURL(u);
      objects.clear();saved.replaceChildren();
    }
    function addRow(entry){
      const row=el('div','',{className:'row split'}), title=el('bdi',entry.name), btn=el('button','دانلود',{type:'button',className:'quiet'});
      btn.setAttribute('aria-label','دانلود '+entry.name);
      btn.onclick=async()=>{
        if(busy||btn.disabled)return;
        btn.disabled=true;
        status.textContent='در حال دریافت فایل…';
        try{
          const data=await api.download(entry);
          if(!valid())return;
          clearLinks();
          const url=URL.createObjectURL(data);objects.add(url);
          const save=el('a','ذخیرهٔ فایل دریافت‌شده',{download:entry.name,href:url}); saved.append(save);
          save.click(); status.textContent='فایل دریافت شد. اگر دانلود شروع نشد، لینک ذخیره را بزن.';
          setTimeout(()=>{if(objects.delete(url)){URL.revokeObjectURL(url);if(saved.contains(save))save.remove();}},120000);
        }catch(e){if(valid())status.textContent=errorText(e);}
        finally{btn.disabled=false;}
      };
      row.append(title,btn);body.append(row);
    }
    async function refresh(next=false, keepStatus=false){
      if(busy)return;
      setBusy(true);
      if(!keepStatus)status.textContent='در حال خواندن فایل‌ها…';
      try{
        const result=await api.list(next?offset:0);if(!valid())return;
        if(!next){body.replaceChildren();offset=0;}
        result.files.forEach(addRow);
        offset+=pageSize;more.hidden=!result.more;
        if(!keepStatus)status.textContent=body.childElementCount?'':'هنوز فایل چاپی اضافه نشده است.';
      }catch(e){
        if(valid())status.textContent=errorText(e);
      }finally{setBusy(false);}
    }
    choose.onclick=()=>picker.click();
    reload.onclick=()=>refresh();
    more.onclick=()=>refresh(true);
    picker.onchange=async()=>{
      if(busy||!valid())return;
      const files=Array.from(picker.files||[]);picker.value='';if(!files.length)return;
      if(files.length>30){status.textContent='در هر مرحله حداکثر ۳۰ فایل انتخاب کن.';return;}
      const owner=options.ownerId();
      setBusy(true);let ok=0, failed=[];
      for(let i=0;i<files.length&&valid()&&options.ownerId()===owner;i++){
        const f=files[i];status.textContent='در حال ذخیرهٔ فایل '+(i+1)+' از '+files.length+'…';
        try{await api.upload(f,owner);ok++;}
        catch(e){failed.push(f.name+': '+errorText(e));}
      }
      setBusy(false);if(!valid())return;
      await refresh(false,true);
      if(valid())status.textContent=ok+' فایل ذخیره شد.'+(failed.length?' ثبت نشد: '+failed.slice(0,3).join('؛ ')+(failed.length>3?' و '+(failed.length-3)+' مورد دیگر.':''):'');
    };
    void refresh();
  }
  const api={mount,client,cleanName,encodeName,decodeName};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.LayePrintFiles=Object.freeze(api);
})(globalThis);
