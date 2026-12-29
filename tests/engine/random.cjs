const fs=require('fs'),{loadDataset,readEngineSource}=require('../harness.cjs'),data=loadDataset(),assert=require('assert/strict');
new Function('data','assert','fs',readEngineSource()+`
let ngames=0,total=0,won=0,visited=new Set();
for(let count of [3,4,2])for(let n=1;n<=Number(process.argv[2]||40);n++)for(let sc=0;sc<3;sc++){
 let seed=n*314,random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 let ids=Array.from({length:12},(_,i)=>i).sort(()=>random()-.5);
 let cfg={seed:n*91337,sc,easy:!!(n%2),first:Math.floor(n/2)%count,detail:n%4<2,camp:n%3===0?{items:[],support:sc>0,burden:sc?135+n%2:null}:null,seats:Array.from({length:count},(_,i)=>ids.slice(i*3,i*3+3)).map(a=>({ids:a,list:buildDeck(a,sc)}))};
 let it=coop.game(cfg),r=it.next(),hist=[],p;
 try{
 while(!r.done&&hist.length<4000){
 p=r.value;let a=p.opts,k=Math.floor(random()*a.length);
 visited.add(S.q);
 if(p.mode==='select')k=a.findIndex(o=>o.c&&!p.sel.includes(o.c)&&random()<.65);
 if(p.mode==='action'&&random()<.37)k=0;
 if(k<0)k=0;
 assert(coop.live(p.p));hist.push(k);r=it.next(k);
 let all=[...board(),...gear(),...S.enc,...S.ed,...S.victory,...S.players.flatMap(s=>[...s.hand,...s.bin,...s.deck,...s.dead,...s.iron]),...enemies().flatMap(e=>e.sh)];
 assert.equal(all.length,new Set(all).size,'duplicate');assert(heroes().every(h=>h.r>=0));
 }
 assert(r.done,'Too many actions');if(S.end.win)won++;
 if(n<12){let prev=JSON.stringify(S);it=coop.game(cfg);it.next();for(let k of hist)it.next(k);assert(prev===JSON.stringify(S),'Replay failed')}
 ngames++;total+=hist.length
 }catch(e){console.log(count,cfg.seed,cfg.sc,p.title,p.opts.map(x=>x.label),S.log.slice(-4));throw e}
}
console.log({ngames,total,won,visited})
`)(data,assert,fs)
