(function(root){
'use strict';
const labels=['فروش تکی','خانواده','کارخونه','قطعات ماشینی (علی)','پوشهٔ جدید'];
const text=(v,max)=>typeof v==='string'&&v.length<=max;
const numeric=(v,limit)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=limit;
const safeThumb=s=>typeof s==='string'&&s.length<=56000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(s);
function check(m){
 if(!m||!/^model-[a-f0-9]{20}$/.test(m.sourceKey)||!text(m.name,140)||!m.name.trim()||!Number.isInteger(m.group)||m.group<0||m.group>4||
 !Array.isArray(m.files)||!m.files.length||m.files.length>32||m.files.some(x=>!text(x,260)||/[/\\\0]/.test(x))||
 !text(m.material,72)||!['review','candidate'].includes(m.status)||!text(m.previewKind||'',36)||(m.thumb!=null&&!safeThumb(m.thumb))||
 (m.plates!=null&&(!Array.isArray(m.plates)||m.plates.length>40||m.plates.some(x=>!x||!numeric(x.grams,50000)||!numeric(x.seconds,4e6)||!(x.count==null||Number.isInteger(x.count)&&x.count>=0&&x.count<=1000))))||
 (m.grams!=null&&(!numeric(m.grams,50000)||m.grams<=0||!numeric(m.seconds,4e6)||m.seconds<=0||!['gcode-set','gcode-plate','sliced-unit','sliced-set','sliced-batch-unit'].includes(m.measure))))
 throw Error('یکی از کارت‌های مدل ناقص یا ناسازگار است.');
 return {sourceKey:m.sourceKey,name:m.name.trim(),group:m.group,files:[...m.files],material:m.material,status:m.status,previewKind:m.previewKind||'',...(m.thumb?{thumb:m.thumb}:{}),...(m.grams!=null?{grams:m.grams,seconds:m.seconds,measure:m.measure}:{}),...(m.plates?{plates:m.plates.map(p=>({grams:p.grams,seconds:p.seconds,count:p.count??null}))}:{})};
}
function read(raw){const j=JSON.parse(raw);if(!j||j.format!=='laye-models'||j.version!==1||!Array.isArray(j.models)||j.models.length>350)throw Error('این فایل فهرست مدل‌های دیژان ورک‌اسپیس نیست.');const seen=new Set();return j.models.map(m=>{const clean=check(m);if(seen.has(clean.sourceKey))throw Error('شناسهٔ مدل تکراری است.');seen.add(clean.sourceKey);return clean})}
function merge(d,models){const a=new Map((d.models||[]).map(x=>[x.sourceKey,x]));let created=0,updated=0;for(const m of models){if(a.has(m.sourceKey))updated++;else created++;a.set(m.sourceKey,m)}return {models:[...a.values()],created,updated};}
const spool=(d,m)=>m.material?d.spools.find(s=>s.material.trim().toUpperCase()===m.material.trim().toUpperCase()):undefined;
function quote(W,d,m){const p=spool(d,m);if(!p||!(m.grams>0)||!(m.seconds>0))return null;return W.quote(d,{spool:p.id,grams:m.grams,hours:m.seconds/3600,extra:0,...W.defaultMarkup})}
const api={check,read,merge,spool,quote,labels,safeThumb};
if(typeof module!=='undefined')module.exports=api;else root.ModelShelf=api;
})(globalThis);
