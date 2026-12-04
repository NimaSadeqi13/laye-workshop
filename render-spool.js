(function(root){
'use strict';
const colors=[
 [/سبز\s*(دریایی|آبی)|sea[ -]?green|teal|turquoise|فیروزه/,'#359c84'],[/سبز\s*(زیتونی|ارتشی)|olive/,'#7a824c'],[/سبز\s*(روشن|لیمویی)|lime/,'#9eBE52'],[/سبز|green/,'#55a362'],
 [/سفید\s*(شیری|مات)|ivory|cream|شیری|کرم/,'#e7d9ba'],[/سفید|white/,'#f0eee7'],[/مشکی|سیاه|black/,'#292b31'],[/ذغالی|زغالی|charcoal/,'#494d54'],
 [/نقره|silver/,'#a6afbe'],[/خاکستری|طوسی|طوسی|gray|grey/,'#848d99'],[/سرمه|navy/,'#2f466b'],[/آبی\s*آسمانی|sky\s*blue/,'#67bde7'],[/آبی|blue/,'#4884d0'],
 [/بنفش|purple|violet/,'#8e68c5'],[/صورتی|pink/,'#e18cae'],[/زرشکی|burgundy|maroon/,'#8d3451'],[/قرمز|red/,'#ca4849'],[/نارنجی|orange/,'#ee803c'],
 [/طلایی|gold/,'#c6a458'],[/زرد|yellow/,'#e6c359'],[/قهوه|brown/,'#906c54'],[/شفاف|clear|transparent/,'#bdcdd5']
];
function colorFor(raw){
 const t=String(raw??'').normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').trim();
 if(/^#[\da-f]{6}$/.test(t))return {hex:t,known:true};
 const p=colors.find(([r])=>r.test(t));
 return {hex:p?.[1].toLowerCase()||'#a4abb7',known:!!p};
}
function mix(a,b,t){
 const c=(s,i)=>parseInt(s.slice(i,i+2),16);
 return '#'+[1,3,5].map(i=>Math.round(c(a,i)*(1-t)+c(b,i)*t).toString(16).padStart(2,'0')).join('');
}
let serial=0;
function svg(raw){
 const {hex}=colorFor(raw), id='spool-art-'+(++serial), g=s=>'url(#'+id+s+')';
 const dark=mix(hex,'#0b1020',.65), soft=mix(hex,'#ffffff',.47), shade=mix(hex,'#0c1321',.38), deep=mix(hex,'#0a0c12',.83);
 const threads=Array.from({length:38},(_,i)=>{const x=99+i*2.55;return '<path d="M'+x+' 45 C'+(x+15)+' 63 '+(x+15)+' 115 '+x+' 135" stroke="'+(i%3===0?soft:deep)+'" stroke-opacity="'+(i%3===0?.42:.43)+'" stroke-width="'+(i%4===0?1.3:.65)+'" fill="none"/>'}).join('');
 const grooves=[0,60,120,180,240,300].map(a=>'<g transform="translate(101 90) scale(.67 1) rotate('+a+')"><path d="M-7 -47 Q0 -53 7 -47 L8 -32 Q0 -27 -8 -32 Z" fill="'+g('slot')+'" stroke="#b9c8d9" stroke-opacity=".25" stroke-width=".9"/><path d="M-5 -44 Q0 -48 5 -44" fill="none" stroke="#8793a4" stroke-opacity=".55"/></g>').join('');
 return '<svg class="spool-svg" viewBox="0 0 320 204" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs>'+
 '<radialGradient id="'+id+'shadow"><stop stop-color="#05070b" stop-opacity=".8"/><stop offset="1" stop-color="#05070b" stop-opacity="0"/></radialGradient>'+
 '<linearGradient id="'+id+'wire" x2="0%" y2="100%"><stop stop-color="'+shade+'"/><stop offset=".19" stop-color="'+soft+'"/><stop offset=".39" stop-color="'+hex+'"/><stop offset=".73" stop-color="'+shade+'"/><stop offset="1" stop-color="'+dark+'"/></linearGradient>'+
 '<linearGradient id="'+id+'flange" x1="10%" y1="0%" x2="85%" y2="100%"><stop stop-color="#858f9f"/><stop offset=".25" stop-color="#404a58"/><stop offset=".6" stop-color="#252d3b"/><stop offset="1" stop-color="#141b27"/></linearGradient>'+
 '<linearGradient id="'+id+'rim" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#d7e1eb" stop-opacity=".75"/><stop offset=".55" stop-color="#6a7586" stop-opacity=".58"/><stop offset="1" stop-color="#0a111b" stop-opacity=".9"/></linearGradient>'+
 '<linearGradient id="'+id+'slot" x2="0%" y2="100%"><stop stop-color="#0e1420"/><stop offset="1" stop-color="#263241"/></linearGradient>'+
 '<clipPath id="'+id+'w"><path d="M101 43 H195 A31 47 0 0 1 195 137 H101 A31 47 0 0 1 101 43 Z"/></clipPath></defs>'+
 '<ellipse cx="163" cy="166" rx="110" ry="25" fill="'+g('shadow')+'"/>'+
 '<g transform="translate(12 14) rotate(-10 153 90)">'+
 '<ellipse cx="209" cy="90" rx="39" ry="60" fill="#151d2a" stroke="'+g('rim')+'" stroke-width="2"/>'+
 '<ellipse cx="203" cy="90" rx="39" ry="60" fill="'+g('flange')+'" stroke="'+g('rim')+'" stroke-width="2"/>'+
 '<ellipse cx="203" cy="90" rx="34" ry="54" fill="none" stroke="#a4aebd" stroke-opacity=".3"/>'+
 '<path d="M101 43 H195 A31 47 0 0 1 195 137 H101 A31 47 0 0 1 101 43 Z" fill="'+g('wire')+'"/>'+
 '<g clip-path="'+g('w')+'">'+threads+'<path d="M102 56 H221 M104 60 H222" stroke="'+soft+'" opacity=".22" stroke-width="1.1"/></g>'+
 '<ellipse cx="108" cy="90" rx="41" ry="62" fill="#17202c" stroke="'+g('rim')+'" stroke-width="2.5"/>'+
 '<ellipse cx="101" cy="90" rx="42" ry="63" fill="'+g('flange')+'" stroke="'+g('rim')+'" stroke-width="2.5"/>'+
 '<ellipse cx="101" cy="90" rx="37" ry="56" fill="none" stroke="#c1cbd8" stroke-opacity=".27" stroke-width="1"/>'+
 grooves+'<ellipse cx="101" cy="90" rx="19" ry="28" fill="#1b2431" stroke="#778596" stroke-opacity=".65" stroke-width="1.5"/>'+
 '<ellipse cx="101" cy="90" rx="13" ry="19" fill="#101721" stroke="#0a0e16" stroke-width="2"/>'+
 '<path d="M97 74 Q110 79 107 96 Q106 104 99 108" stroke="'+shade+'" stroke-width="3" fill="none" opacity=".7"/>'+
 '<path d="M65 66 A42 63 0 0 1 96 28" fill="none" stroke="#e7f1ff" stroke-opacity=".52" stroke-linecap="round" stroke-width="1.6"/>'+
 '</g></svg>';
}
const api={colorFor,svg};
if(typeof module!=='undefined')module.exports=api;else root.SpoolRender=api;
})(globalThis);
