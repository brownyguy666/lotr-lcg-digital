function table(n=4,first=0,sc=0,easy=true){
 const c=config2(sc,first,[trios[4],trios[5],[3,5,7],[2,8,10]].slice(0,n));c.easy=easy;init2(c);
 S.setting=false;S.stage=[];S.enc=[];S.players.forEach(x=>x.hand=[]);S.team.forEach(x=>x.r=4);S.phase=1;return c
}
for(let n of [2,3,4]){
 for(let sc of [0,1,2])for(let easy of [false,true])test(n+' seats + setup '+sc+' '+easy,()=>{
 const cfg=table(n,n-1,sc,easy);init2(cfg);
 eq(S.enc.length,(easy?[27,32,26]:[36,47,37])[sc]);
 if(sc)S.enc=Array.from({length:12},()=>card(90));
 let it=coop.game(cfg),step=it.next();if(sc)S.enc=Array.from({length:12},()=>card(90));
 for(let p of coop.order()){eq(step.value.p,p);eq(s(p).hand.length,6);eq(s(p).deck.length,44);step=it.next(0)}
 eq(step.value.p,n-1);eq(S.players.every(s=>s.hand.length===7),true);eq(heroes().every(h=>h.r===1+Number(easy)),true);
 if(!sc){eq(S.stage.map(x=>x.i),[87,90]);eq(S.enc.length,easy?25:34)}
 if(sc===1)eq(S.stage.length,n);
 if(sc===2){eq(S.stage.filter(objective).length,3);eq(heroes().length,n*3-1);eq(S.prison.r,+easy)}
 });
 test(n+' active at each stage',()=>{
 table(n);S.players.forEach(s=>s.threat=0);S.phase=2;S.enc=Array.from({length:20},()=>card(90));
 run(quest2());eq(S.stage.length,n);S.stage=[];S.q=123;run(quest2());eq(S.stage.length,n+1);
 S.stage=[];S.enc=Array.from({length:20},()=>card(87));S.progress=16;run(advance());eq(S.stage.length,n*2);
 run(quest2());eq(S.stage.length,n*2)
 });
 test(n+' orc guards',()=>{table(n);S.q=127;run(quest2());eq(S.fight.length,n);eq(S.fight.map(c=>c.ctrl),coop.order());eq(S.players.every(a=>a.deck.length===43),true)});
 test(n+' eowyn limits',()=>{table(n);let h=hero(6);for(let j of coop.order()){s(j).hand.push(piece(72,j),piece(72,j));eq(abilities2(j).includes(h),true);run(ability2(j,h));eq(abilities2(j).includes(h),false)}eq(wp(h),4+n)});
 test(n+' engagement, shadows',()=>{table(n,n-1);for(let i=0;i<n*2;i++)enemy(87);
 run(encounter2(),Array(n).fill(pass));eq(S.fight.map(c=>c.ctrl),coop.order().concat(coop.order()));
 S.fight=[];for(let p of coop.order()){enemy(80,p);enemy(93,p)}
 S.enc=Array.from({length:2*n},(_,i)=>card(90+i%2));
 for(let p of coop.order())s(p).hand=[piece(48,p)];S.phase=5;run(combat2(),[],'Sebelum serangan');
 for(let p of coop.order())eq(coop.foes(p).map(e=>e.sh[0].i),[91,90]);
 });
}
test('passing, elimination, Mendor',()=>{
 table(4,2);let m=put(131,2);let e=enemy(87,2);e.d=1;
 eq(coop.order(),[2,3,0,1]);threat2(2,100,'tes');eq(coop.order(),[3,0,1]);eq(m.ctrl,3);eq(s(2).deck.length,0);eq(s(2).threat,50);eq(e.d,1);eq(S.stage.includes(e),true);
 run(refresh2());eq(S.first,0);eq(m.ctrl,0);threat2(1,100,'tes');run(refresh2());eq(S.first,3);eq(coop.order(),[3,0]);S.enc=[90,91,87].map(card);run(quest2());eq(S.enc.length,1)
});
test('transfer to chosen seat',()=>{
 table(4,1);let c=put(57,0);let a=piece(35,2);run(attach2(c,a));let x=s(3).threat;run(ability2(0,c),[2]);eq([c.ctrl,a.ctrl,c.owner,a.owner],[3,3,0,2]);eq(s(3).threat,x+3);eq(abilities2(3).includes(c),false);run(leave2(c));eq(s(0).bin.includes(c),true);eq(s(2).bin.includes(a),true)
});
test('Sentinel can pass to next, original defending player',()=>{
 table();let e=enemy(87,3),a=put(43,2);e.sh=[card(75)];let x=s(3).threat,y=s(2).threat;run(defend(3,e),[pass,pass,get(43),pass]);eq(s(3).threat,x+4);eq(s(2).threat,y);eq(hero(0).t,false);eq(s(2).bin.includes(a),true)
});
test('multiple Ranged support, enemy engaged with third player',()=>{
 table();let e=enemy(93,3),a=put(44,0),b=put(16,2);run(attackTurn(1),[get(93),get(4),0,get(44),0,get(16),0,pass]);eq([a.t,b.t,hero(4).t],[true,true,true]);eq(e.d,atk(a)+atk(b)+atk(hero(4))-def(e));eq(hero(2).t,false)
});
test('active planning and consecutive passes',()=>{
 table(4,3);S.cfg.detail=true;let g=actions('A','B','Lewati',1,true);
 for(let p of coop.order())s(p).hand=[piece(72,p),piece(72,p)];
 let a=g.next().value;eq(a.p,3);eq(a.plan,false);eq(a.opts.some(o=>o.c?.i===72),false);
 a=g.next(0).value;eq(a.p,0);a=g.next(0).value;eq(a.p,1);eq(a.plan,true);
 a=g.next(get(6)(a)).value;a=g.next(0).value;eq(a.p,2);
 for(let p of [3,0,1]){a=g.next(0).value;eq(a.p,p)}eq(g.next(0).done,true)
});
test('team limit and put into play',()=>{
 table();S.q=125;cast2(15,3);eq(!!coop.reason(2,card(15),true),true);
 s(0).hand.push(piece(15,0));cast2(24,0,[get(15)]);eq(allies().length,2)
});
test('Wounds determine campaign prisoner',()=>{
 let cfg=table();cfg.camp={items:[],fallen:[],log:[],penalty:0};S.sc=1;hero(10).d=2;S.end={win:true};let camp=coop.summary();eq(camp.prison,10);
 let c={...cfg,camp,sc:2};init2(c);S.enc=[90,90,90].map(card);run(opening(c));eq(S.prison.i,10);eq(S.mendor.i,131);eq(S.stage.filter(o=>o.guard).length,3)
});
console.log({tests,checks});
