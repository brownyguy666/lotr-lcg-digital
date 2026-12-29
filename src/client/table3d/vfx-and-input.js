// @lotr/client/table3d/vfx-and-input — Cinematic Boss/Relic/Event VFX, Raycast/Touch Gestures & Render Loop
  // --- Live 3D Visual FX & Combat Choreography ---

  function actorPosByCard(face) {
    if (!face) return new THREE.Vector3(0, 0.3, -1.5);
    if (face.u != null && actors.has('u' + face.u)) return actors.get('u' + face.u).targetPos.clone();
    for (const a of actors.values()) if (a.cardId === face.i) return a.targetPos.clone();
    return new THREE.Vector3(0, 0.3, face.type === 'Enemy' ? -2.2 : 1.8);
  }

  function spawnBurst(x, y, z, hex, count = 24, speed = 2.6, rise = 1.6) {
    if (reducedMotion()) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: moteTex, color: hex, transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const m = new THREE.Sprite(mat);
      const sz = 0.2 + Math.random() * 0.22;
      m.scale.set(sz, sz, 1);
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      fxGroup.add(m);
      particles.push({
        mesh: m,
        baseSize: sz,
        vx: Math.cos(ang) * spd,
        vy: (0.4 + Math.random() * 1.1) * rise,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        gravity: rise > 2 ? -0.5 : 4.2
      });
    }
  }

  function spawnShockwave(x, y, z, hex, maxRadius = 2.2, dur = 0.55, dome = false) {
    if (reducedMotion()) return;
    const geo = dome
      ? new THREE.SphereGeometry(0.95, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)
      : new THREE.RingGeometry(0.25, 0.46, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: dome ? 0.58 : 0.88,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (!dome) m.rotation.x = -Math.PI / 2;
    fxGroup.add(m);
    shockwaves.push({ mesh: m, life: 0, dur, maxRadius, dome });
  }

  function spawnFloatText(x, y, z, text, color = '#ff9a85') {
    if (reducedMotion()) return;
    const isBanner = String(text).length > 5;
    const w = isBanner ? 512 : 256, h = 128;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.font = isBanner ? '700 44px "Cinzel", Georgia, serif' : '800 68px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = isBanner ? 8 : 10;
    ctx.strokeStyle = 'rgba(4, 10, 16, 0.94)';
    ctx.strokeText(text, w / 2, 64, w - 28);
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, 64, w - 28);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.renderOrder = 25;
    sp.position.set(x, y + 0.55, z);
    sp.scale.set(isBanner ? 3.25 : 1.75, isBanner ? 0.82 : 0.88, 1);
    fxGroup.add(sp);
    floatLabels.push({ sprite: sp, tex, life: 0, dur: isBanner ? 1.4 : 1.15 });
  }

  function disposeGroupTree(grp) {
    grp.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  function triggerCameraBeat(focusVec, opts = {}) {
    if (!ready || !isBoard3D() || reducedMotion() || isDragging) return;
    const fx = Math.max(-6.5, Math.min(6.5, focusVec.x || 0));
    const fz = Math.max(-5.2, Math.min(3.5, focusVec.z || 0));
    const isFarRow = fz <= -3.4;
    const offsetY = opts.offsetY ?? (isFarRow ? 5.2 : 5.4);
    const offsetZ = opts.offsetZ ?? (isFarRow ? 6.4 : 4.8);
    const look = new THREE.Vector3(fx, 0.28, isFarRow ? fz + 0.45 : fz);
    const pos = new THREE.Vector3(fx * 0.78, offsetY, Math.min(11.2, fz + offsetZ));
    camCue = {
      pos, look,
      t: 0,
      inDur: opts.inDur ?? 0.34,
      hold: opts.hold ?? 0.56,
      outDur: opts.outDur ?? 0.52
    };
    ensureLoop();
  }

  function flashCineLight(x, z, hex, peak = 7.5, dur = 1.2) {
    if (!cineLight || reducedMotion()) return;
    cineLight.color.setHex(hex);
    cineLight.position.set(x, 3.6, z);
    activeAnims = activeAnims.filter(a => a.kind !== 'cineLight');
    activeAnims.push({ kind: 'cineLight', t: 0, dur, peak });
  }

  function spawnBeam(x, z, hex, radius = 0.92, height = 9.2, dur = 1.3) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0.04, z);
    const outerMat = new THREE.MeshBasicMaterial({
      map: beamTex, color: hex, transparent: true, opacity: 0.52,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const innerMat = new THREE.MeshBasicMaterial({
      map: beamTex, color: 0xffeec2, transparent: true, opacity: 0.42,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 1.05, height, 24, 1, true), outerMat);
    outer.position.y = height / 2;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.24, radius * 0.42, height, 18, 1, true), innerMat);
    inner.position.y = height / 2;
    const ringMat = new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.65,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.78, radius * 1.06, 36), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    grp.add(outer, inner, ring);
    fxGroup.add(grp);
    activeAnims.push({ kind: 'beam', grp, outerMat, innerMat, ring, ringMat, t: 0, dur });
  }

  function spawnVortex(x, y, z, hex, count = 34, radius = 1.15, rise = 3.6, dur = 1.2) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const items = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: moteTex, color: i % 4 === 0 ? 0xffeeb3 : hex, transparent: true, opacity: 0.88,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const m = new THREE.Sprite(mat);
      const sz = 0.22 + Math.random() * 0.24;
      m.scale.set(sz, sz, 1);
      grp.add(m);
      items.push({
        mesh: m,
        baseSize: sz,
        ang0: (i / count) * Math.PI * 2 + Math.random() * 0.4,
        rad: radius * (0.45 + Math.random() * 0.72),
        rise: rise * (0.55 + Math.random() * 0.65),
        spin: 4.2 + Math.random() * 3.4,
        delay: Math.random() * 0.16
      });
    }
    fxGroup.add(grp);
    activeAnims.push({ kind: 'vortex', grp, items, t: 0, dur });
  }

  function spawnVineCoils(x, z, dur = 1.35) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0.08, z);
    const coils = [];
    const colors = [0x3ce88a, 0x8effb8, 0xd8f57a];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i], transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.92 + i * 0.14, 0.045, 8, 32), mat);
      mesh.rotation.set(Math.PI / 2 + (i - 1) * 0.28, i * 0.6, 0);
      mesh.position.y = 0.06 + i * 0.18;
      grp.add(mesh);
      coils.push({ mesh, baseY: 0.06 + i * 0.18, idx: i });
    }
    fxGroup.add(grp);
    activeAnims.push({ kind: 'vines', grp, coils, t: 0, dur });
  }

  function spawnShieldWard(x, z, hex = 0xffd766, dur = 1.05) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0.06, z);
    const domeMat = new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.46,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.55, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), domeMat);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.045, 8, 36), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    grp.add(dome, rim);
    fxGroup.add(grp);
    activeAnims.push({ kind: 'ward', grp, domeMat, rimMat, t: 0, dur });
  }

  function spawnShadowFlip(x, z, dur = 1.25) {
    if (reducedMotion()) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0.24, z);
    const darkEdge = new THREE.MeshBasicMaterial({ color: 0x3b1354, transparent: true, opacity: 0.95 });
    const shadowFace = new THREE.MeshBasicMaterial({ map: shadowFaceTex, transparent: true, opacity: 0.98 });
    const shadowBack = new THREE.MeshBasicMaterial({ map: backEncTex, color: 0xd9b3ff, transparent: true, opacity: 0.96 });
    const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.1, 0.045), [darkEdge, darkEdge, darkEdge, darkEdge, shadowFace, shadowBack]);
    cardMesh.rotation.x = Math.PI / 2; // starts face-down, flips to reveal painted Eye of Shadow!
    const auraMat = new THREE.MeshBasicMaterial({
      map: haloTex, color: 0xd04dff, transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.7), auraMat);
    aura.rotation.x = -Math.PI / 2;
    grp.add(cardMesh, aura);
    fxGroup.add(grp);
    activeAnims.push({ kind: 'shadowFlip', grp, cardMesh, auraMat, mats: [darkEdge, shadowFace, shadowBack], t: 0, dur, nextTrail: 0 });
  }

  function spawnArrow(from, to, delay = 0, opts = {}) {
    if (reducedMotion()) return;
    const color = opts.color ?? 0x7effc6;
    const grp = new THREE.Group();
    const shaftMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 6), shaftMat);
    shaft.rotation.x = Math.PI / 2;
    const tipMat = new THREE.MeshBasicMaterial({ color });
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.25, 6), tipMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.54;
    const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), glowMat);
    glow.position.z = 0.45;
    grp.add(shaft, tip, glow);
    grp.visible = false;
    fxGroup.add(grp);
    activeAnims.push({
      kind: 'arrow', grp, from: from.clone(), to: to.clone(),
      t: -delay, dur: opts.dur ?? 0.42, arc: opts.arc ?? 2.1,
      trailColor: color, nextTrail: 0
    });
  }

  function spawnArrowVolley(from, to, count = 3, color = 0x7effc6) {
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.32;
      const dst = to.clone();
      dst.x += spread;
      spawnArrow(from, dst, i * 0.065, { color, arc: 1.9 + i * 0.35, dur: 0.4 });
    }
  }

  function triggerGandalfVfx(pos) {
    cineCount++;
    spawnBeam(pos.x, pos.z, 0xcceeff, 1.05, 10.2, 1.45);
    spawnVortex(pos.x, 0.15, pos.z, 0xd8f0ff, 44, 1.35, 4.2, 1.35);
    spawnShockwave(pos.x, 0.12, pos.z, 0xffe49e, 3.2, 0.85, false);
    spawnShockwave(pos.x, 0.16, pos.z, 0xb8e6ff, 2.2, 0.65, false);
    flashCineLight(pos.x, pos.z, 0xdff5ff, 9.0, 1.4);
    spawnFloatText(pos.x, 0.85, pos.z, '✦ Gandalf', '#eef8ff');
    triggerCameraBeat(pos, { offsetY: 5.1, offsetZ: 4.6, hold: 0.58 });
    ensureLoop();
  }

  function triggerBossArrivalVfx(actor, c) {
    const cfg = BOSS_CONFIG[c.i] || { color: 0xff4b24, label: '⚔ ' + (c.name || 'Boss'), accent: '#ff9c75', shake: 0.24 };
    const pos = actor ? actor.targetPos : new THREE.Vector3(0, 0.1, -4.2);
    cineCount++;
    if (actor) {
      actor.pos.set(pos.x, 3.5, pos.z - 0.8);
      actor.rot.set(0.28, 0, 0);
    }
    spawnShockwave(pos.x, 0.1, pos.z, cfg.color, 3.5, 0.85, false);
    spawnShockwave(pos.x, 0.14, pos.z, 0xffe0b3, 2.1, 0.58, false);
    spawnVortex(pos.x, 0.12, pos.z, cfg.color, 38, 1.4, 3.5, 1.25);
    spawnBurst(pos.x, 0.35, pos.z, cfg.color, 36, 3.4, 2.2);
    flashCineLight(pos.x, pos.z, cfg.color, 8.8, 1.35);
    shakeTime = 0.42;
    shakeAmp = cfg.shake;
    spawnFloatText(pos.x, 0.8, pos.z, cfg.label, cfg.accent);
    triggerCameraBeat(pos, { offsetY: 4.9, offsetZ: 4.7, hold: 0.62 });
    ensureLoop();
  }

  function triggerForestSnareVfx(pos) {
    cineCount++;
    spawnVineCoils(pos.x, pos.z, 1.35);
    spawnVortex(pos.x, 0.15, pos.z, 0x62f5a9, 28, 1.05, 2.6, 1.15);
    spawnShockwave(pos.x, 0.1, pos.z, 0x52ff9b, 2.4, 0.72, false);
    flashCineLight(pos.x, pos.z, 0x52ff9b, 7.2, 1.15);
    spawnFloatText(pos.x, 0.7, pos.z, '🌿 Forest Snare', '#a8ffcb');
    ensureLoop();
  }

  function triggerBeornVfx(pos) {
    cineCount++;
    spawnShockwave(pos.x, 0.12, pos.z, 0xff7b2e, 3.0, 0.75, false);
    spawnBurst(pos.x, 0.3, pos.z, 0xff9b42, 34, 3.2, 2.1);
    flashCineLight(pos.x, pos.z, 0xff7b2e, 7.5, 1.1);
    shakeTime = 0.32;
    shakeAmp = 0.2;
    spawnFloatText(pos.x, 0.75, pos.z, '⚔ Beorn', '#ffd29e');
    ensureLoop();
  }

  function triggerRelicVfx(pos, c) {
    const cfg = RELIC_CONFIG[c.i];
    if (!cfg) return;
    cineCount++;
    spawnVortex(pos.x, 0.12, pos.z, cfg.color, 26, 0.95, 2.8, 1.1);
    spawnShockwave(pos.x, 0.1, pos.z, cfg.color, 2.1, 0.65, false);
    flashCineLight(pos.x, pos.z, cfg.color, 6.2, 1.0);
    spawnFloatText(pos.x, 0.65, pos.z, cfg.label, cfg.accent);
    ensureLoop();
  }

  function triggerEventVfx(c) {
    if (!c || reducedMotion()) return;
    cineCount++;
    const kind = ICONIC_EVENTS[c.i];
    if (kind === 'feint') {
      const p = S?.fight?.[0] ? actorPosByCard(publicFace(S.fight[0])) : new THREE.Vector3(0, 0.1, -1.35);
      spawnShieldWard(p.x, p.z, 0xffd766, 1.15);
      spawnShockwave(p.x, 0.12, p.z, 0xffdf7a, 2.8, 0.72, false);
      spawnBurst(p.x, 0.35, p.z, 0xffe699, 28, 2.6, 1.9);
      flashCineLight(p.x, p.z, 0xffd766, 7.5, 1.1);
      spawnFloatText(p.x, 0.75, p.z, '🛡 Feint!', '#fff0b3');
    } else if (kind === 'testofwill') {
      const p = new THREE.Vector3(0, 0.15, -3.2);
      spawnShieldWard(p.x, p.z, 0x6ce0ff, 1.15);
      spawnShockwave(p.x, 0.14, p.z, 0x80e8ff, 3.4, 0.78, false);
      spawnBurst(p.x, 0.45, p.z, 0xc76bff, 34, 3.6, 2.4);
      flashCineLight(p.x, p.z, 0x70e4ff, 8.2, 1.15);
      spawnFloatText(p.x, 0.75, p.z, '✦ Dibatalkan!', '#b8f0ff');
    } else if (kind === 'sneak') {
      const p = new THREE.Vector3(0, 0.12, 1.85);
      spawnVortex(p.x, 0.1, p.z, 0x9ef0ff, 34, 1.25, 3.2, 1.15);
      spawnShockwave(p.x, 0.12, p.z, 0xc996ff, 2.6, 0.68, false);
      flashCineLight(p.x, p.z, 0x9ef0ff, 7.2, 1.05);
      spawnFloatText(p.x, 0.75, p.z, '✦ Sneak Attack', '#d4f7ff');
    } else if (kind === 'search') {
      const enc = zoneActors.get('encDeck')?.group?.position || new THREE.Vector3(7, 0.1, -4.35);
      spawnBeam(enc.x, enc.z, 0x62d9ff, 0.78, 7.5, 1.15);
      spawnVortex(enc.x, 0.2, enc.z, 0x9eeeff, 26, 0.95, 2.6, 1.1);
      spawnFloatText(enc.x, 0.8, enc.z, "👁 Gandalf's Search", '#c7f4ff');
    } else if (kind === 'hospitality') {
      const p = new THREE.Vector3(0, 0.15, 1.85);
      spawnShockwave(p.x, 0.12, p.z, 0x68f7b0, 4.6, 0.9, false);
      spawnVortex(p.x, 0.15, p.z, 0x98ffbe, 36, 2.2, 3.0, 1.2);
      flashCineLight(p.x, p.z, 0x68f7b0, 7.2, 1.15);
      spawnFloatText(p.x, 0.75, p.z, "🌿 Beorn's Hospitality", '#b8ffd6');
    } else {
      const pal = palettes[c.sphere] || palettes.Neutral;
      spawnShockwave(0, 0.14, 0.5, pal.glow, 2.8, 0.68, false);
      spawnBurst(0, 0.35, 0.5, pal.glow, 26, 2.6, 2.2);
      spawnFloatText(0, 0.55, 0.5, c.name, pal.accent);
    }
    ensureLoop();
  }

  function triggerShadowFlipVfx(pos) {
    cineCount++;
    spawnShadowFlip(pos.x, pos.z, 1.25);
    spawnShockwave(pos.x, 0.1, pos.z, 0xb83dff, 2.4, 0.72, false);
    spawnBurst(pos.x, 0.35, pos.z, 0x9c2bff, 22, 2.4, 2.0);
    flashCineLight(pos.x, pos.z, 0xb83dff, 7.6, 1.15);
    spawnFloatText(pos.x, 0.9, pos.z, '👁 Bayangan!', '#e5b3ff');
    triggerCameraBeat(pos, { offsetY: 5.6, offsetZ: 5.0, hold: 0.42, inDur: 0.3, outDur: 0.45 });
    ensureLoop();
  }

  function triggerQuestAdvanceVfx() {
    cineCount++;
    const qPos = zoneActors.get('quest')?.group?.position || new THREE.Vector3(-7.0, 0.1, -4.35);
    spawnBeam(qPos.x, qPos.z, 0xffe082, 1.15, 10.0, 1.45);
    spawnShockwave(qPos.x, 0.14, qPos.z, 0x7effc6, 3.6, 0.85, false);
    spawnVortex(qPos.x, 0.2, qPos.z, 0xffe49e, 38, 1.4, 3.8, 1.3);
    flashCineLight(qPos.x, qPos.z, 0xffe082, 8.5, 1.35);
    triggerCameraBeat(qPos, { offsetY: 5.5, offsetZ: 5.0, hold: 0.52 });
    ensureLoop();
  }

  function triggerVictoryVfx() {
    cineCount++;
    const spots = [[0, 0.2, -1.2, 0xffe07d], [-4.2, 0.3, -2.5, 0x7effc6], [4.2, 0.3, -2.2, 0x9be8ff]];
    spots.forEach(([x, y, z, col], idx) => {
      setTimeout(() => {
        if (!ready) return;
        spawnBurst(x, y, z, col, 48, 4.4, 3.5);
        spawnShockwave(x, 0.14, z, col, 4.2, 0.9, false);
        ensureLoop();
      }, idx * 240);
    });
    activeAnims.push({ kind: 'dawn', t: 0, dur: 1.5 });
    ensureLoop();
  }

  function previewCinematic(kind = 'gandalf') {
    if (!ready) return false;
    const center = new THREE.Vector3(0, 0.15, -1.2);
    if (kind === 'gandalf') triggerGandalfVfx(new THREE.Vector3(0, 0.1, 1.8));
    else if (kind === 'boss') triggerBossArrivalVfx(null, C[93] || { i: 93, name: 'Hill Troll' });
    else if (kind === 'nazgul') triggerBossArrivalVfx(null, C[109] || { i: 109, name: 'Nazgûl of Dol Guldur' });
    else if (kind === 'snare') triggerForestSnareVfx(center);
    else if (kind === 'legolas') {
      cineCount++;
      spawnArrowVolley(new THREE.Vector3(1.8, 0.3, 1.85), new THREE.Vector3(-0.4, 0.25, -1.4), 3, 0x7effc6);
      flashCineLight(-0.4, -1.4, 0x7effc6, 7.0, 0.85);
      spawnFloatText(-0.4, 0.75, -1.4, '🏹 Legolas!', '#a8ffd6');
      ensureLoop();
    }
    else if (kind === 'feint') triggerEventVfx(C[48] || { i: 48, name: 'Feint', sphere: 'Tactics' });
    else if (kind === 'testofwill') triggerEventVfx(C[64] || { i: 64, name: 'A Test of Will', sphere: 'Spirit' });
    else if (kind === 'shadow') triggerShadowFlipVfx(center);
    else if (kind === 'quest') triggerQuestAdvanceVfx();
    else if (kind === 'win') triggerVictoryVfx();
    else return false;
    return true;
  }

  function spawnLunge(uid, targetVec, delay = 0) {
    if (reducedMotion() || uid == null) return;
    const actor = actors.get('u' + uid);
    if (!actor) return;
    const delta = targetVec.clone().sub(actor.targetPos).multiplyScalar(0.68);
    activeAnims.push({ kind: 'lunge', actor, delta, t: -delay, dur: 0.48 });
  }

  function playSoloFx(fxList) {
    if (!ready || reducedMotion() || !Array.isArray(fxList)) return;
    for (const f of fxList) {
      if (f.kind === 'play' && f.c?.type === 'Event') {
        triggerEventVfx(f.c);
      }
    }
    ensureLoop();
  }

  function enqueueEvents(events = []) {
    if (!ready || reducedMotion()) return;
    for (const e of events) {
      if (e.kind === 'strike' || e.kind === 'defend') {
        const dst = actorPosByCard(e.card);
        const srcs = e.sources || [];
        srcs.forEach((src, idx) => {
          const from = actorPosByCard(src);
          if (e.kind === 'strike' && src.i === 4) {
            cineCount++;
            spawnArrowVolley(from, dst, 3, 0x7effc6);
          } else if (e.bow && e.kind === 'strike' && C[src.i] && ranged(C[src.i])) {
            spawnArrow(from, dst, idx * 0.08, { color: 0xffe484 });
          } else {
            spawnLunge(src.u, dst, idx * 0.07);
          }
        });
        if (e.guards?.length) {
          for (const g of e.guards) {
            const gp = actorPosByCard(g);
            spawnShockwave(gp.x, 0.08, gp.z, 0x6ee7ff, 1.35, 0.72, true);
          }
        }
        setTimeout(() => {
          if (!ready) return;
          const hitColor = e.kind === 'strike' ? 0xffcb57 : (e.amount ? 0xff4933 : 0x70e4ff);
          spawnShockwave(dst.x, 0.12, dst.z, hitColor, 2.3, 0.55, false);
          spawnBurst(dst.x, 0.35, dst.z, hitColor, e.amount ? 32 : 16, 3.1, 1.5);
          if (e.amount > 0) {
            shakeTime = 0.28;
            shakeAmp = Math.min(0.28, 0.09 + e.amount * 0.035);
            spawnFloatText(dst.x, 0.4, dst.z, `−${e.amount}`, '#ff8a75');
          } else {
            spawnFloatText(dst.x, 0.4, dst.z, '0', '#9ee8ff');
          }
          ensureLoop();
        }, 210);
      } else if (e.kind === 'guard') {
        const p = actorPosByCard(e.card);
        spawnShockwave(p.x, 0.06, p.z, 0x6ee7ff, 1.25, 0.65, true);
      } else if (e.kind === 'heal') {
        const p = actorPosByCard(e.card);
        spawnShockwave(p.x, 0.08, p.z, 0x68f7b0, 1.8, 0.7, false);
        spawnBurst(p.x, 0.2, p.z, 0x8cffc7, 24, 1.2, 2.6);
        if (e.amount) spawnFloatText(p.x, 0.4, p.z, `+${e.amount}`, '#98ffbe');
      } else if (e.kind === 'hurt' && !events.some(x => x.sources)) {
        const p = actorPosByCard(e.card);
        spawnBurst(p.x, 0.3, p.z, 0xff4733, 22, 2.5, 1.4);
        if (e.amount) spawnFloatText(p.x, 0.4, p.z, `−${e.amount}`, '#ff8a75');
      } else if (e.kind === 'engage') {
        const p = actorPosByCard(e.card);
        spawnShockwave(p.x, 0.08, p.z, 0xff5533, 2.2, 0.62, false);
      } else if (e.kind === 'shadow') {
        const p = actorPosByCard(e.card);
        triggerShadowFlipVfx(p);
      } else if (e.kind === 'quest') {
        triggerQuestAdvanceVfx();
      } else if (e.kind === 'travel' || e.kind === 'explore') {
        const p = S?.loc ? actorPosByCard(publicFace(S.loc)) : new THREE.Vector3(-5.3, 0.1, -4.4);
        spawnShockwave(p.x, 0.1, p.z, 0x9cf7c4, 2.6, 0.75, false);
        spawnBurst(p.x, 0.2, p.z, 0xffe28a, 24, 1.8, 2.4);
      } else if (e.kind === 'refresh') {
        activeAnims.push({ kind: 'dawn', t: 0, dur: 1.1 });
      } else if (e.kind === 'win') {
        triggerVictoryVfx();
      } else if (e.kind === 'loss') {
        spawnBurst(0, 0.5, 0, 0xff4028, 60, 3.8, 2.2);
      }
    }
    ensureLoop();
  }

  // --- Pointer Raycasting, Tooltips & Camera Controls ---

  function pickAtPointer(clientX, clientY) {
    if (!isBoard3D() || modal.open) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(clickables, false);
    return hits.length ? hits[0].object : null;
  }

  function show3DTip(c, cx, cy) {
    if (!c || modal.open) { hideTip(); return; }
    const html = duoPlaying ? desc2(c) : details(c) + (S.hand?.includes(c) && P?.mode === 'window' && reason(c) ? '<div class="warn">' + reason(c) + '</div>' : '');
    tip.innerHTML = html;
    tip.hidden = false;
    const w = tip.offsetWidth || 290, h = tip.offsetHeight || 220;
    tip.style.left = Math.max(8, cx + 22 + w < window.innerWidth ? cx + 18 : cx - w - 18) + 'px';
    tip.style.top = Math.max(8, Math.min(cy - 20, window.innerHeight - h - 12)) + 'px';
  }

  function clearLongPress() {
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = 0; }
  }

  function bindEvents(canvas) {
    window.addEventListener('resize', () => {
      if (!ready) return;
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      updateCameraTargets();
      ensureLoop();
    });

    window.addEventListener('pointermove', ev => {
      pointerClient = [ev.clientX, ev.clientY];
      mouseNDC = [(ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1, (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1];
      if (!ready) return;

      if (activePointers.has(ev.pointerId)) {
        activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      }

      // Two-finger pinch-to-zoom & simultaneous pan on touch devices
      if (activePointers.size >= 2 && isBoard3D()) {
        clearLongPress();
        const pts = [...activePointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        if (pinchStartDist > 10 && dist > 10) {
          const ratio = pinchStartDist / dist;
          userZoom = Math.max(0.62, Math.min(1.48, pinchStartZoom * ratio));
          userPanX = Math.max(-5.8, Math.min(5.8, pinchPanStart[0] - (midX - pinchMid[0]) * 0.016));
          userPanZ = Math.max(-4.2, Math.min(4.6, pinchPanStart[1] - (midY - pinchMid[1]) * 0.016));
          dragMoved = true;
          camCue = null;
          updateCameraTargets();
          ensureLoop();
        }
        return;
      }

      // 1-finger or mouse tabletop pan (including touch drag starting on a card once moved > 10px)
      if (isDragging && isBoard3D()) {
        const dx = ev.clientX - dragStart[0], dy = ev.clientY - dragStart[1];
        const threshold = ev.pointerType === 'touch' ? 10 : 5;
        if (Math.hypot(dx, dy) > threshold) {
          dragMoved = true;
          clearLongPress();
        }
        if (dragMoved || ev.pointerType !== 'touch') {
          const panSpeed = ev.pointerType === 'touch' ? 0.017 : 0.014;
          userPanX = Math.max(-5.8, Math.min(5.8, panStart[0] - dx * panSpeed));
          userPanZ = Math.max(-4.2, Math.min(4.6, panStart[1] - dy * panSpeed));
          camCue = null;
          updateCameraTargets();
          ensureLoop();
        }
        return;
      }

      if (!isBoard3D() || ev.pointerType === 'touch') return;
      const obj = ev.target === canvas ? pickAtPointer(ev.clientX, ev.clientY) : null;
      if (obj !== hoveredHit) {
        hoveredHit = obj;
        canvas.classList.toggle('hovering3d', !!obj);
        const actor = obj?.userData?.actor;
        if (actor?.hitData?.card && cache.has(actor.hitData.u)) {
          show3DTip(cache.get(actor.hitData.u), ev.clientX, ev.clientY);
        } else {
          hideTip();
        }
        ensureLoop();
      } else if (hoveredHit?.userData?.actor?.hitData?.u && !tip.hidden) {
        show3DTip(cache.get(hoveredHit.userData.actor.hitData.u), ev.clientX, ev.clientY);
      }
    });

    canvas.addEventListener('pointerdown', ev => {
      if (!isBoard3D() || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      // Start 2-finger pinch-to-zoom immediately when second finger touches down
      if (activePointers.size >= 2) {
        clearLongPress();
        const pts = [...activePointers.values()];
        pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchStartZoom = userZoom;
        pinchMid = [(pts[0].x + pts[1].x) * 0.5, (pts[0].y + pts[1].y) * 0.5];
        pinchPanStart = [userPanX, userPanZ];
        isDragging = false;
        dragMoved = true;
        camCue = null;
        return;
      }

      const obj = pickAtPointer(ev.clientX, ev.clientY);
      const isTouch = ev.pointerType === 'touch';
      dragMoved = false;
      dragStart = [ev.clientX, ev.clientY];
      panStart = [userPanX, userPanZ];

      if (!obj || isTouch) {
        isDragging = true;
        if (!obj) {
          camCue = null;
          canvas.classList.add('dragging3d');
        }
      }

      // Touch long-press (420ms) on any 3D card -> full card inspection modal + gentle haptic
      clearLongPress();
      if (isTouch && obj?.userData?.actor?.hitData?.type === 'card') {
        const cardUid = obj.userData.actor.hitData.u;
        longPressTimer = setTimeout(() => {
          longPressTimer = 0;
          if (dragMoved || !isBoard3D() || modal.open) return;
          const cardObj = cache.get(cardUid);
          if (!cardObj) return;
          suppressNextClick = true;
          isDragging = false;
          try { navigator.vibrate?.(18); } catch {}
          hideTip();
          (duoPlaying ? coRead : detailPage)(cardObj);
        }, 420);
      }
    });

    const endPointer = ev => {
      clearLongPress();
      const wasMulti = activePointers.size >= 2;
      activePointers.delete(ev.pointerId);
      if (wasMulti && activePointers.size < 2) {
        pinchStartDist = 0;
        suppressNextClick = true;
        setTimeout(() => { suppressNextClick = false; }, 160);
      }
      if (isDragging && activePointers.size === 0) {
        isDragging = false;
        canvas.classList.remove('dragging3d');
      }
      // Double-tap empty table on touch -> reset camera zoom & pan
      if (ev.type === 'pointerup' && ev.pointerType === 'touch' && !dragMoved && !suppressNextClick && !modal.open && isBoard3D()) {
        const obj = pickAtPointer(ev.clientX, ev.clientY);
        if (!obj) {
          const now = performance.now();
          if (now - lastTapTime < 320 && Math.hypot(ev.clientX - lastTapPos[0], ev.clientY - lastTapPos[1]) < 42) {
            userZoom = 1; userPanX = 0; userPanZ = 0; camCue = null;
            updateCameraTargets();
            ensureLoop();
            lastTapTime = 0;
          } else {
            lastTapTime = now;
            lastTapPos = [ev.clientX, ev.clientY];
          }
        }
      }
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('click', ev => {
      if (suppressNextClick) { suppressNextClick = false; dragMoved = false; return; }
      if (!isBoard3D() || dragMoved || modal.open) { dragMoved = false; return; }
      const obj = pickAtPointer(ev.clientX, ev.clientY);
      if (!obj) return;
      hideTip();
      if (obj.userData.zoneAct) { obj.userData.zoneAct(); return; }
      const hit = obj.userData.actor?.hitData;
      if (hit?.type === 'card' && hit.u != null) {
        action((duoPlaying ? 'co-card-' : 'c') + hit.u);
      }
    });

    canvas.addEventListener('dblclick', ev => {
      if (!isBoard3D()) return;
      const obj = pickAtPointer(ev.clientX, ev.clientY);
      if (!obj) {
        userZoom = 1; userPanX = 0; userPanZ = 0; camCue = null;
        updateCameraTargets();
        ensureLoop();
      }
    });

    canvas.addEventListener('contextmenu', ev => {
      if (!isBoard3D()) return;
      const obj = pickAtPointer(ev.clientX, ev.clientY);
      const hit = obj?.userData?.actor?.hitData;
      if (hit?.type === 'card' && cache.has(hit.u)) {
        ev.preventDefault();
        hideTip();
        (duoPlaying ? coRead : detailPage)(cache.get(hit.u));
      }
    });

    canvas.addEventListener('wheel', ev => {
      if (!isBoard3D()) return;
      ev.preventDefault();
      camCue = null;
      userZoom = Math.max(0.62, Math.min(1.48, userZoom + Math.sign(ev.deltaY) * 0.065));
      updateCameraTargets();
      ensureLoop();
    }, { passive: false });

    document.addEventListener('focusin', ev => {
      const el = ev.target?.closest?.('.card[data-u]');
      focusedUid = el ? +el.dataset.u : null;
      if (ready) ensureLoop();
    });
  }

  // --- Main Render & Physics Tick ---

  function ensureLoop() {
    if (!rafId && ready && !document.hidden) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    rafId = 0;
    if (!ready || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const tSec = now * 0.001;
    const fast = reducedMotion();
    const k = fast ? 1 : 1 - Math.exp(-11 * dt);
    let busy = false;

    // Camera smooth glide + cinematic cue choreography + mouse parallax + combat micro-shake
    const px = !fast ? mouseNDC[0] * (isBoard3D() ? 0.18 : 0.45) : 0;
    const py = !fast ? -mouseNDC[1] * (isBoard3D() ? 0.12 : 0.25) : 0;
    let goalPos = targetCamPos.clone().add(new THREE.Vector3(px, py, 0));
    let goalLook = targetCamLook.clone();
    if (camCue && !fast) {
      camCue.t += dt;
      const total = camCue.inDur + camCue.hold + camCue.outDur;
      if (camCue.t >= total) {
        camCue = null;
      } else {
        let w = 1;
        if (camCue.t < camCue.inDur) {
          const u = camCue.t / camCue.inDur;
          w = u * u * (3 - 2 * u);
        } else if (camCue.t > camCue.inDur + camCue.hold) {
          const u = (camCue.t - camCue.inDur - camCue.hold) / camCue.outDur;
          w = 1 - u * u * (3 - 2 * u);
        }
        goalPos.lerp(camCue.pos, w);
        goalLook.lerp(camCue.look, w);
        busy = true;
      }
    }
    if (camPos.distanceToSquared(goalPos) > 0.0002 || camLook.distanceToSquared(goalLook) > 0.0002) {
      camPos.lerp(goalPos, k);
      camLook.lerp(goalLook, k);
      busy = true;
    }
    const finalCam = camPos.clone();
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      finalCam.x += (Math.random() - 0.5) * shakeAmp;
      finalCam.y += (Math.random() - 0.5) * shakeAmp;
      finalCam.z += (Math.random() - 0.5) * shakeAmp;
      busy = true;
    }
    camera.position.copy(finalCam);
    camera.lookAt(camLook);

    // Card spring transforms, hover levitation & tilt
    for (const a of actors.values()) {
      const isHov = (hoveredHit && hoveredHit.userData.actor === a) || (focusedUid != null && a.uid === focusedUid);
      const goalLift = isHov ? (a.isHand ? 0.72 : 0.36) : 0;
      if (Math.abs(a.hoverLift - goalLift) > 0.002) { a.hoverLift += (goalLift - a.hoverLift) * (fast ? 1 : 1 - Math.exp(-15 * dt)); busy = true; }

      const gx = a.targetPos.x + a.lungeOffset.x;
      const gy = a.targetPos.y + a.hoverLift + a.lungeOffset.y;
      const gz = a.targetPos.z + (isHov && a.isHand ? -0.58 : 0) + a.lungeOffset.z;
      if (Math.hypot(a.pos.x - gx, a.pos.y - gy, a.pos.z - gz) > 0.002) {
        a.pos.x += (gx - a.pos.x) * k;
        a.pos.y += (gy - a.pos.y) * k;
        a.pos.z += (gz - a.pos.z) * k;
        busy = true;
      }

      const grx = isHov && a.isHand ? 0.86 : a.targetRot.x + (isHov ? -mouseNDC[1] * 0.14 : 0);
      const gry = isHov && a.isHand ? 0 : a.targetRot.y;
      const grz = isHov && a.isHand ? 0 : a.targetRot.z + (isHov ? -mouseNDC[0] * 0.14 : 0);
      if (Math.hypot(a.rot.x - grx, a.rot.y - gry, a.rot.z - grz) > 0.002) {
        a.rot.x += (grx - a.rot.x) * k;
        a.rot.y += (gry - a.rot.y) * k;
        a.rot.z += (grz - a.rot.z) * k;
        busy = true;
      }

      const gs = a.targetScale * (isHov ? (a.isHand ? 1.18 : 1.09) : 1);
      if (Math.abs(a.scale - gs) > 0.002) { a.scale += (gs - a.scale) * k; busy = true; }

      a.group.position.copy(a.pos);
      a.group.rotation.copy(a.rot);
      a.group.scale.setScalar(a.scale);

      if (a.beacon.visible && !fast) {
        a.beacon.position.y = 0.55 + Math.sin(tSec * 4.2) * 0.12;
        a.beacon.rotation.y = tSec * 2.4;
        busy = true;
      }
      if (a.haloMat.opacity > 0 && !fast) {
        a.halo.scale.setScalar(1 + Math.sin(tSec * 3.5 + (a.uid || 0)) * 0.025);
        busy = true;
      }
    }

    // Threat dial gear & Coop first-player flag
    const dAct = zoneActors.get('dial');
    if (dAct?.group.visible && Math.abs(dAct.angle - dAct.targetAngle) > 0.002) {
      dAct.angle += (dAct.targetAngle - dAct.angle) * k;
      dAct.pointer.rotation.y = -dAct.angle;
      busy = true;
    }
    const flag = zoneActors.get('flag');
    if (flag?.group.visible) {
      flag.group.position.lerp(flag.targetPos, k);
      if (!fast) {
        flag.cloth.rotation.y = Math.sin(tSec * 3.2) * 0.18;
        busy = true;
      }
    }

    // Active combat & iconic cinematic animations (lunges, arrows, beams, vortices, vines, wards, shadow flips, dawn)
    for (let i = activeAnims.length - 1; i >= 0; i--) {
      const an = activeAnims[i];
      an.t += dt;
      busy = true;
      if (an.t < 0) continue;
      const p = Math.min(1, an.t / an.dur);
      if (an.kind === 'lunge') {
        const wave = Math.sin(p * Math.PI);
        an.actor.lungeOffset.set(an.delta.x * wave, wave * 0.85, an.delta.z * wave);
        if (p >= 1) { an.actor.lungeOffset.set(0, 0, 0); activeAnims.splice(i, 1); }
      } else if (an.kind === 'arrow') {
        an.grp.visible = true;
        const arc = an.arc ?? 2.1;
        const cur = an.from.clone().lerp(an.to, p);
        cur.y += 0.4 + Math.sin(p * Math.PI) * arc;
        const nxtP = Math.min(1, p + 0.05);
        const nxt = an.from.clone().lerp(an.to, nxtP);
        nxt.y += 0.4 + Math.sin(nxtP * Math.PI) * arc;
        an.grp.position.copy(cur);
        an.grp.lookAt(nxt);
        if (an.t >= (an.nextTrail || 0) && p < 0.96) {
          an.nextTrail = an.t + 0.032;
          spawnBurst(cur.x, cur.y, cur.z, an.trailColor || 0x7effc6, 2, 0.45, 0.35);
        }
        if (p >= 1) { fxGroup.remove(an.grp); disposeGroupTree(an.grp); activeAnims.splice(i, 1); }
      } else if (an.kind === 'beam') {
        const fade = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.84;
        const sc = 0.72 + p * 0.55;
        an.grp.scale.set(sc, 1, sc);
        an.grp.rotation.y = p * 2.2;
        an.outerMat.opacity = 0.52 * fade;
        an.innerMat.opacity = 0.42 * fade;
        an.ring.scale.setScalar(0.85 + p * 1.45);
        an.ringMat.opacity = 0.68 * fade;
        if (p >= 1) { fxGroup.remove(an.grp); disposeGroupTree(an.grp); activeAnims.splice(i, 1); }
      } else if (an.kind === 'vortex') {
        for (const it of an.items) {
          const lp = Math.max(0, Math.min(1, (p - it.delay) / Math.max(0.1, 1 - it.delay)));
          const r = it.rad * (1 - lp * 0.52);
          const ang = it.ang0 + lp * it.spin;
          it.mesh.position.set(Math.cos(ang) * r, lp * it.rise, Math.sin(ang) * r);
          const s = it.baseSize * (0.55 + Math.sin(lp * Math.PI) * 0.95);
          it.mesh.scale.set(s, s, 1);
          it.mesh.material.opacity = Math.sin(lp * Math.PI) * 0.9;
        }
        if (p >= 1) {
          fxGroup.remove(an.grp);
          an.items.forEach(it => it.mesh.material.dispose());
          activeAnims.splice(i, 1);
        }
      } else if (an.kind === 'vines') {
        const cinch = p < 0.45 ? 1.55 - (p / 0.45) * 0.62 : 0.93;
        const fade = p < 0.72 ? 1 : 1 - (p - 0.72) / 0.28;
        for (const c of an.coils) {
          c.mesh.scale.setScalar(cinch);
          c.mesh.rotation.z = p * (c.idx % 2 ? 3.8 : -3.4);
          c.mesh.position.y = c.baseY + Math.sin(p * Math.PI) * 0.35;
          c.mesh.material.opacity = 0.9 * fade;
        }
        if (p >= 1) { fxGroup.remove(an.grp); disposeGroupTree(an.grp); activeAnims.splice(i, 1); }
      } else if (an.kind === 'ward') {
        const sc = 0.55 + Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5) * 0.68;
        const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
        an.grp.scale.setScalar(sc);
        an.grp.rotation.y = p * 2.6;
        an.domeMat.opacity = 0.44 * fade;
        an.rimMat.opacity = 0.88 * fade;
        if (p >= 1) { fxGroup.remove(an.grp); disposeGroupTree(an.grp); activeAnims.splice(i, 1); }
      } else if (an.kind === 'shadowFlip') {
        const lift = p < 0.32 ? p / 0.32 : (p < 0.76 ? 1 : 1 - (p - 0.76) / 0.24);
        const flipP = Math.max(0, Math.min(1, (p - 0.16) / 0.44));
        const easeFlip = flipP * flipP * (3 - 2 * flipP);
        an.grp.position.y = 0.24 + lift * 1.85;
        an.cardMesh.rotation.x = Math.PI / 2 - easeFlip * Math.PI;
        an.cardMesh.rotation.z = Math.sin(p * Math.PI) * 0.18;
        an.grp.scale.setScalar(0.95 + lift * 0.26);
        const fade = p < 0.78 ? 1 : 1 - (p - 0.78) / 0.22;
        an.mats.forEach(m => { m.opacity = 0.94 * fade; });
        an.auraMat.opacity = 0.85 * fade;
        if (an.t >= (an.nextTrail || 0) && p < 0.8) {
          an.nextTrail = an.t + 0.08;
          spawnBurst(an.grp.position.x, an.grp.position.y, an.grp.position.z, 0xc23bff, 3, 1.1, 0.7);
        }
        if (p >= 1) {
          spawnBurst(an.grp.position.x, an.grp.position.y, an.grp.position.z, 0xb83dff, 16, 2.2, 1.3);
          fxGroup.remove(an.grp);
          disposeGroupTree(an.grp);
          activeAnims.splice(i, 1);
        }
      } else if (an.kind === 'cineLight') {
        if (cineLight) cineLight.intensity = Math.sin(p * Math.PI) * an.peak;
        if (p >= 1) { if (cineLight) cineLight.intensity = 0; activeAnims.splice(i, 1); }
      } else if (an.kind === 'dawn') {
        dawnLight.intensity = Math.sin(p * Math.PI) * 5.5;
        dawnLight.position.x = -10 + p * 20;
        if (p >= 1) { dawnLight.intensity = 0; activeAnims.splice(i, 1); }
      }
    }

    // Particles, Shockwaves & Floating Damage Numbers
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life += dt;
      busy = true;
      if (pt.life >= pt.maxLife) {
        fxGroup.remove(pt.mesh);
        pt.mesh.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      const r = 1 - pt.life / pt.maxLife;
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.03, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.material.opacity = r * 0.92;
      const sz = (pt.baseSize || 0.26) * (0.45 + r * 0.85);
      pt.mesh.scale.set(sz, sz, 1);
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life += dt;
      busy = true;
      const p = sw.life / sw.dur;
      if (p >= 1) {
        fxGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        shockwaves.splice(i, 1);
        continue;
      }
      const s = sw.dome ? (0.8 + p * 0.55) : (0.35 + p * sw.maxRadius);
      sw.mesh.scale.setScalar(s);
      sw.mesh.material.opacity = (sw.dome ? 0.58 : 0.88) * (1 - p);
    }

    for (let i = floatLabels.length - 1; i >= 0; i--) {
      const fl = floatLabels[i];
      fl.life += dt;
      busy = true;
      const p = fl.life / fl.dur;
      if (p >= 1) {
        fxGroup.remove(fl.sprite);
        fl.tex.dispose();
        fl.sprite.material.dispose();
        floatLabels.splice(i, 1);
        continue;
      }
      fl.sprite.position.y += dt * 1.15;
      fl.sprite.material.opacity = p < 0.2 ? p * 5 : 1 - (p - 0.2) / 0.8;
    }

    // Scenario & Active Location ambient life (fireflies/wind, Anduin river & reeds, Dol Guldur flames, marsh wisps, enchanted stream)
    if (!fast) {
      const arr = motes.geometry.attributes.position.array;
      for (let i = 0; i < moteData.length; i++) {
        const md = moteData[i];
        if (moteDriftX) {
          md.x += moteDriftX * dt * (0.7 + md.speed * 0.5);
          if (md.x > 13) md.x = -13;
        }
        arr[i * 3] = md.x + Math.sin(tSec * md.speed + md.phase) * 0.65;
        arr[i * 3 + 1] = md.y + Math.cos(tSec * md.speed * 0.8 + md.phase) * 0.45;
      }
      motes.geometry.attributes.position.needsUpdate = true;
      if (waterMesh.visible) {
        waterMesh.position.z = -15.5 + Math.sin(tSec * 1.1) * 0.25;
      }
      if (activeTheme === 1) {
        if (locFx.anduinRip?.material?.map) locFx.anduinRip.material.map.offset.x = (tSec * 0.08) % 1;
        for (const rn of reedNodes) rn.grp.rotation.z = Math.sin(tSec * 1.6 + rn.phase) * 0.09;
      }
      if (activeTheme === 2) {
        const boost = activeLocId === 114 ? 1.45 : 1;
        torchA.intensity = (3.1 + Math.sin(tSec * 13) * 0.5 + Math.cos(tSec * 23) * 0.25) * boost;
        torchB.intensity = (3.1 + Math.cos(tSec * 15) * 0.5 + Math.sin(tSec * 19) * 0.25) * boost;
        for (const bf of brazierFlames) {
          const flk = 0.85 + Math.sin(tSec * 14 + bf.phase) * 0.22 + Math.cos(tSec * 21 + bf.phase) * 0.12;
          bf.outer.scale.set(1, flk * boost, 1);
          bf.inner.scale.set(1, (0.9 + Math.cos(tSec * 17 + bf.phase) * 0.2) * boost, 1);
        }
      }
      if (locFx.streamFx?.visible && locFx.streamTex) {
        locFx.streamTex.offset.x = (tSec * 0.16) % 1;
      }
      if (locFx.necroFx?.visible && locFx.necroRing) {
        locFx.necroRing.rotation.z = tSec * 0.25;
        locFx.necroRing.material.opacity = 0.28 + Math.sin(tSec * 2.4) * 0.14;
      }
      if (locFx.wispFx?.visible) {
        for (const wn of wispNodes) {
          wn.sp.position.x = wn.bx + Math.sin(tSec * 0.9 + wn.phase) * 0.8;
          wn.sp.position.y = 0.75 + Math.sin(tSec * 1.7 + wn.phase) * 0.35;
          wn.sp.position.z = wn.bz + Math.cos(tSec * 0.8 + wn.phase) * 0.6;
        }
      }
      busy = true;
    }

    renderer.render(scene, camera);
    if (busy) ensureLoop();
  }

  function boot() {
    if (!hasThree) return;
    const origCanvas = document.querySelector?.('#world');
    if (!origCanvas || typeof origCanvas.getContext !== 'function') return;
    let canvas = origCanvas;
    if (origCanvas.parentNode && typeof document.createElement === 'function') {
      const fresh = document.createElement('canvas');
      fresh.id = 'world';
      fresh.setAttribute('aria-hidden', 'true');
      origCanvas.parentNode.replaceChild(fresh, origCanvas);
      canvas = fresh;
    }
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch {
      if (canvas !== origCanvas && canvas.parentNode) canvas.parentNode.replaceChild(origCanvas, canvas);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth || 1280, window.innerHeight || 800);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 800), 0.3, 90);
    camPos = new THREE.Vector3(0, 11.4, 9.8);
    camLook = new THREE.Vector3(0, 0, 0.95);
    targetCamPos = camPos.clone();
    targetCamLook = camLook.clone();
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();

    initSharedAssets();
    loadEmbeddedPortraits();
    buildEnvironment();
    bindEvents(canvas);
    document.body.classList.add('webgl3d');
    ready = true;

    document.addEventListener('visibilitychange', () => { if (!document.hidden) ensureLoop(); });
    sync();
  }

  function stats() {
    return {
      ready,
      board3d: isBoard3D(),
      cards: actors.size,
      handCards: [...actors.values()].filter(a => a.isHand).length,
      clickables: clickables.length,
      anims: activeAnims.length + particles.length + shockwaves.length + floatLabels.length,
      theme: activeTheme,
      activeLoc: activeLocId,
      portraitsLoaded: portraitUrls.size,
      portraitsDecoded: portraitImgs.size,
      arenasLoaded: arenaUrls.size,
      arenasDecoded: arenaImgs.size,
      cineCount,
      camCueActive: !!camCue,
      camPreset,
      userZoom: +userZoom.toFixed(3),
      userPanX: +userPanX.toFixed(3),
      userPanZ: +userPanZ.toFixed(3),
      hudFolded,
      v2Entities: lastV2Projection ? Object.keys(lastV2Projection.state.entities).length : 0
    };
  }

  function syncV2Bridge() {
    if (typeof EngineV2 !== 'undefined' && EngineV2.projectLiveTableToV2 && S) {
      lastV2Projection = EngineV2.projectLiveTableToV2(S, {
        combatTarget: P?.enemy || null,
        isCoop: typeof duoPlaying !== 'undefined' && !!duoPlaying
      });
    } else {
      lastV2Projection = null;
    }
    return lastV2Projection;
  }

  return { boot, sync: () => { syncV2Bridge(); return sync(); }, enqueueEvents, playSoloFx, previewCinematic, setHudFolded, isBoard3D, isReady: () => ready, getV2Projection: () => lastV2Projection || syncV2Bridge(), stats };
})();
if (typeof window !== 'undefined') window.Stage3D = Stage3D;

// Hook cleanly into UI lifecycle & scene events without altering rules engine determinism
{
  defaults8.table3d = true;
  if (prefs.table3d === undefined) prefs.table3d = true;

  const baseApplyPrefs = applyPrefs;
  applyPrefs = function () {
    baseApplyPrefs();
    Stage3D.sync();
  };

  const basePaint = paint;
  paint = function (animate = true) {
    basePaint(animate);
    Stage3D.sync();
  };

  const baseEffects = effects;
  effects = function (before, oldCards) {
    if (Stage3D.isBoard3D()) {
      Stage3D.playSoloFx(S?.fx);
      return;
    }
    return baseEffects(before, oldCards);
  };

  const baseDbBegin = dbBegin;
  dbBegin = function (x) {
    baseDbBegin(x);
    Stage3D.sync();
  };

  const baseShowDuo = showDuo;
  showDuo = function () {
    baseShowDuo();
    Stage3D.sync();
  };

  const baseLockDuo = lockDuo;
  lockDuo = function () {
    baseLockDuo();
    Stage3D.sync();
  };

  const baseMain8 = main8;
  main8 = function () {
    baseMain8();
    Stage3D.sync();
  };

  const baseShowSetup = showSetup;
  showSetup = function (move = false) {
    baseShowSetup(move);
    Stage3D.sync();
  };

  const baseRenderLobby = renderLobby;
  renderLobby = function () {
    baseRenderLobby();
    Stage3D.sync();
  };

  const baseShowRest = showRest;
  showRest = function (persist = true) {
    baseShowRest(persist);
    Stage3D.sync();
  };

  const baseResolveWithScenes = resolveWithScenes;
  resolveWithScenes = function (run) {
    const captured = [];
    baseResolveWithScenes(() => {
      const prev = sceneListener;
      sceneListener = e => { captured.push(e); if (prev) prev(e); };
      run();
    });
    Stage3D.enqueueEvents(captured);
  };

  const basePresentScenes = presentScenes;
  presentScenes = function (list, demo = false) {
    if (demo && list?.length) Stage3D.enqueueEvents([list[0]]);
    basePresentScenes(list, demo);
  };

  const baseReplayScene = replayScene;
  replayScene = function () {
    if (lastScenes.length) Stage3D.enqueueEvents(lastScenes);
    baseReplayScene();
  };

  const baseSettings8 = settings8;
  settings8 = function () {
    baseSettings8();
    if (typeof modal.innerHTML === 'string') {
      const marker = '<div class="cap">Grafis dan aksesibilitas</div>';
      const btnHtml = `<button class="toggle8" data-act="v8-set-table3d" aria-pressed="${!!prefs.table3d}"><span>Meja 3D (Three.js)<small>Meja kayu 3D interaktif, pencahayaan skenario, token fisik, dan animasi hidup</small></span><i></i></button>`;
      modal.innerHTML = modal.innerHTML.replace(marker, marker + btnHtml);
    }
  };

  const baseAction = action;
  action = function (a) {
    if (a === 'toggle-3d') {
      prefs.table3d = !prefs.table3d;
      applyPrefs();
      return;
    }
    return baseAction(a);
  };

  Stage3D.boot();
}

