'use strict';
(function(root){
const limit=256*1024;
function seconds(raw){
 const s=raw.trim().toLowerCase(), units={d:86400,h:3600,m:60,s:1};
 if(/^\d+(\.\d+)?$/.test(s))return Number(s);
 const tokens=[...s.matchAll(/(\d+(?:\.\d+)?)\s*([dhms])/g)];
 if(!tokens.length||s.replace(/(\d+(?:\.\d+)?)\s*([dhms])/g,'').trim()||new Set(tokens.map(t=>t[2])).size!==tokens.length)return null;
 return tokens.reduce((sum,t)=>sum+Number(t[1])*units[t[2]],0);
}
function parse(text){
 const time=[[],[],[],[]],whole=[], spool=[];
 for(const line of text.split(/\r?\n/)){
  if(!/^\s*;/.test(line))continue;
  let m;
  if((m=line.match(/^\s*;\s*(?:total\s+filament\s+(?:used|weight)\s*\[g\])\s*[:=]\s*(\d+(?:\.\d+)?)\s*$/i)))whole.push(Number(m[1]));
  if((m=line.match(/^\s*;\s*filament\s+(?:used|weight)\s*\[g\]\s*[:=]\s*(\d+(?:\.\d+)?(?:\s*[,;]\s*\d+(?:\.\d+)?)*)\s*$/i)))spool.push(m[1].split(/[,;]/).map(Number));
  const t=line.match(/(?:^|;)\s*total estimated time\s*[:=]\s*([^;]+)/i);
  const n=line.match(/^\s*;\s*estimated printing time(?:\s*\(normal mode\))?\s*[:=]\s*([^;]+)/i);
  const model=line.match(/^\s*;\s*model printing time\s*[:=]\s*([^;]+)/i);
  const cura=line.match(/^\s*;\s*TIME\s*:\s*(\d+)\s*$/);
  for(const [i,v] of [t,n,cura,model].entries())if(v){const k=seconds(v[1]);if(k>0&&k<=4e6)time[i].push(k);}
 }
 const unique=values=>{const a=[...new Set(values)];return a.length===1?a[0]:null;};
 const weights=spool.map(a=>Math.round(a.reduce((x,y)=>x+y,0)*1000)/1000);
 const multi=spool.some(a=>a.filter(v=>v>0).length>1);
 const grams=unique(whole.length?whole:weights);
 const priority=time.find(a=>a.length);
 return {grams:!multi&&grams>0&&grams<=50000?grams:null,seconds:priority?unique(priority):null,multi};
}
async function read(file){
 if(!/\.(?:gcode|gco)$/i.test(file.name))throw Error('فقط فایل متنی G-code را انتخاب کن.');
 const text=file.size<=2*limit?await file.text():(await file.slice(0,limit).text()).replace(/\n[^\n]*$/,'')+'\n'+(await file.slice(file.size-limit).text()).replace(/^[^\n]*\n/,'');
 return parse(text);
}
const api={parse,read};if(typeof module!=='undefined')module.exports=api;else root.LayeGcode=api;
})(globalThis);
