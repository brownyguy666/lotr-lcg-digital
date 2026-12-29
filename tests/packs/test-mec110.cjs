'use strict';
const assert = require('node:assert/strict');

const { loadDataset, readEngineSource, loadEngineV2, readClientFile } = require('../harness.cjs');
const data = loadDataset({ fresh: true });
const engineSrc = readEngineSource();
const expSrc = readClientFile('views/expansions.js');
const EngineV2 = loadEngineV2();

const env = new Function('data', engineSrc + `
  return {
    C, scenarios, START_QUEST, starterDecks, allHeroIds, validateHeroes, presetFor,
    game, coop, init, setup, card, by, pull,
    setupRoster, buildDeck, deckStatus, verifyDeck,
    match, trait, ranged, sentinel, restricted, restrictedSlots, isTrap, noExhaustQuest,
    singleHeroPool, canSpendSphere, spendSphere, outlandsFourSpheres, threatOf,
    effectiveCost, wp, atk, def, hp, life, risk, will, danger,
    use, ability, abilities, attach, detach, millCard, reveal, revealed,
    get S() { return S }, set S(v) { S = v }
  };
`)(data);

const { C, starterDecks, coop } = env;

function runGen(gen, decide = () => 0, maxSteps = 140) {
  try {
    let r = gen.next(), steps = 0;
    while (!r.done && steps++ < maxSteps) {
      const k = decide(r.value, env.S, steps);
      if (k === 'STOP') return r;
      r = gen.next(k);
    }
    return r;
  } catch (e) {
    if (e && typeof e === 'object' && 'win' in e) return { done: true, value: e };
    throw e;
  }
}

// ============================================================================
// 1. Content Dataset, 75 Cards (#753..#827), & 2 Official Starter Decks
// ============================================================================
assert.ok(C.length >= 828, 'Dataset must have at least 828 cards (753 prior + 75 MEC110)');
const mec110Cards = C.filter(c => c.pack === 'mec110');
assert.equal(mec110Cards.length, 75, 'MEC110 must have 75 unique cards (#753..#827)');
assert.equal(mec110Cards.filter(c => c.type === 'Hero').length, 8, 'MEC110 has 8 Heroes');
assert.equal(mec110Cards.filter(c => c.type === 'Ally').length, 27, 'MEC110 has 27 Allies');
assert.equal(mec110Cards.filter(c => c.type === 'Attachment').length, 19, 'MEC110 has 19 Attachments');
assert.equal(mec110Cards.filter(c => c.type === 'Event').length, 21, 'MEC110 has 21 Events');

const heroPool = env.allHeroIds();
for (let hid = 753; hid <= 760; hid++) {
  assert.ok(heroPool.includes(hid), `MEC110 Hero #${hid} (${C[hid].name}) must be in allHeroIds()`);
}

// Duplicate hero uniqueness validation (Core Denethor #9 vs MEC110 Denethor #753; MEC105 Imrahil #247 vs MEC110 Imrahil #756)
assert.throws(
  () => env.validateHeroes([9, 753, 0]),
  /berbeda/,
  'Cannot combine Core Lore Denethor (#9) and MEC110 Leadership Denethor (#753)'
);
assert.throws(
  () => env.validateHeroes([247, 756, 0]),
  /berbeda/,
  'Cannot combine MEC105 Leadership Prince Imrahil (#247) and MEC110 Tactics Prince Imrahil (#756)'
);

// Limit 1 per deck validation on Justice Shall Be Done (#826)
assert.equal(C[826].copies, 1, 'Justice Shall Be Done (#826) must have copies=1 (Limit 1 per deck)');
assert.equal(C[826].victory_points, 1, 'Justice Shall Be Done (#826) has Victory 1');

// Validate both official MEC110 50-card Starter Decks from Rulebook p.2
assert.ok(starterDecks.length >= 10, 'Total starter decks must be at least 10');
const stewardStarter = starterDecks.find(d => d.name === 'Ruling Steward');
const elfFriendStarter = starterDecks.find(d => d.name === 'Elf-friend');
assert.ok(stewardStarter && elfFriendStarter, 'Both Ruling Steward and Elf-friend starter decks exist');
assert.deepEqual(stewardStarter.heroes, [753, 0, 11]);
assert.deepEqual(elfFriendStarter.heroes, [757, 3, 6]);
assert.equal(stewardStarter.list.length, 50, 'Ruling Steward has 50 cards');
assert.equal(elfFriendStarter.list.length, 50, 'Elf-friend has 50 cards');

for (const sd of [stewardStarter, elfFriendStarter]) {
  const st = env.deckStatus(sd.heroes, sd.list);
  assert.equal(st.ready, true, `${sd.name} is ready`);
  assert.equal(st.starter, true, `${sd.name} recognized as official starter`);
  assert.equal(st.outside.length, 0, `${sd.name} has 0 outside-sphere cards`);
  env.verifyDeck(sd.heroes, sd.list);
  assert.deepEqual(env.buildDeck(sd.heroes, 0, 'preset'), sd.list);
}

// Auto-deckbuilder works cleanly for pure MEC110 hero trios across spheres
const autoDeck = env.buildDeck([754, 756, 758], 0, 'auto');
assert.equal(autoDeck.length, 50);
env.verifyDeck([754, 756, 758], autoDeck);

// ============================================================================
// 2. Engine V2 Catalog & 5-Layer Projection Parity for MEC110 Continuous Rules
// ============================================================================
{
  const bundle = EngineV2.createFullCatalogRegistry(data);
  assert.equal(bundle.registry.size, data.cards.length, 'Engine V2 hydrates all 828+ cards');

  // Test Elfhelm (#754) + Círdan (#757) + Narya (#823) + Windfola (#800) + Discard-top Noldor Allies + Veteran Sword-elf (#782) + Raiment of War (#784) + Strider (#825)
  const cfg = env.setupRoster({ party: [754, 757, 755], build: 'auto', sc: 0, easy: true, seed: 42 });
  env.init(cfg);
  env.S.setting = false;

  const elfhelm = env.S.team.find(env.by(754));
  const cirdan = env.S.team.find(env.by(757));
  const naasiyah = env.S.team.find(env.by(755));

  // Attach Narya (#823 -> grants Leadership sphere) + Windfola (#800 -> Mount, +1 WP) to Círdan (Spirit, base 4/2/2/4)
  cirdan.a.push(env.card(823), env.card(800));
  assert.equal(env.match(cirdan, 'Leadership'), true, 'Narya grants Leadership sphere icon to Círdan');
  // Círdan now has Spirit AND Leadership + attached Mount -> Elfhelm gives +1 WP AND +1 DEF, Windfola gives +1 WP => WP = 6, DEF = 3!
  assert.equal(env.wp(cirdan), 6, 'Círdan WP = 4 base + 1 Windfola + 1 Elfhelm (Spirit Mount)');
  assert.equal(env.def(cirdan), 3, 'Círdan DEF = 2 base + 1 Elfhelm (Leadership via Narya + Mount)');

  // Attach Raiment of War (#784 -> counts as 2 Restricted, +1 ATK/+1 DEF/+2 HP) + In Service of the Steward (#768 -> Gondor trait) to Na'asiyah
  naasiyah.a.push(env.card(784), env.card(768));
  assert.equal(env.restrictedSlots(naasiyah), 2, 'Raiment of War occupies 2 Restricted slots');
  assert.equal(env.trait(naasiyah, 'Gondor'), true, 'In Service of the Steward grants Gondor trait');
  assert.equal(env.atk(naasiyah), 3, 'Na’asiyah ATK = 2 + 1 Raiment of War');
  assert.equal(env.def(naasiyah), 3, 'Na’asiyah DEF = 2 + 1 Raiment of War');
  assert.equal(env.hp(naasiyah), 6, 'Na’asiyah HP = 4 + 2 Raiment of War');

  // Noldor discard-top allies & Veteran Sword-elf (#782)
  const warden = env.card(765);
  const seaWatcher = env.card(780);
  const sailor = env.card(794);
  const swordElf = env.card(782);
  sailor.q = true;
  env.S.team.push(warden, seaWatcher, sailor, swordElf);

  // Put 2 copies of Veteran Sword-elf (#782) in discard, topped by an Attachment (#766)
  env.S.bin.push(env.card(782), env.card(782), env.card(766));
  assert.equal(env.atk(swordElf), 3, 'Veteran Sword-elf gets +2 ATK for 2 copies in discard');
  assert.equal(env.def(swordElf), 3, 'Veteran Sword-elf gets +2 DEF for 2 copies in discard');
  assert.equal(env.def(warden), 3, 'Warden of the Havens gets +2 DEF while top discard is Attachment');
  assert.equal(env.sentinel(warden), true, 'Warden of the Havens gains Sentinel while top discard is Attachment');

  // Verify live -> V2 5-Layer Projection matches every single calculated stat, sphere, trait, and keyword!
  const proj = EngineV2.projectLiveTableToV2(env.S, { dataset: data });
  assert.ok(proj, 'V2 projection succeeds');
  const effCirdan = EngineV2.getEffectiveCard(proj.state, proj.catalog.registry, proj.entityIdByUid.get(cirdan.u));
  assert.equal(effCirdan.willpower, 6, 'V2 Círdan WP = 6');
  assert.equal(effCirdan.defense, 3, 'V2 Círdan DEF = 3');
  assert.ok(effCirdan.spheres.includes('Leadership'), 'V2 Círdan gains Leadership sphere');

  const effNaasiyah = EngineV2.getEffectiveCard(proj.state, proj.catalog.registry, proj.entityIdByUid.get(naasiyah.u));
  assert.ok(effNaasiyah.traits.includes('Gondor'), 'V2 Na’asiyah gains Gondor trait');
  assert.equal(effNaasiyah.attack, 3);
  assert.equal(effNaasiyah.defense, 3);
  assert.equal(effNaasiyah.hitPoints, 6);

  const effWarden = EngineV2.getEffectiveCard(proj.state, proj.catalog.registry, proj.entityIdByUid.get(warden.u));
  assert.equal(effWarden.defense, 3, 'V2 Warden DEF = 3');
  assert.ok(effWarden.keywords.includes('Sentinel'), 'V2 Warden gains Sentinel');

  const effSwordElf = EngineV2.getEffectiveCard(proj.state, proj.catalog.registry, proj.entityIdByUid.get(swordElf.u));
  assert.equal(effSwordElf.attack, 3, 'V2 Veteran Sword-elf ATK = 3');
  assert.equal(effSwordElf.defense, 3, 'V2 Veteran Sword-elf DEF = 3');

  // Now top discard with Ally (#761) -> Mithlond Sea-watcher (#780) activates!
  env.S.bin.push(env.card(761));
  assert.equal(env.atk(seaWatcher), 3, 'Mithlond Sea-watcher gets +2 ATK while top discard is Ally');
  assert.equal(env.ranged(seaWatcher), true, 'Mithlond Sea-watcher gains Ranged while top discard is Ally');

  // Top discard with Event (#773) -> Sailor of Lune (#794) gets +1 WP & damage immunity while questing!
  env.S.bin.push(env.card(773));
  assert.equal(env.wp(sailor), 2, 'Sailor of Lune gets +1 WP while top discard is Event');
  const proj2 = EngineV2.projectLiveTableToV2(env.S, { dataset: data });
  const effSailor = EngineV2.getEffectiveCard(proj2.state, proj2.catalog.registry, proj2.entityIdByUid.get(sailor.u));
  assert.equal(effSailor.willpower, 2, 'V2 Sailor WP = 2');
  assert.ok(effSailor.restrictions.has('CANNOT_TAKE_DAMAGE'), 'V2 Sailor cannot be damaged while questing');
}

// ============================================================================
// 3. Interactive Hero & Player Card Synergies (Solo Headless)
// ============================================================================
{
  // A) Denethor (#753) Setup +2 resources, transfer to Gondor hero, Knight of the White Tower (#764) single-hero payment, Master Ironsmith (#779) free Armor attachment
  const cfg = env.setupRoster({ party: [753, 3, 0], build: 'auto', sc: 0, easy: false, seed: 77 });
  env.init(cfg);
  env.S.setting = false;
  env.S.phase = 1;
  const den = env.S.team.find(env.by(753));
  const gimli = env.S.team.find(env.by(3));
  const aragorn = env.S.team.find(env.by(0));
  assert.equal(den.r, 2, 'Denethor starts with +2 resources at Setup');

  // Denethor Action: move 1 resource to Aragorn (Gondor? Wait: attach Steward/In Service of the Steward #768 to Aragorn so Aragorn has Gondor trait!)
  aragorn.a.push(env.card(768));
  runGen(env.ability(den), () => 0);
  assert.equal(den.r, 1, 'Denethor spent 1 resource');
  assert.equal(aragorn.r, 1, 'Aragorn gained 1 resource via Denethor Action');
  assert.equal(den.used, true, 'Denethor Action is limit once per round');

  // Knight of the White Tower (#764, cost 4): 2+2 split across Denethor & Aragorn must NOT satisfy singleHeroPool!
  den.r = 2; aragorn.r = 2;
  const knight = env.card(764);
  env.S.hand = [knight];
  assert.equal(env.singleHeroPool(knight).length, 0, 'Split 2+2 resources cannot pay for Knight of the White Tower');
  den.r = 4;
  assert.equal(env.singleHeroPool(knight).length, 1, 'Single hero with 4 resources can pay for Knight of the White Tower');
  runGen(env.use(knight), () => 0);
  assert.ok(env.S.team.includes(knight), 'Knight of the White Tower entered play');
  assert.equal(den.r, 0, 'Paid all 4 resources from Denethor');

  // Master Ironsmith (#779, cost 3 Tactics) paid from Gimli -> attaches Citadel Plate (#54) from discard to Gimli for free!
  gimli.r = 3;
  const ironsmith = env.card(779);
  const plate = env.card(54);
  env.S.hand = [ironsmith];
  env.S.bin = [plate];
  runGen(env.use(ironsmith), () => 0);
  assert.ok(env.S.team.includes(ironsmith), 'Master Ironsmith entered play');
  assert.ok(gimli.a.includes(plate), 'Master Ironsmith attached Citadel Plate from discard to Gimli for free');
  assert.equal(env.hp(gimli), 9, 'Gimli HP increased from 5 to 9');
}

{
  // B) Na'asiyah (#755) ally-payment restriction, Glorfindel (#791) play from discard, Argalad (#759) staging enemy -X Threat & 1 damage, Entangling Nets (#812) Trap, & The Houses of Healing (#820) Healer discount revival
  const cfg = env.setupRoster({ party: [755, 757, 759], build: 'auto', sc: 0, easy: false, seed: 99 });
  env.init(cfg);
  env.S.setting = false;
  env.S.phase = 1;
  const naas = env.S.team.find(env.by(755));
  const cirdan = env.S.team.find(env.by(757));
  const argalad = env.S.team.find(env.by(759));

  const tacAlly = env.card(780); // Mithlond Sea-watcher (Tactics Ally)
  const tacEvent = env.card(48); // Feint (Tactics Event)
  assert.equal(env.match(naas, 'Tactics', tacAlly), false, 'Na’asiyah resources cannot pay for Allies');
  assert.equal(env.match(naas, 'Tactics', tacEvent), true, 'Na’asiyah resources CAN pay for Tactics Events');

  // Play Glorfindel (#791, cost 5 Spirit) directly from discard pile!
  cirdan.r = 5;
  const gfAlly = env.card(791);
  env.S.bin = [gfAlly];
  assert.ok(env.abilities().includes(gfAlly), 'Glorfindel in discard pile appears in available abilities during Planning');
  runGen(env.ability(gfAlly), () => 0);
  assert.ok(env.S.team.includes(gfAlly), 'Glorfindel entered play directly from discard pile');

  // Argalad (#759, 2 ATK) reduces Threat of a 2-Threat staging enemy (Forest Spider #87, Threat 2) to 0 and deals 1 damage!
  const spider = env.S.stage.find(env.by(87));
  assert.ok(spider, 'Forest Spider in staging area');
  runGen(env.ability(argalad), () => 0);
  assert.equal(env.risk(spider), 0, 'Argalad reduced Forest Spider Threat to 0');
  assert.equal(spider.d, 1, 'Argalad dealt 1 damage because Threat reached 0');

  // Play Entangling Nets (#812) -> sits in staging area -> next enemy revealed attaches it & gets -2 ATK / -2 DEF!
  argalad.t = false; argalad.r = 1;
  const nets = env.card(812);
  env.S.hand = [nets];
  runGen(env.use(nets), () => 0);
  assert.ok(env.S.stage.includes(nets), 'Entangling Nets waits in staging area');
  const newEnemy = env.card(87); // Forest Spider (base 2 ATK, 1 DEF)
  runGen(env.revealed(newEnemy, null), () => 0);
  assert.ok(newEnemy.a.includes(nets), 'Entangling Nets attached automatically to newly entered enemy');
  assert.equal(env.atk(newEnemy), 0, 'Entangling Nets reduces enemy ATK by 2 (min 0)');
  assert.equal(env.def(newEnemy), 0, 'Entangling Nets reduces enemy DEF by 2 (min 0)');

  // The Houses of Healing (#820, cost 5 Lore): exhaust 2 Healers (Ioreth #808 + Imladris Caregiver #807) -> reduces cost to 3, revives fallen Na'asiyah with 1 damage!
  env.pull(env.S.team, naas);
  env.S.dead.push(naas);
  const ioreth = env.card(808), caregiver = env.card(807), houses = env.card(820);
  env.S.team.push(ioreth, caregiver);
  argalad.r = 3;
  env.S.hand = [houses];
  runGen(env.use(houses), () => 0);
  assert.ok(env.S.team.includes(naas), 'The Houses of Healing revived fallen Na’asiyah into play');
  assert.equal(naas.d, 1, 'Revived hero enters play with 1 damage token');
  assert.equal(ioreth.t && caregiver.t, true, 'Both Healers exhausted to reduce cost by 2');
  assert.equal(argalad.r, 0, 'Remaining 3 Lore resources paid');
}

// ============================================================================
// 4. Both Official Starter Decks & 2-Seat Co-op (Ruling Steward + Elf-friend)
// ============================================================================
{
  // Solo multi-step playtest of Elf-friend (Círdan #757 Forced draw+discard triggers in Resource Phase!)
  const cfg = env.setupRoster({ party: [...elfFriendStarter.heroes], build: 'preset', sc: 0, easy: true, seed: 2026 });
  const g = env.game(cfg);
  let p = g.next().value;
  assert.equal(p.mode, 'start');
  p = g.next(0).value; // keep hand -> Resource Phase draws 2 (Círdan +1) -> Círdan Forced discard prompt!
  assert.equal(p.title, 'Círdan the Shipwright', 'Círdan triggers Forced discard of 1 drawn card in Resource Phase');
  p = g.next(0).value; // discard first drawn card -> enters Planning with 7 cards in hand & 1 in discard!
  assert.equal(env.S.hand.length, 7, 'Hand has 7 cards (6 setup + 2 drawn - 1 discarded)');
  assert.equal(env.S.bin.length, 1, '1 card discarded by Círdan');
}

{
  // 2-Player Cooperative game pairing Ruling Steward (P1) + Elf-friend (P2), plus Justice Shall Be Done (#826) single-seat sacrifice!
  const coCfg = {
    id: 'test-mec110-coop',
    sc: 0,
    first: 0,
    easy: true,
    seed: 31415,
    seats: [
      { ids: [...stewardStarter.heroes], list: [...stewardStarter.list] },
      { ids: [...elfFriendStarter.heroes], list: [...elfFriendStarter.list] },
    ],
  };
  const cg = coop.game(coCfg);
  // Advance cleanly through setup & Round 1 into Round 2
  runGen(cg, (prompt, state) => {
    if (state.round >= 2 && state.phase === 1) return 'STOP';
    const passIdx = prompt?.opts?.findIndex(o => o.v === null) ?? -1;
    return passIdx >= 0 ? passIdx : 0;
  }, 160);
  assert.equal(env.S.round, 2, 'Ruling Steward + Elf-friend 2P Co-op advances cleanly to Round 2');
  assert.equal(env.S.players[0].out, undefined);
  assert.equal(env.S.players[1].out, undefined);

  // Test Justice Shall Be Done (#826) in 2P Co-op: P1 gains +3 cards & +3 resources per hero, then P1 is eliminated at end of round while P2 survives!
  const justice = Object.assign(env.card(826), { owner: 0, ctrl: 0 });
  env.S.players[0].hand.push(justice);
  const p0Hero = env.S.team.find(h => h.ctrl === 0 && h.type === 'Hero');
  assert.ok(p0Hero, 'Seat 0 has surviving heroes in Round 2');
  const beforeRes = p0Hero.r;
  runGen(coop.test.use2(0, justice), () => 0);
  assert.equal(p0Hero.r, beforeRes + 3, 'Justice Shall Be Done gives +3 resources to each controlled hero');
  assert.ok(env.S.victory.some(env.by(826)), 'Justice Shall Be Done added to Victory Display');
  runGen(coop.test.refresh2(), () => 0);
  assert.equal(env.S.players[0].out, true, 'Seat 0 is eliminated at end of round after Justice Shall Be Done');
  assert.ok(!env.S.players[1].out, 'Seat 1 remains alive to finish the scenario');
}

// Check expansions.js catalog marks MEC110 as installed with 75 uniqueCards & 8 heroes
assert.match(expSrc, /id:\s*'mec110'[\s\S]*?status:\s*'installed'[\s\S]*?heroes:\s*8,\s*scenarios:\s*0,\s*uniqueCards:\s*75/);

console.log('Lulus · MEC110 Dream-chaser Hero Expansion (75 Kartu #753–#827, 8 Hero, 2 Dek Starter, V2 5-Lapis, Solo & Co-op) terverifikasi penuh!');
