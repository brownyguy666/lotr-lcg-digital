// @lotr/client/table3d/board-sync — Pure Read-Only State Mirror (Solo & Co-op Board Framing + Camera Targets)
  function updateCameraTargets() {
    if (!camera) return;
    const vw = window.innerWidth || 1280, vh = window.innerHeight || 800;
    const aspect = vw / Math.max(1, vh);
    const isPortraitMobile = vw <= 900 && aspect < 0.95;
    const wideScale = aspect < 1.35
      ? (isPortraitMobile ? Math.min(1.9, 1.24 / Math.max(0.65, aspect)) : 1.35 / Math.max(0.75, aspect))
      : 1;

    if (!isBoard3D()) {
      // Atmospheric Diorama Camera for Title, Setup, Coop Lobby, and Lock Screen
      if (inHub) {
        targetCamPos.set(2.4, 5.2, 9.6);
        targetCamLook.set(0.8, 0.3, -1.2);
      } else if (duoPlaying && seenBy === null) {
        targetCamPos.set(0, 11.5, 10.5);
        targetCamLook.set(0, 0, -0.5);
      } else {
        targetCamPos.set(0, 7.6, 10.8);
        targetCamLook.set(0, 0.2, -0.6);
      }
      return;
    }

    const presets = duoPlaying
      ? [[0, 13.4, 11.2, 0, 0, 0.7], [0, 10.4, 12.6, 0, -0.2, 1.1], [0, 17.2, 4.2, 0, 0, 0.4]]
      : [[0, 11.4, 9.8, 0, 0, 0.95], [0, 8.7, 11.0, 0, -0.1, 1.35], [0, 15.6, 3.4, 0, 0, 0.55]];
    const [px, py, pz, lx, ly, lz] = presets[camPreset] || presets[0];
    const seatBias = duoPlaying && seenBy != null && seenBy >= 0 && S?.players?.length > 1
      ? ((seenBy / (S.players.length - 1)) - 0.5) * 2.2
      : 0;
    const zScale = wideScale * userZoom;
    const sideShift = duoPlaying && !isPortraitMobile ? 1.35 : 0;
    const portraitLiftZ = isPortraitMobile && !hudFolded ? 1.45 : (isPortraitMobile ? 0.45 : 0);
    targetCamPos.set(px + seatBias * 0.65 + userPanX, py * zScale, pz * zScale + userPanZ + portraitLiftZ * 0.35);
    targetCamLook.set(sideShift + seatBias * 0.45 + userPanX, ly, lz + userPanZ + portraitLiftZ);
  }

  function placeCard(c, opts) {
    const key = opts.key || ('u' + c.u);
    const isEnc = c.category === 'encounter' || c.category === 'burden' || ['Enemy', 'Location', 'Treachery', 'Objective'].includes(c.type);
    let actor = actors.get(key);
    const isNew = !actor;
    if (!actor) actor = createCardActor(key, isEnc);

    actor.uid = c.u ?? null;
    actor.cardId = c.i;
    actor.cardRef = c;
    actor.isHand = !!opts.hand;
    actor.lastSeen = syncStamp;
    actor.hitData = opts.hitData || (c.u != null ? { type: 'card', u: c.u, card: c } : null);

    const selected = !!P?.sel?.includes(c);
    const lit = c.u != null && (optionFor(c) >= 0 || (c.a && c.a.some(k => optionFor(k) >= 0)));
    const tut = c.u != null && isTutorialTarget(c);
    const marked = P?.enemy === c || S?.attacking === c;
    const trapped = has(c, 32) || (duoPlaying ? c.b?.feint != null && c.b?.feint === c.ctrl : !!c.b?.feint) || (!!S?.spears && S?.fight?.includes(c));

    const tags = opts.faceDown ? [] : [
      c.eng || (duoPlaying && S?.fight?.includes(c)) ? 'Terlibat' : '',
      S?.loc === c ? 'Aktif' : '',
      S?.currentQuest === c ? 'Misi aktif' : '',
      c.battle ? 'Battle' : '',
      c.q ? 'Misi' : '',
      c.t ? 'Lelah' : '',
      c.temp ? 'Sementara' : '',
      c.guard ? 'Dijaga' : '',
      c.sh?.length ? 'Bayangan ×' + c.sh.length : '',
      c.i === 81 && c.r ? '+' + c.r * 2 : '',
      trapped ? 'Terjerat' : ''
    ].filter(Boolean);

    if (!opts.faceDown) {
      const tex = getCardTexture(c, !!opts.hand, tags, selected, lit || tut);
      if (actor.frontMat.map !== tex) {
        actor.frontMat.map = tex;
        actor.frontMat.needsUpdate = true;
      }
      actor.frontMat.color.setHex(c.t && !opts.hand ? 0xb5b8be : 0xffffff);
    }

    actor.targetPos.set(opts.x, opts.y, opts.z);
    actor.targetRot.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    actor.targetScale = opts.scale || 1;

    // Spawn origin from proper deck or hand for smooth physical card flight!
    if (isNew) {
      const prevZone = c.u != null ? prevZones.get(c.u) : null;
      if (opts.hand && zoneActors.has('playerDeck')) {
        actor.pos.copy(zoneActors.get('playerDeck').group.position).add(new THREE.Vector3(0, 0.7, 0));
        actor.rot.set(0, Math.PI, Math.PI); // starts face-down and flips!
      } else if (isEnc && zoneActors.has('encDeck')) {
        actor.pos.copy(zoneActors.get('encDeck').group.position).add(new THREE.Vector3(0, 0.8, 0));
        actor.rot.set(0, 0, Math.PI);
      } else if (prevZone === 'hand') {
        actor.pos.set(opts.x * 0.5, 1.8, 5.2);
        actor.rot.set(0.4, 0, 0);
      } else {
        actor.pos.set(opts.x, opts.y + 1.1, opts.z);
        actor.rot.copy(actor.targetRot);
      }
      actor.scale = actor.targetScale * 0.85;
    }

    // Aura & Tutorial Beacon
    if (tut) {
      actor.haloMat.color.setHex(0xffd559);
      actor.haloMat.opacity = 0.72;
      actor.beacon.visible = true;
    } else if (selected) {
      actor.haloMat.color.setHex(0xffdf7a);
      actor.haloMat.opacity = 0.62;
      actor.beacon.visible = false;
    } else if (marked) {
      actor.haloMat.color.setHex(0xff5b3d);
      actor.haloMat.opacity = 0.62;
      actor.beacon.visible = false;
    } else if (lit) {
      actor.haloMat.color.setHex(0x4ef5c5);
      actor.haloMat.opacity = 0.48;
      actor.beacon.visible = false;
    } else {
      actor.haloMat.opacity = 0;
      actor.beacon.visible = false;
    }

    actor.snareMat.opacity = trapped && !opts.hand ? 0.68 : 0;
    updateCardTokens(actor, c, !!opts.faceDown);

    // Signature 3D VFX & Camera Choreography on iconic arrivals & Forest Snare traps
    if (!opts.hand && !opts.faceDown && isBoard3D() && !reducedMotion()) {
      const freshOpen = !prevBoardActive && S?.round === 1 && (S?.phase ?? 0) <= 1;
      if (isNew) {
        if (c.i === 72 && prevBoardActive) {
          triggerGandalfVfx(actor.targetPos);
        } else if (BOSS_CONFIG[c.i] && (prevBoardActive || freshOpen)) {
          triggerBossArrivalVfx(actor, c);
        } else if (c.i === 45 && prevBoardActive) {
          triggerBeornVfx(actor.targetPos);
        } else if (RELIC_CONFIG[c.i] && prevBoardActive) {
          triggerRelicVfx(actor.targetPos, c);
        }
      }
      if (trapped && prevBoardActive && c.u != null && !prevTrappedUids.has(c.u)) {
        triggerForestSnareVfx(actor.targetPos);
      }
    }
    return actor;
  }

  function isTutorialTarget(c) {
    if (!duoPlaying && typeof tutorialActive === 'function' && tutorialActive()) {
      return P?.opts?.[moves[hist.length]]?.c === c;
    }
    if (duoPlaying && typeof nextLesson === 'function') {
      const a = nextLesson();
      return a && P?.opts?.[a.k]?.c === c;
    }
    return false;
  }

  let syncStamp = 1;

  function updateQuestAndDecks(cfgPos) {
    const qAct = zoneActors.get('quest');
    const dAct = zoneActors.get('dial');
    const pDeck = zoneActors.get('playerDeck');
    const eDeck = zoneActors.get('encDeck');
    const flag = zoneActors.get('flag');

    if (!cfgPos?.quest || !isBoard3D()) {
      qAct.group.visible = false;
      dAct.group.visible = false;
      pDeck.group.visible = false;
      eDeck.group.visible = false;
      flag.group.visible = false;
      prisonCage.visible = false;
      return;
    }

    // Quest Shrine
    qAct.group.visible = true;
    qAct.group.position.set(cfgPos.quest[0], 0.02, cfgPos.quest[1]);
    const g = goal() || 0;
    const qImg = ensurePortrait(S.q);
    const qHasArt = !!(qImg && qImg.complete && qImg.naturalWidth > 0);
    const qSig = `${S.q}|${S.progress}|${g}|${danger()}|${qHasArt ? 1 : 0}`;
    if (qAct.sig !== qSig) {
      qAct.sig = qSig;
      qAct.faceMat.map?.dispose();
      qAct.faceMat.map = makeBadgeTexture(
        C[S.q]?.name?.replace('A Chosen Path: ', '') || 'Misi',
        g ? `${Math.min(S.progress, g)}/${g}${S.progress > g ? '+' : ''}` : '⚔',
        `Ancaman area ${danger()}`,
        '#edd08e',
        0,
        qImg
      );
      qAct.faceMat.needsUpdate = true;
      while (qAct.runes.children.length) qAct.runes.remove(qAct.runes.children[0]);
      const gems = Math.min(10, g);
      for (let i = 0; i < gems; i++) {
        const lit = i < Math.round((S.progress / Math.max(1, g)) * gems);
        const m = new THREE.Mesh(progGeo, lit ? progMat : edgeMat);
        m.position.set(-1.05 + (gems > 1 ? (i * 2.1) / (gems - 1) : 1.05), 0.04, 0);
        m.scale.set(0.85, 0.55, 0.85);
        qAct.runes.add(m);
      }
    }

    // Threat Dial
    dAct.group.visible = true;
    dAct.group.position.set(cfgPos.dial[0], 0.02, cfgPos.dial[1]);
    const thr = duoPlaying ? (S.players[seenBy >= 0 ? seenBy : S.first]?.threat ?? 0) : S.threat;
    dAct.targetAngle = ((thr / 50) - 0.5) * Math.PI * 1.55;
    const dSig = `${thr}|${duoPlaying ? (seenBy >= 0 ? seenBy : S.first) : 's'}`;
    if (dAct.sig !== dSig) {
      dAct.sig = dSig;
      dAct.faceMat.map?.dispose();
      dAct.faceMat.map = makeBadgeTexture(
        duoPlaying ? `Ancaman P${(seenBy >= 0 ? seenBy : S.first) + 1}` : 'Ancaman',
        `${thr}`,
        '/ 50 batas kalah',
        thr >= 40 ? '#ff876e' : '#e8c47e',
        thr / 50
      );
      dAct.faceMat.needsUpdate = true;
      dAct.coreMat.emissive.setHex(thr >= 42 ? 0x8f140e : thr >= 34 ? 0x5c190e : 0x2b0b0b);
    }

    // Encounter Deck
    eDeck.group.visible = true;
    eDeck.group.position.set(cfgPos.enc[0], 0.01, cfgPos.enc[1]);
    const eh = Math.max(0.04, Math.min(0.85, S.enc.length * 0.018));
    eDeck.stack.scale.y = eh;
    eDeck.stack.position.y = eh / 2;
    eDeck.stack.visible = S.enc.length > 0;
    eDeck.cap.position.y = (S.enc.length ? eh : 0.02) + 0.02;
    const eSig = `${S.enc.length}|${S.ed.length}`;
    if (eDeck.sig !== eSig) {
      eDeck.sig = eSig;
      eDeck.capMat.map?.dispose();
      eDeck.capMat.map = makeBadgeTexture('Pertemuan', S.enc.length, `Buang ${S.ed.length}`, '#e39674', 0.8);
      eDeck.capMat.needsUpdate = true;
    }

    // Player Deck
    pDeck.group.visible = true;
    pDeck.group.position.set(cfgPos.deck[0], 0.01, cfgPos.deck[1]);
    const pSeat = duoPlaying ? S.players[seenBy >= 0 ? seenBy : S.first] : S;
    const pLen = pSeat?.deck?.length ?? 0;
    const pBin = (pSeat?.bin?.length ?? 0) + (pSeat?.dead?.length ?? 0);
    const ph = Math.max(0.04, Math.min(0.85, pLen * 0.016));
    pDeck.stack.scale.y = ph;
    pDeck.stack.position.y = ph / 2;
    pDeck.stack.visible = pLen > 0;
    pDeck.cap.position.y = (pLen ? ph : 0.02) + 0.02;
    const pSig = `${pLen}|${pBin}|${duoPlaying ? (seenBy >= 0 ? seenBy : S.first) : 's'}`;
    if (pDeck.sig !== pSig) {
      pDeck.sig = pSig;
      pDeck.capMat.map?.dispose();
      pDeck.capMat.map = makeBadgeTexture(duoPlaying ? `Dek P${(seenBy >= 0 ? seenBy : S.first) + 1}` : 'Dek Pemain', pLen, `Buang ${pBin}`, '#abd9ff');
      pDeck.capMat.needsUpdate = true;
    }

    flag.group.visible = !!duoPlaying;
  }

  function syncDioramaCards() {
    // Ambient 3D landscape on Title, Lock Screen, and 2D mode; 3D Hero Preview diorama during Setup/Lobby
    const sc = S ? (S.sc || 0) : (!inHub && selecting ? ((lobby ? lobby.sc : buildState?.sc || 0) % 3) : 0);
    setScenarioTheme(sc);
    updateQuestAndDecks(null);
    if (inHub || !selecting || !prefs.table3d) return;

    let previewIds = [0, 4, 6];
    if (lobby?.seats?.[lobby.focus]) {
      previewIds = lobby.seats[lobby.focus].ids.filter(i => i != null);
    } else if (buildState?.ids?.length) {
      previewIds = buildState.ids;
    }

    const xs = rowPositions(previewIds.length, 0, 0.4, 5.2, 2.15);
    previewIds.forEach((id, idx) => {
      const hero = rawHero(id);
      placeCard(hero, {
        key: 'preview-' + idx + '-' + id,
        x: xs[idx][0], y: 0.14 + idx * 0.02, z: xs[idx][1],
        rx: 0.08, ry: (idx - 1) * -0.14, rz: 0,
        scale: 1.12
      });
    });
  }

  function syncSoloBoard() {
    setScenarioTheme(S.sc || 0);
    updateQuestAndDecks({
      quest: [-7.0, -4.35],
      enc: [7.0, -4.35],
      dial: [-6.85, 1.85],
      deck: [6.85, 1.85]
    });

    // Active Location on raised spot next to Quest Shrine
    if (S.loc) {
      placeCard(S.loc, { x: -4.25, y: 0.09, z: -4.35, scale: 1.02 });
      S.loc.a?.forEach((a, k) => placeCard(a, { x: -4.0 + k * 0.16, y: 0.04 - k * 0.01, z: -4.6 - k * 0.16, scale: 0.95 }));
    }

    // Staging Area
    const stageCenter = S.loc ? 1.05 : 0;
    const stageSpan = S.loc ? 8.2 : 10.4;
    const stageCoords = rowPositions(S.stage.length, stageCenter, -4.35, stageSpan, 1.82);
    S.stage.forEach((c, i) => {
      placeCard(c, { x: stageCoords[i][0], y: 0.05, z: stageCoords[i][1] });
      c.a?.forEach((a, k) => placeCard(a, { x: stageCoords[i][0] + 0.18 * (k + 1), y: 0.025, z: stageCoords[i][1] - 0.22 * (k + 1), scale: 0.95 }));
    });

    // Engaged Enemies in Middle Combat Trench (with tucked face-down Shadow Cards!)
    const fightCoords = rowPositions(S.fight.length, 0, -1.35, 11.4, 1.95);
    S.fight.forEach((e, i) => {
      const [fx, fz] = fightCoords[i];
      placeCard(e, { x: fx, y: 0.06, z: fz });
      e.a?.forEach((a, k) => placeCard(a, { x: fx + 0.2 * (k + 1), y: 0.03, z: fz - 0.22 * (k + 1), scale: 0.95 }));
      e.sh?.forEach((sh, k) => {
        placeCard(sh, {
          key: 'sh-' + sh.u,
          faceDown: true,
          x: fx - 0.22 - k * 0.14, y: 0.02 + k * 0.01, z: fz + 0.24 + k * 0.1,
          rx: Math.PI, ry: 0.18 + k * 0.08, rz: 0, scale: 0.94,
          hitData: { type: 'card', u: e.u, card: e }
        });
      });
    });

    // Dol Guldur Prisoner Cage
    const prisoners = [S.prison, S.mendor].filter(Boolean);
    if (prisoners.length) {
      prisonCage.visible = true;
      prisonCage.position.set(-6.85, 0.03, -1.25);
      prisoners.forEach((pr, idx) => {
        placeCard(pr, {
          key: 'prison-' + pr.u,
          faceDown: true,
          x: -6.85 + idx * 0.26, y: 0.05 + idx * 0.04, z: -1.25,
          rx: Math.PI, ry: 0.12, scale: 0.86,
          hitData: null
        });
      });
    } else prisonCage.visible = false;

    // Fellowship Row (Heroes & Allies + tucked Attachments + 90° physical Exhaust!)
    const teamCoords = rowPositions(S.team.length, 0, 1.88, 10.2, 1.9);
    S.team.forEach((h, i) => {
      const [hx, hz] = teamCoords[i];
      const questAdvance = h.q ? -0.32 : 0;
      placeCard(h, {
        x: hx, y: h.t ? 0.045 : 0.065, z: hz + questAdvance,
        ry: h.t ? -Math.PI / 2 : 0
      });
      h.a?.forEach((a, k) => {
        placeCard(a, {
          x: hx + 0.22 * (k + 1), y: 0.025 + k * 0.006, z: hz + questAdvance - 0.26 * (k + 1),
          ry: a.t ? -Math.PI / 4 : 0, scale: 0.93
        });
      });
    });

    // 3D Curved Hand Fan in Foreground (framed cleanly above bottom-left bar and left of right command panel)
    const hn = S.hand.length;
    const fanCenter = -1.75;
    const maxArcSpan = 7.8;
    const step = hn > 1 ? Math.min(1.22, maxArcSpan / (hn - 1)) : 0;
    const startX = fanCenter - ((hn - 1) * step) / 2;
    S.hand.forEach((c, i) => {
      const norm = hn > 1 ? (i / (hn - 1)) * 2 - 1 : 0;
      const x = startX + i * step;
      const z = 5.05 + norm * norm * 0.42;
      const y = 1.48 - norm * norm * 0.14 + i * 0.008;
      placeCard(c, {
        hand: true,
        x, y, z,
        rx: 0.74, ry: -norm * 0.16, rz: -norm * 0.1,
        scale: 0.88
      });
    });
  }

  function syncCoopBoard() {
    setScenarioTheme(S.sc || 0);
    // Shift table layout slightly left so right-hand .coRight decision panel never covers cards
    const cx = -1.65;
    updateQuestAndDecks({
      quest: [cx - 7.5, -4.7],
      enc: [cx + 6.9, -4.7],
      dial: [cx - 7.5, 2.4],
      deck: [cx + 6.9, 2.4]
    });

    if (S.loc) placeCard(S.loc, { x: cx - 4.7, y: 0.09, z: -4.7, scale: 0.96 });

    const stageCoords = rowPositions(S.stage.length, cx + (S.loc ? 0.9 : 0), -4.7, S.loc ? 8.2 : 10.4, 1.65);
    S.stage.forEach((c, i) => placeCard(c, { x: stageCoords[i][0], y: 0.05, z: stageCoords[i][1], scale: 0.92 }));

    const nSeats = S.players.length;
    const seatSpan = 11.4 / nSeats;
    const flag = zoneActors.get('flag');

    S.players.forEach((pl, p) => {
      const sx = cx - 5.7 + seatSpan * (p + 0.5);
      if (S.first === p) {
        flag.targetPos.set(sx - seatSpan * 0.38, 0.02, 2.8);
        flag.clothMat.color.setHex(seatColors[p] || 0xf3c781);
      }
      const foes = coop.foes(p);
      const foeCoords = rowPositions(foes.length, sx, -1.55, seatSpan - 0.55, 1.45);
      foes.forEach((e, i) => {
        placeCard(e, { x: foeCoords[i][0], y: 0.06, z: foeCoords[i][1], scale: 0.86 });
        e.sh?.forEach((sh, k) => {
          placeCard(sh, {
            key: 'sh-' + sh.u, faceDown: true,
            x: foeCoords[i][0] - 0.16, y: 0.02 + k * 0.01, z: foeCoords[i][1] + 0.18,
            rx: Math.PI, ry: 0.16, scale: 0.82,
            hitData: { type: 'card', u: e.u, card: e }
          });
        });
      });

      const team = coop.mine(p);
      const teamCoords = rowPositions(team.length, sx, 1.55, seatSpan - 0.4, 1.38);
      team.forEach((h, i) => {
        const qAdv = h.q ? -0.28 : 0;
        placeCard(h, {
          x: teamCoords[i][0], y: h.t ? 0.045 : 0.065, z: teamCoords[i][1] + qAdv,
          ry: h.t ? -Math.PI / 2 : 0, scale: 0.86
        });
        h.a?.forEach((a, k) => {
          placeCard(a, {
            x: teamCoords[i][0] + 0.16 * (k + 1), y: 0.025, z: teamCoords[i][1] + qAdv - 0.2 * (k + 1),
            ry: a.t ? -Math.PI / 4 : 0, scale: 0.8
          });
        });
      });
    });

    const prisoners = [S.prison, S.mendor].filter(Boolean);
    if (prisoners.length) {
      prisonCage.visible = true;
      prisonCage.position.set(cx - 7.5, 0.03, -1.3);
      prisoners.forEach((pr, idx) => placeCard(pr, {
        key: 'prison-' + pr.u, faceDown: true,
        x: cx - 7.5 + idx * 0.24, y: 0.05 + idx * 0.03, z: -1.3, rx: Math.PI, scale: 0.82, hitData: null
      }));
    } else prisonCage.visible = false;

    // PRIVACY INVARIANT: Only render active unlocked player's hand (`seenBy >= 0`); Spectators (`seenBy === -1`) see ZERO hands!
    if (seenBy !== null && seenBy >= 0 && S.players[seenBy] && !S.end) {
      const hand = S.players[seenBy].hand;
      const hn = hand.length;
      const step = hn > 1 ? Math.min(1.28, 9.4 / (hn - 1)) : 0;
      const startX = cx - ((hn - 1) * step) / 2;
      hand.forEach((c, i) => {
        const norm = hn > 1 ? (i / (hn - 1)) * 2 - 1 : 0;
        placeCard(c, {
          hand: true,
          x: startX + i * step,
          y: 1.32 - norm * norm * 0.14 + i * 0.008,
          z: 5.95 + norm * norm * 0.5,
          rx: 0.74, ry: -norm * 0.16, rz: -norm * 0.1,
          scale: 0.94
        });
      });
    }
  }

  function recordCurrentZones() {
    prevZones.clear();
    prevTrappedUids.clear();
    prevHandCards.clear();
    if (!S) return;
    if (S.loc) prevZones.set(S.loc.u, 'loc');
    const markTrapped = c => { if (c.a?.some(a => a.i === 32)) prevTrappedUids.add(c.u); };
    S.stage?.forEach(c => { prevZones.set(c.u, 'stage'); markTrapped(c); });
    S.fight?.forEach(c => { prevZones.set(c.u, 'fight'); markTrapped(c); });
    S.team?.forEach(c => { prevZones.set(c.u, 'team'); c.a?.forEach(a => prevZones.set(a.u, 'gear')); });
    if (duoPlaying) {
      S.players?.forEach(pl => pl.fight?.forEach(markTrapped));
      if (seenBy !== null && seenBy >= 0) {
        S.players?.[seenBy]?.hand?.forEach(c => {
          prevZones.set(c.u, 'hand');
          prevHandCards.set(c.u, c);
        });
      }
    } else {
      S.hand?.forEach(c => {
        prevZones.set(c.u, 'hand');
        prevHandCards.set(c.u, c);
      });
    }
  }

  function syncHeaderToggle() {
    if (typeof document === 'undefined') return;
    const on = isBoard3D();
    document.body.classList.toggle('board3d', on);
    ensureHudBar();
    for (const bar of document.querySelectorAll?.('header .utils, .coHeader .miniTools') || []) {
      let b = bar.querySelector('[data-act="toggle-3d"]');
      if (!b) {
        const wrap = document.createElement('span');
        wrap.innerHTML = util('toggle-3d', 'cube8', 'Meja 3D / Klasik');
        b = wrap.firstElementChild;
        bar.prepend(b);
      }
      b.classList.toggle('on3d', !!prefs.table3d);
      b.setAttribute('aria-pressed', String(!!prefs.table3d));
    }
  }

  function sync() {
    if (!ready) return;
    syncStamp++;
    syncHeaderToggle();

    if (isBoard3D()) {
      // Detect iconic Event plays in Co-op when a card leaves active hand into discard bin
      if (duoPlaying && prevBoardActive && seenBy !== null && S?.players?.[seenBy] && !reducedMotion()) {
        const curBin = S.players[seenBy].bin || [];
        for (const [u, prevCard] of prevHandCards) {
          if (ICONIC_EVENTS[prevCard.i] && curBin.some(b => b.u === u)) {
            triggerEventVfx(prevCard);
          }
        }
      }
      if (duoPlaying) syncCoopBoard();
      else syncSoloBoard();
    } else {
      prevBoardActive = false;
      camCue = null;
      syncDioramaCards();
    }

    // Remove stale card actors (spawning dissolve embers if an enemy was defeated!)
    clickables = [];
    for (const [k, a] of actors) {
      if (a.lastSeen !== syncStamp) {
        if (a.isEncounter && !a.isHand && isBoard3D() && !reducedMotion()) {
          spawnBurst(a.pos.x, a.pos.y + 0.25, a.pos.z, 0xff7838, 34, 3.2);
        }
        boardGroup.remove(a.group);
        actors.delete(k);
      } else if (a.hitData) {
        clickables.push(a.mesh);
      }
    }
    for (const z of ['quest', 'dial', 'encDeck', 'playerDeck']) {
      const za = zoneActors.get(z);
      if (za?.group.visible) {
        za.group.traverse(obj => { if (obj.isMesh && obj.userData.zoneAct) clickables.push(obj); });
      }
    }

    recordCurrentZones();
    prevBoardActive = isBoard3D();
    updateCameraTargets();
    ensureLoop();
  }

