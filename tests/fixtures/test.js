
let tests=0,checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const {init2,opening,enter2,leave2,use2,ability2,attack2,attackTurn,defend,shadow2,encounter2,reveal2,travel2,advance,phase2,quest2,combat2,refresh2,threat2,abilities2,engage2,piece,attach2,draw2,actions,progress2,hurt2}=coop.test;
function config2(sc=0,first=0,ids=[trios[4],trios[5]]){return {sc,first,seed:3341,easy:true,seats:ids.map(a=>({ids:a,list:buildDeck(a,sc)}))}}
function run(g,keys=[],stop){let x=g.next(),n=0;while(!x.done&&n++<200){
 let v=x.value;if(v.title===stop)return v;
 let a=keys.shift()??0,k=typeof a==='function'?a(v):a;if(k<0||!v.opts[k])throw Error(v.title+' invalid '+k);
 x=g.next(k)
 }assert(x.done);return x.value}
const get=(i,p)=>v=>v.opts.findIndex(o=>o.c?.i===i&&(p==null||o.c.ctrl===p)),pass=v=>v.opts.findIndex(o=>o.v===null);
const put=(i,p)=>{let c=piece(i,p);S.team.push(c);return c},s=coop.seat,enemy=(i,p)=>{let c=card(i);if(p==null)S.stage.push(c);else{S.fight.push(c);c.ctrl=p}return c},
 cast2=(i,p=0,choices=[])=>{let c=piece(i,p);s(p).hand.push(c);run(use2(p,c),choices);return c},hero=i=>S.team.find(by(i));
function test(title,fn){
 init2(config2());S.setting=false;S.stage=[];S.enc=[];S.players.forEach(x=>x.hand=[]);S.team.forEach(x=>x.r=7);S.phase=1;
 try{fn();tests++}catch(e){console.error(title,S.log.slice(-2));throw e}
}
test('setup',()=>{
 let cfg=config2(0,1);let g=coop.game(cfg),v=g.next().value;eq(v.p,1);eq(s(0).hand.length,6);eq(s(1).hand.length,6);eq(s(1).threat,27);eq(s(0).threat,29);
 let a=s(0).hand.slice();eq(g.next(1).value.p,1);eq(g.next(0).value.p,0);eq(s(0).hand,a);
 eq(g.next(0).value.p,1);eq(s(0).hand.length,7);eq(s(1).hand.length,7);eq(hero(0).r,2);eq(g.next(0).value.p,0);
 eq(S.stage.map(c=>c.i),[87,90]);assert.throws(()=>init2(config2(0,0,[trios[0],trios[0]])))
});
test('no pooling',()=>{coop.ownH(0).forEach(h=>h.r=0);eq(!!coop.reason(0,card(72),true),true);eq(coop.reason(1,card(72),true),'')});
test('unique',()=>{put(72,1);eq(!!coop.reason(0,card(72),true),true);eq(!!coop.reason(1,card(72),true),true)});
test('Steward',()=>{let a=cast2(19,0,[get(4),0]);eq([a.ctrl,a.owner],[1,0]);eq(abilities2(1).includes(a),true);run(ability2(1,a));eq(hero(4).r,9);eq(hero(0).r,5);run(leave2(hero(4)));eq(s(0).bin.includes(a),true)});
test('Éowyn',()=>{s(0).hand=[piece(72,0)];s(1).hand=[piece(11,1)];let h=hero(6);for(let j of [0,1]){eq(abilities2(j).includes(h),true);run(ability2(j,h));eq(abilities2(j).includes(h),false)}eq(wp(h),6);run(phase2(3));eq(wp(h),4);run(refresh2());eq(S.first,1);eq(S.round,2)});
test('Beravor',()=>{run(ability2(1,hero(11)),[0]);eq([s(0).hand.length,s(1).hand.length],[2,0]);eq(hero(11).t,true)});
test('Faramir',()=>{run(ability2(0,put(13,0)),[1]);eq(wp(hero(0)),2);eq(wp(hero(4)),2)});
test('Wandering Took',()=>{let h=put(57,0);run(ability2(0,h));eq([h.ctrl,h.owner,s(0).threat,s(1).threat],[1,0,26,30]);eq(abilities2(1).includes(h),false);run(leave2(h));eq(s(0).bin.includes(h),true)});
test('cross-control',()=>{let h=piece(15,1);s(1).bin.push(h);cast2(65,0);eq([h.ctrl,h.owner],[0,1]);run(leave2(h,'hand'));eq(s(1).hand.includes(h),true)});
test('restore hero',()=>{let h=hero(11);run(leave2(h));cast2(68);eq(coop.ownH(1).includes(h),true);eq(s(1).dead.length,0)});
test('ally out',()=>{let h=put(12,1);s(0).hand=[piece(25,0)];run(leave2(h));eq([s(0).hand.length,s(1).hand.length],[0,2])});
test('Son of Arnor',()=>{let e=enemy(87,1);run(enter2(0,piece(14,0)));eq([e.ctrl,atk(e)],[0,3])});
test('deal damage to partner foe',()=>{let e=enemy(87,0);cast2(47,1,[get(4)]);eq(e.d,1);eq(hero(4).t,true)});
test('Feint',()=>{S.phase=5;let e=enemy(93,0);cast2(48,1);run(defend(0,e));eq(hero(0).d,0);eq(e.b.feint,0)});
test('healing',()=>{hero(0).d=2;cast2(36,1);eq(hero(0).d,0)});
test('Sentinel',()=>{let e=enemy(87,1);e.rush=1;run(defend(1,e),[pass,get(0)]);eq([hero(0).t,hero(0).d,hero(11).d],[true,1,0])});
test('Sentinel retaliation',()=>{let a=put(43,1),e=enemy(104,0);run(defend(0,e),[pass,get(43),0]);eq(a.t,true);eq(S.fight.length,0)});
test('Ranged joint',()=>{let e=enemy(93,0);run(attackTurn(0),[get(93),get(0),0,get(4),0]);eq([hero(4).t,hero(0).t,e.d],[true,true,3])});
test('Ranged single',()=>{let e=enemy(87,0);run(attackTurn(1),[get(87),get(4),0]);eq([hero(4).t,e.d],[true,2])});
test('Ranged kill',()=>{let e=enemy(87,0);run(attackTurn(0),[get(87),get(0),0,get(4),0,0]);eq([S.fight.length,S.progress],[0,2])});
test('Theodred order',()=>{S.first=1;let r=run(quest2(),[get(11),0,get(1),0,get(11)],'Hasil misi');eq(r.p,1);eq(hero(11).r,8)});
test('early Theodred',()=>{let r=run(quest2(),[get(1),0],'Théodred');eq(r.opts.some(x=>x.c?.ctrl===1),false)});
test('staging and threat',()=>{S.enc=[card(87),card(90),card(87)];run(quest2());eq([s(0).threat,s(1).threat,S.stage.length,S.enc.length],[32,30,2,1])});
test('Anduin setup',()=>{let cfg=config2(1);init2(cfg);S.enc=[card(87),card(90),card(93),card(94)];run(opening(cfg));eq(S.stage.map(e=>e.i),[87,90,93])});
test('Anduin 2',()=>{S.q=123;S.enc=[90,87,90,87].map(card);run(quest2());eq(S.stage.length,3);run(encounter2(),[pass,pass]);eq(S.fight.length,0)});
test('Anduin 3',()=>{S.q=123;S.progress=16;S.enc=[90,87,90,87,87].map(card);run(advance());eq(S.stage.length,4);eq(S.q,124);run(quest2());eq(S.enc.length,1)});
test('Dol Guldur',()=>{let cfg=config2(2);init2(cfg);S.enc=[90,90,90].map(card);run(opening(cfg));eq(heroes().length,5);eq(S.stage.filter(objective).length,3);S.allyPlayed=true;eq(!!coop.reason(1,card(15),true),true)});
test('engage in order',()=>{enemy(87);enemy(80);run(encounter2(),[pass,pass]);eq(coop.foes(0).length,1);eq(coop.foes(1).length,1)});
test('first player',()=>{S.first=1;enemy(91);run(travel2());eq([s(0).hand.length,s(1).hand.length],[0,2])});
test('web',()=>{enemy(76);run(travel2());eq(tired().map(x=>x.ctrl),[0,1])});
test('Doomed',()=>{S.enc=[card(110)];run(reveal2());eq([s(0).threat,s(1).threat],[30,28])});
test('Massing',()=>{S.enc=[101,87,90].map(card);run(reveal2());eq(S.stage.length,2)});
test('Iron Shackles',()=>{S.first=1;S.enc=[card(112)];run(reveal2());draw2(0,2);draw2(1,2);eq([s(0).hand.length,s(1).hand.length],[2,0])});
test('Shadow defending player',()=>{let e=enemy(87,1);run(shadow2(1,e,[hero(0)],card(75),{extra:0}));eq([s(0).threat,s(1).threat],[29,31])});
test('elimination',()=>{let e=enemy(87,0);e.d=1;threat2(0,22,'test');eq(S.first,1);eq(coop.order(),[1]);eq(S.stage.includes(e),true);eq(e.d,1);S.enc=[90,90].map(card);run(quest2());eq(S.enc.length,1);assert.throws(()=>threat2(1,50,'test'));eq(S.end.win,false)});
test('campaign',()=>{let cfg=config2();cfg.camp={items:[],log:[],fallen:[],penalty:0};init2(cfg);run(opening(cfg));let m=hero(131);eq(m.ctrl,0);m.t=true;run(progress2(8));eq([s(0).hand.length,s(1).hand.length],[7,7]);run(refresh2());eq(m.ctrl,1);S.q=121;S.end={win:true};eq(coop.summary().burden,135)});
console.log({tests,checks})
