
const paths={
tree:'M32 61C28 54 22 59 17 60Q24 55 29 54Q33 49 30 39C26 34 18 41 11 34Q17 37 22 35C18 31 11 33 6 27Q12 30 16 29L10 22Q20 31 30 33Q29 28 23 25Q16 24 15 16Q18 21 22 21Q19 15 23 10Q21 19 29 23Q28 18 32 10Q36 18 35 23Q43 19 41 10Q45 15 42 21Q46 21 49 16Q48 24 41 25Q35 28 34 33Q44 31 54 22L48 29Q52 30 58 27Q53 33 46 33L42 35Q47 37 53 34C46 41 38 34 34 39Q31 49 35 54Q40 55 47 60C42 59 36 54 32 61Z M32 1L33 5 37 6 33 7 32 11 31 7 27 6 31 5Z M15 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z M49 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z M7 16l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z M57 16l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z',
eye:'M2 12Q12 0 22 12Q12 24 2 12ZM7.5 12a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M12 9v6M12 2v2M4 5l2 2M20 5l-2 2',
coin:'M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M12 7l3 5-3 5-3-5Z',
cards:'M6 17l-2 1L1 5l9-2 .6 2M7 7l10-3 4 14-10 3Z M11 11l2-3 4 4-2 4Z',
flag:'M5 22V3m0 1c6-6 8 5 16 0l-3 5 3 4c-8 5-10-6-16 0',
mount:'M1 20 9 5l5 9 3-6 6 12ZM6 11l3 1 2-2M14 14l-2 4M15 3h.01',
combat:'M3 3l5 1 12 15-1 1L4 8ZM15 20l5-5M4 19l6-7M14 8l3-4 4-1-1 5-5 4M4 15l5 5M3 21l3-3m12 0 3 3',
sun:'M12 1V4M4 5l2 2M20 5l-2 2M1 13h3m16 0h3M6 15a6 6 0 1 1 12 0M2 16h20M5 19h14M9 22h6',
sword:'M20 1 22 2 21 8 10 17 7 14ZM4 12l8 8m-5-3-5 5m15-15-8 8',
shield:'M12 2Q17 5 21 5Q21 18 12 22Q3 18 3 5Q7 5 12 2ZM12 6v12',
heart:'M12 21 3 12C-2 4 8 0 12 7C16 0 26 4 21 12Z',
star:'M12 1l2 8 8 3-8 2-2 9-2-9-8-2 8-3Z M5 4l2 2m12-2-2 2M5 20l2-2m12 2-2-2',
crown:'M4 16 2 6l6 5 4-8 4 8 6-5-2 10Q12 14 4 16ZM5 19Q12 17 19 19M12 10v2',
pine:'M12 1 6 9h3l-5 6h4l-6 5h20l-6-5h4l-5-6h3ZM12 20v3',
ally:'M4 20c1-5 3-6 6-7-5-2-4-10 2-10s7 8 2 10c3 1 5 2 6 7ZM1 16l4-4Q1 8 5 5M23 16l-4-4q4-4 0-7',
gem:'M12 2l7 6-1 9-6 5-6-5-1-9ZM12 2 9 9l3 13 3-13ZM5 8l10 1 4-1',
bolt:'M14 1 4 14h7l-1 9 10-14h-7Z',
log:'M6 3h14l-2 16q0 3-3 3H5M5 22q-3 0-3-5h12q0 5 3 4M4 17 6 3Q1 2 2 7h3M9 8h7m-8 4h7',
book:'M12 6Q8 2 2 4v15Q8 17 12 21Q16 17 22 19V4Q16 2 12 6ZM12 6v15M5 8l4 1M5 12l4 1m6-4 4-1m-4 5 4-1',
menu:'M3 6h18M3 12h18M3 18h18',close:'M5 5l14 14M19 5 5 19',
undo:'M9 4 2 10l7 6M3 10h10q8 0 8 9',
next:'M3 12h17M14 5l7 7-7 7',
sound:'M2 9h4l6-5v16l-6-5H2ZM16 9q3 3 0 6M19 5q7 7 0 14',
mute:'M2 9h4l6-5v16l-6-5H2ZM16 9l6 6m0-6-6 6',
swap:'M2 7h19l-5-5M22 17H3l5 5',
check:'M3 12l6 6 12-12',down:'M4 9l8 8 8-8',info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 11v6M12 7v.3',
spider:'M8 15a4 6 0 1 0 8 0 4 6 0 1 0-8 0M10 9Q9 4 12 5Q15 4 14 9M8 13 4 9 6 2M16 13l4-4-2-7M8 14 2 12 1 6M16 14l6-2 1-6M8 15l-5 1-2 5M16 15l5 1 2 5M9 17l-3 2-1 4M15 17l3 2 1 4',
leaf:'M21 2C13 5 2 4 3 15s21 4 18-13ZM2 22 16 9m-6 5V9m0 5h6'
}
function icon(name,cl=''){return `<svg aria-hidden="true" class="ico ${cl}" viewBox="0 0 ${name==='tree'?'64 64':'24 24'}" stroke="currentColor" stroke-width="${name==='tree'?0:1.65}" stroke-linejoin="round" stroke-linecap="round" fill="${['tree','heart','star'].includes(name)?'currentColor':'none'}"><path d="${paths[name]||paths.star}"/></svg>`}
const emblem=type=>({Hero:'crown',Ally:'ally',Enemy:'combat',Event:'bolt',Location:'pine',Attachment:'gem',Objective:'gem',Treachery:'eye',Quest:'flag'}[type]||'ally');
const corner=`<svg viewBox="0 0 44 44" class="curl"><path d="M1 42V1H42M1 26Q5 8 20 8C31 8 26 14 22 11Q17 7 34 1M26 1Q8 5 8 20C8 31 14 26 11 22Q7 17 1 34M1 1L11 11" stroke="currentColor" fill="none" stroke-width="1"/><path d="M3 3q9 0 11 11Q3 12 3 3M2 28l3 5-3 7m26-38 5 3 7-3" fill="currentColor"/></svg>`;
const frame=`<i class="frame">${corner.repeat(4)}</i>`;
function seal(sym){
 let rays='';
 for(let i=0;i<16;i++)rays+=`<path transform="rotate(${i*22.5} 60 60)" d="M60 19L${i%2?'57 15 60 8 63 15':'55 12 60 0 65 12'}Z M60 25V10"/>`;
 return `<div class="seal"><svg viewBox="0 0 120 120" stroke="currentColor" fill="none"><circle cx="60" cy="60" r="36"/><circle cx="60" cy="60" r="40"/>${rays}</svg>${icon(sym)}</div>`
}
function landscape(canvas,mini=false){
 const ctx=canvas.getContext('2d'),W=canvas.width=mini?620:2100,H=canvas.height=mini?350:1100;
 let seed=341;const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const fill=c=>ctx.fillStyle=c,rect=(x,y,w,h,c)=>{fill(c);ctx.fillRect(x,y,w,h)};
 function gradient(a,b,c,d,colors){let g=ctx.createLinearGradient(a,b,c,d);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
 function glow(x,y,R,col){let g=ctx.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');rect(x-R,y-R,2*R,2*R,g)}
 function poly(p,c){fill(c);ctx.beginPath();for(let [x,y] of p)ctx.lineTo(x,y);ctx.closePath();ctx.fill()}
 function pine(x,y,h,c){
  let w=h*(.105+.09*r());rect(x-h*.008,y-h,h*.016,h,c);
  for(let s of [-1,1]){
   let pts=[[x,y-h]];
   for(let j=.04;j<.98;j+=.014+r()*.028){
    let b=w*(.03+j)*s*(.35+r()*.9);
    pts.push([x+b*.4,y-h*(1-j)-h*.032],[x+b,y-h*(1-j)+Math.abs(b)*.42],[x+b*.55,y-h*(1-j)+r()*h*.036],[x+b*.17,y-h*(1-j)])
   }pts.push([x,y]);poly(pts,c)
  }
 }
 rect(0,0,W,H,gradient(0,0,0,H,mini?['#17323b','#a99770','#3c6660','#0a1a21']:['#071821','#26515b','#91aaa0','#23434b','#07131c']));
 let mx=W*(mini?.69:.38),my=H*(mini?.30:.31);
 glow(mx,my,W*.36,'#ffecaa50');glow(mx,my,W*.12,'#ffe6ac6a');
 if(mini){ctx.beginPath();ctx.arc(mx,my,28,0,Math.PI*2);fill('#fff1bd');ctx.fill()}
 for(let i=0;i<450;i++)rect(r()*W,r()*H*.46,r()*2,r()*2,'#fff2c079');
 for(let j=0;j<45;j++){let x=r()*W,y=r()*H*.46;ctx.save();ctx.translate(x,y);ctx.scale(1,.045+r()*.13);glow(0,0,W*r()*.25,'#e7f6ef14');ctx.restore()}
 function ridge(x,y,X,Y,rough,pts){if(X-x<2){pts.push([x,y]);return}let m=(x+X)/2,k=(y+Y)/2+(r()-.5)*rough;ridge(x,y,m,k,rough*.57,pts);ridge(m,k,X,Y,rough*.57,pts)}
 for(let j=0;j<4;j++){
 let line=[],base=mini?.37+j*.126:.35+j*.119;
 let cy=H*base;
 for(let x=0;x<W;x+=W/10){let v=H*(base+(r()-.5)*.27+.07*Math.cos(x/W*12));ridge(x,cy,x+W/10,v,H*.15,line);cy=v}
 let c=['#54737a','#34565e','#183e48','#0e2c36'][j];
 poly([...line,[W,H],[0,H]],c);
 if(j<2)for(let i=1;i<line.length;i+=3){
 let [x,y]=line[i],[a,b]=line[i-1];if(y<b)poly([[x,y],[a,b],[x-r()*W*.05,y+r()*H*.1]],'#f9f3ce25')}
 if(j>0)for(let [x,y] of line)if(r()<.24)pine(x,y+4,H*(r()*.05+.012)*j/2,c);
 rect(0,0,W,H,gradient(0,H*(base-.07),0,H*(base+.2),['#b4d5cd00','#b4d5cd3e','#b4d5cd88']))
 }
 for(let j=0;j<4;j++){
 let c=['#21444a','#123139','#09222c','#04151f'][j];
 for(let i=0;i<(mini?45:190);i++){
 let x=r()*W,edge=Math.pow(Math.abs(2*x/W-1),2),y=H*(.79+j*.11-.28*edge+.055*Math.sin(17*x/W));let h=H*(.05+r()*.19+edge*r()*.53);
 pine(x,y,h,c);rect(x-4,y-5,8,H,c)
 }
 if(!mini)for(let i=0;i<16;i++){ctx.save();ctx.translate(W*r(),H*(.52+.38*r()));ctx.scale(1,.17);glow(0,0,200+r()*500,'#9dc7c013');ctx.restore()}
 }
 rect(0,0,W,H,gradient(0,0,W,0,['#02111bcc','#02111b16','#07162438','#06152016','#02111bcc']));
 rect(0,0,W,H,gradient(0,0,0,H,mini?['#04111900','#06121c00','#06121cf0']:['#04101997','#04172022','#03132166','#03111bce']));
 if(!mini)for(let i=0;i<185;i++){let x=r()*W,y=r()*H,v=r()**3;glow(x,y,2+v*14,'#ffb32f35');rect(x,y,.7+v*2,.7+v*2,'#ffdc83ba')}
 let im=ctx.getImageData(0,0,W,H),a=im.data;for(let i=0;i<a.length;i+=4){let n=r()*8-4;a[i]+=n;a[i+1]+=n;a[i+2]+=n}ctx.putImageData(im,0,0)
}
