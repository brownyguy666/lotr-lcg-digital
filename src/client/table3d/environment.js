// @lotr/client/table3d/environment — 3D Tabletop Geometry, 14-Scenario Lighting Themes, Location FX & HUD
  function buildEnvironment() {
    tableGroup = new THREE.Group();
    boardGroup = new THREE.Group();
    fxGroup = new THREE.Group();
    envGroup = new THREE.Group();
    scene.add(envGroup, tableGroup, boardGroup, fxGroup);

    // Sculpted Tabletop with Dynamic Scenario Oil-Painted Playmat
    const { map, bump } = makeWoodTextures();
    fallbackTableMap = map;
    tableTopMat = new THREE.MeshStandardMaterial({
      map: fallbackTableMap, bumpMap: bump, bumpScale: 0.028, roughness: 0.68, metalness: 0.08
    });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(24, 0.5, 15.5), tableTopMat);
    tableTop.position.set(0, -0.26, 0.2);
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    // Build 3 Scenario-Specific 3D Landmarks (Mirkwood, Anduin, Dol Guldur)
    const webTex = makeWebTexture();
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x1e1812, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x0f2a1f, roughness: 0.88 });
    const mossStoneMat = new THREE.MeshStandardMaterial({ color: 0x29362e, roughness: 0.9 });

    // 0: Mirkwood 3D gnarled ancient oaks, mossy boulders & subtle corner cobwebs
    const mirkGrp = new THREE.Group();
    for (const [x, z, s] of [[-11.6, -7.2, 1.15], [11.6, -7.1, 1.1], [-12.0, 5.2, 0.95], [12.0, 5.4, 0.95]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.58 * s, 3.8 * s, 7), barkMat);
      trunk.position.set(x, 1.6 * s, z);
      trunk.rotation.z = x < 0 ? -0.18 : 0.18;
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 * s, 0), leafMat);
      canopy.position.set(x * 0.94, 3.6 * s, z * 0.94);
      canopy.scale.set(1.2, 0.65, 1.2);
      mirkGrp.add(trunk, canopy);
    }
    for (const [x, z, r] of [[-10.4, -5.8, 0.52], [10.6, -5.6, 0.46], [-10.8, 3.6, 0.42], [10.9, 3.9, 0.4]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mossStoneMat);
      rock.position.set(x, r * 0.35, z);
      rock.scale.set(1.2, 0.65, 1.0);
      mirkGrp.add(rock);
    }
    const baseWebMat = new THREE.MeshBasicMaterial({ map: webTex, color: 0xc2ecff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [x, z, rz] of [[-10.3, -5.9, 0], [10.3, -5.9, -Math.PI / 2], [10.3, 6.2, Math.PI], [-10.3, 6.2, Math.PI / 2]]) {
      const wb = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), baseWebMat);
      wb.rotation.set(-Math.PI / 2, 0, rz);
      wb.position.set(x, 0.03, z);
      mirkGrp.add(wb);
    }
    envGroup.add(mirkGrp);

    // 1: Anduin 3D shimmering river channel, swaying golden reeds & riverside boulders
    const anduinGrp = new THREE.Group();
    const riverOverlayTex = makeStreamTexture();
    const riverRipMat = new THREE.MeshBasicMaterial({ map: riverOverlayTex, color: 0x8be2ff, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending });
    const riverRip = new THREE.Mesh(new THREE.PlaneGeometry(23.2, 3.8), riverRipMat);
    riverRip.rotation.x = -Math.PI / 2;
    riverRip.position.set(0, 0.022, -4.4);
    anduinGrp.add(riverRip);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0xb8964c, roughness: 0.85 });
    reedNodes = [];
    for (const [bx, bz] of [[-11.2, -5.4], [-10.8, -4.6], [11.2, -5.3], [10.7, -4.5], [-11.3, 4.8], [11.3, 4.9]]) {
      const cl = new THREE.Group();
      cl.position.set(bx, 0, bz);
      for (let j = 0; j < 5; j++) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 1.15 + (j % 3) * 0.28, 5), reedMat);
        stalk.position.set((j - 2) * 0.14, 0.55, ((j * 7) % 3 - 1) * 0.12);
        stalk.rotation.z = (j - 2) * 0.08;
        cl.add(stalk);
      }
      anduinGrp.add(cl);
      reedNodes.push({ grp: cl, phase: bx * 0.7 + bz });
    }
    anduinGrp.visible = false;
    envGroup.add(anduinGrp);

    // 2: Dol Guldur 3D obsidian dungeon pillars, 4 flaming iron corner braziers & northern gate mist
    const dgGrp = new THREE.Group();
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1e2128, roughness: 0.72, metalness: 0.32 });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.45, metalness: 0.78 });
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
    const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
    brazierFlames = [];
    for (const [bx, bz] of [[-10.8, -6.1], [10.8, -6.1], [-10.8, 6.2], [10.8, 6.2]]) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.42, 8), darkIronMat);
      bowl.position.set(bx, 0.22, bz);
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 7), flameOuterMat);
      outer.position.set(bx, 0.75, bz);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.52, 6), flameCoreMat);
      inner.position.set(bx, 0.64, bz);
      dgGrp.add(bowl, outer, inner);
      brazierFlames.push({ outer, inner, baseY: 0.75, phase: bx + bz });
    }
    for (const px of [-9.4, -4.4, 4.4, 9.4]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.6, 0.75), obsidianMat);
      col.position.set(px, 1.5, -7.85);
      dgGrp.add(col);
    }
    const dgGateGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 4.4),
      new THREE.MeshBasicMaterial({ map: moteTex, color: 0x8b4cff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    dgGateGlow.rotation.x = -Math.PI / 2;
    dgGateGlow.position.set(0, 0.025, -6.2);
    dgGrp.add(dgGateGlow);
    dgGrp.visible = false;
    envGroup.add(dgGrp);

    // 3: The Oath (MEC102) — Charred Woodmen Timber & Glowing Campfire Embers
    const oathGrp = new THREE.Group();
    const charredMat = new THREE.MeshStandardMaterial({ color: 0x1b120d, roughness: 0.95 });
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff7722, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [x, z, s] of [[-11.4, -6.9, 1.1], [11.4, -6.8, 1.05], [-11.8, 5.2, 0.9], [11.8, 5.1, 0.95]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.5 * s, 3.6 * s, 7), charredMat);
      trunk.position.set(x, 1.55 * s, z);
      trunk.rotation.z = x < 0 ? -0.22 : 0.22;
      const ember = new THREE.Mesh(new THREE.ConeGeometry(0.24 * s, 0.72 * s, 6), emberMat);
      ember.position.set(x * 0.9, 0.48, z * 0.9);
      oathGrp.add(trunk, ember);
    }
    const oathWash = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 5.0),
      new THREE.MeshBasicMaterial({ map: moteTex, color: 0xff7a2b, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    oathWash.rotation.x = -Math.PI / 2;
    oathWash.position.set(0, 0.025, -5.8);
    oathGrp.add(oathWash);
    oathGrp.visible = false;
    envGroup.add(oathGrp);

    // 4: The Caves of Nibin-Dûm (MEC102) — Subterranean Stalagmites & Glowing Dwarven Crystal Clusters
    const nibinGrp = new THREE.Group();
    const caveRockMat = new THREE.MeshStandardMaterial({ color: 0x162229, roughness: 0.88, metalness: 0.18 });
    const crystalMat = new THREE.MeshBasicMaterial({ color: 0x3ef2cf, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [x, z, h] of [[-11.0, -6.4, 3.2], [11.0, -6.4, 3.1], [-11.4, 5.4, 2.5], [11.4, 5.5, 2.6], [-5.2, -7.8, 2.9], [5.2, -7.8, 2.8]]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.62, h, 6), caveRockMat);
      spire.position.set(x, h * 0.45, z);
      const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), crystalMat);
      crys.position.set(x * 0.91, 0.65, z * 0.91);
      crys.scale.set(0.75, 1.55, 0.75);
      nibinGrp.add(spire, crys);
    }
    const nibinGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(13.0, 4.8),
      new THREE.MeshBasicMaterial({ map: moteTex, color: 0x2de6c5, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    nibinGlow.rotation.x = -Math.PI / 2;
    nibinGlow.position.set(0, 0.025, -5.9);
    nibinGrp.add(nibinGlow);
    nibinGrp.visible = false;
    envGroup.add(nibinGrp);

    scenarioProps = [mirkGrp, anduinGrp, dgGrp, oathGrp, nibinGrp];
    locFx.anduinRip = riverRip;

    // Build Dynamic Active Location FX Layer (reacts to all 12 Location cards in S.loc!)
    const locGrp = new THREE.Group();
    envGroup.add(locGrp);

    const tintMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const tintPlane = new THREE.Mesh(new THREE.PlaneGeometry(23.6, 15.1), tintMat);
    tintPlane.rotation.x = -Math.PI / 2;
    tintPlane.position.set(0, 0.018, 0.2);
    locGrp.add(tintPlane);

    // Great Forest Web expanded glowing cobweb nets
    const webFx = new THREE.Group();
    const bigWebMat = new THREE.MeshBasicMaterial({ map: webTex, color: 0xc2f6ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [x, z, rz] of [[-9.2, -5.0, 0], [9.2, -5.0, -Math.PI / 2], [9.2, 5.2, Math.PI], [-9.2, 5.2, Math.PI / 2]]) {
      const wb = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), bigWebMat);
      wb.rotation.set(-Math.PI / 2, 0, rz);
      wb.position.set(x, 0.036, z);
      webFx.add(wb);
    }
    webFx.visible = false;
    locGrp.add(webFx);

    // Enchanted Stream glowing turquoise river ribbon across the battle-line
    const streamFx = new THREE.Group();
    const streamTex = makeStreamTexture();
    const streamMat = new THREE.MeshBasicMaterial({ map: streamTex, color: 0x52fff0, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending });
    const streamMesh = new THREE.Mesh(new THREE.PlaneGeometry(23.4, 2.35), streamMat);
    streamMesh.rotation.x = -Math.PI / 2;
    streamMesh.position.set(0, 0.032, 0.05);
    streamFx.add(streamMesh);
    streamFx.visible = false;
    locGrp.add(streamFx);

    // Old Forest Road golden lantern pools
    const roadFx = new THREE.Group();
    const roadGlowMat = new THREE.MeshBasicMaterial({ map: moteTex, color: 0xffd97d, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [rx, rz] of [[-5.6, 0.1], [-1.8, -0.1], [2.1, 0.1], [5.8, -0.1]]) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), roadGlowMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(rx, 0.028, rz);
      roadFx.add(pool);
    }
    roadFx.visible = false;
    locGrp.add(roadFx);

    // Forest Gate twin dawn archway shafts
    const gateFx = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe8a6, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const gx of [-3.4, 3.4]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 6.2, 12, 1, true), beamMat);
      beam.position.set(gx, 3.0, -6.2);
      gateFx.add(beam);
    }
    gateFx.visible = false;
    locGrp.add(gateFx);

    // Necromancer's Pass dark purple pulsing arcane ring
    const necroFx = new THREE.Group();
    const necroRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.1, 36),
      new THREE.MeshBasicMaterial({ color: 0xb64aff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    necroRing.rotation.x = -Math.PI / 2;
    necroRing.position.set(0, 0.03, -0.4);
    necroFx.add(necroRing);
    necroFx.visible = false;
    locGrp.add(necroFx);

    // Gladden Fields bobbing eerie marsh will-o'-the-wisps
    const wispFx = new THREE.Group();
    wispNodes = [];
    const wispMat = new THREE.SpriteMaterial({ map: moteTex, color: 0x8dffcf, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(wispMat);
      const bx = -8.5 + i * 3.4, bz = (i % 2 ? -2.8 : 2.9);
      sp.position.set(bx, 0.95, bz);
      sp.scale.set(1.15, 1.15, 1);
      wispFx.add(sp);
      wispNodes.push({ sp, bx, bz, phase: i * 1.15 });
    }
    wispFx.visible = false;
    locGrp.add(wispFx);

    // Tower Gate fierce crimson portcullis alarm glow
    const alarmFx = new THREE.Group();
    const alarmPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 4.2),
      new THREE.MeshBasicMaterial({ map: moteTex, color: 0xff451f, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    alarmPlane.rotation.x = -Math.PI / 2;
    alarmPlane.position.set(0, 0.032, -5.6);
    alarmFx.add(alarmPlane);
    alarmFx.visible = false;
    locGrp.add(alarmFx);

    Object.assign(locFx, { tintMat, webFx, streamFx, streamTex, roadFx, gateFx, necroFx, necroRing, wispFx, alarmFx });

    // Carved Walnut & Brass Rim
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x26170e, roughness: 0.48, metalness: 0.22 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc5a059, roughness: 0.3, metalness: 0.78 });
    for (const [w, h, d, x, y, z, mat] of [
      [24.8, 0.72, 0.48, 0, -0.14, -7.6, rimMat],
      [24.8, 0.72, 0.48, 0, -0.14, 8.0, rimMat],
      [0.48, 0.72, 16.0, -12.2, -0.14, 0.2, rimMat],
      [0.48, 0.72, 16.0, 12.2, -0.14, 0.2, rimMat],
      [24.1, 0.06, 0.09, 0, 0.01, -7.32, brassMat],
      [24.1, 0.06, 0.09, 0, 0.01, 7.72, brassMat]
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      tableGroup.add(m);
    }

    // Distant Middle-earth Mountain Silhouette Ring & Pine Trees
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x0c2028, roughness: 0.95, metalness: 0.02 });
    for (let i = 0; i < 18; i++) {
      const ang = -Math.PI * 0.92 + (i / 17) * Math.PI * 0.84;
      const dist = 24 + (i % 3) * 3.5;
      const h = 6.5 + ((i * 17) % 7) * 1.35;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(4.2 + (i % 4), h, 5), ridgeMat);
      peak.position.set(Math.sin(ang) * dist, h * 0.36 - 1.5, -Math.cos(ang) * dist * 0.72 - 6);
      peak.rotation.y = i * 0.7;
      envGroup.add(peak);
    }
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x091c21, roughness: 0.9 });
    for (let i = 0; i < 34; i++) {
      const side = i < 17 ? -1 : 1;
      const x = side * (9 + (i % 9) * 1.9) + ((i * 3) % 5 - 2) * 0.8;
      const z = -9.5 - (i % 6) * 2.1;
      const h = 2.6 + (i % 5) * 0.75;
      const tree = new THREE.Mesh(new THREE.ConeGeometry(0.68 + (i % 3) * 0.18, h, 6), pineMat);
      tree.position.set(x, h * 0.42 - 0.5, z);
      envGroup.add(tree);
    }

    // Anduin Shimmering River Plane (visible in Scenario 1)
    const waterGeo = new THREE.PlaneGeometry(60, 18, 48, 16);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1a536b, emissive: 0x071e2b, roughness: 0.16, metalness: 0.72, transparent: true, opacity: 0.88
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, -0.55, -15.5);
    waterMesh.visible = false;
    envGroup.add(waterMesh);

    // Dol Guldur Iron Prisoner Cage Pad (visible when prisoner exists)
    prisonCage = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b4047, roughness: 0.45, metalness: 0.82 });
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.055, 10, 28), ironMat);
    baseRing.rotation.x = Math.PI / 2;
    prisonCage.add(baseRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), ironMat);
      bar.position.set(Math.cos(a) * 1.2, 0.26, Math.sin(a) * 1.2);
      prisonCage.add(bar);
    }
    prisonCage.visible = false;
    boardGroup.add(prisonCage);

    // Floating Atmospheric Fireflies / Embers
    const count = 110;
    const posArr = new Float32Array(count * 3);
    moteData = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 26;
      const y = 0.2 + Math.random() * 6.5;
      const z = (Math.random() - 0.5) * 18 - 1;
      posArr[i * 3] = x; posArr[i * 3 + 1] = y; posArr[i * 3 + 2] = z;
      moteData.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.35 + Math.random() * 0.75 });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const moteMat = new THREE.PointsMaterial({
      map: moteTex, color: 0xffe299, size: 0.24, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false
    });
    motes = new THREE.Points(moteGeo, moteMat);
    envGroup.add(motes);

    // Lights
    ambientLight = new THREE.AmbientLight(0x8faab5, 0.95);
    keyLight = new THREE.DirectionalLight(0xfff0d4, 1.85);
    keyLight.position.set(5.5, 13.5, 7.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -13;
    keyLight.shadow.camera.right = 13;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0008;

    rimLight = new THREE.DirectionalLight(0x5ec4e8, 0.85);
    rimLight.position.set(-8, 7, -9);

    torchA = new THREE.PointLight(0xff8c3b, 0, 18, 1.6);
    torchA.position.set(-8.8, 3.4, -4.5);
    torchB = new THREE.PointLight(0xff7728, 0, 18, 1.6);
    torchB.position.set(8.8, 3.4, -4.5);
    dawnLight = new THREE.PointLight(0xffe699, 0, 26, 1.2);
    dawnLight.position.set(0, 6, 0);
    locLight = new THREE.PointLight(0x70ffd0, 0, 22, 1.5);
    locLight.position.set(0, 4.2, -1.8);
    cineLight = new THREE.PointLight(0xffe9b3, 0, 20, 1.4);
    cineLight.position.set(0, 3.8, 0);

    scene.add(ambientLight, keyLight, rimLight, torchA, torchB, dawnLight, locLight, cineLight);

    buildBoardFixtures();
  }

  function makeBadgeTexture(title, big, sub, accent = '#f0d08c', dangerRatio = 0, bgImg = null) {
    const cv = document.createElement('canvas');
    cv.width = 384; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.save();
    roundRect(ctx, 10, 10, 364, 236, 24);
    ctx.clip();
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const sc = Math.max(364 / bgImg.naturalWidth, 236 / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * sc, dh = bgImg.naturalHeight * sc;
      ctx.drawImage(bgImg, 192 - dw / 2, 128 - dh / 2, dw, dh);
      const ov = ctx.createLinearGradient(0, 10, 0, 246);
      ov.addColorStop(0, 'rgba(5, 13, 19, 0.72)');
      ov.addColorStop(0.5, 'rgba(4, 11, 16, 0.46)');
      ov.addColorStop(1, 'rgba(5, 13, 19, 0.80)');
      ctx.fillStyle = ov;
      ctx.fillRect(10, 10, 364, 236);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, dangerRatio > 0.7 ? '#4a1719' : '#152e34');
      g.addColorStop(1, '#08131a');
      ctx.fillStyle = g;
      ctx.fillRect(10, 10, 364, 236);
    }
    ctx.restore();
    roundRect(ctx, 10, 10, 364, 236, 24);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = accent;
    ctx.font = '700 22px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(title).toUpperCase(), 192, 54, 344);

    ctx.fillStyle = '#fff7e6';
    ctx.font = '700 68px "Cinzel", Georgia, serif';
    ctx.fillText(String(big), 192, 140);

    ctx.fillStyle = '#e2f0ee';
    ctx.font = '700 25px "Source Sans 3", sans-serif';
    ctx.fillText(String(sub), 192, 206);
    ctx.shadowBlur = 0;

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function buildBoardFixtures() {
    const brass = new THREE.MeshStandardMaterial({ color: 0xd4af68, roughness: 0.3, metalness: 0.8 });
    const stone = new THREE.MeshStandardMaterial({ color: 0x1a2d33, roughness: 0.75, metalness: 0.15 });

    // 1. 3D Quest Shrine (Upper-Left)
    const questGrp = new THREE.Group();
    const qBase = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.14, 2.15), stone);
    qBase.receiveShadow = true;
    const qFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.95), brass);
    qFrame.position.y = 0.08;
    const qFaceMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 });
    const qFace = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 1.78), qFaceMat);
    qFace.rotation.x = -Math.PI / 2;
    qFace.position.y = 0.13;
    const qRunes = new THREE.Group();
    qRunes.position.set(0, 0.17, 0.96);
    questGrp.add(qBase, qFrame, qFace, qRunes);
    qFace.userData.zoneAct = () => action(duoPlaying ? 'co-quest' : 'quest');
    qBase.userData.zoneAct = qFace.userData.zoneAct;
    boardGroup.add(questGrp);
    zoneActors.set('quest', { group: questGrp, face: qFace, faceMat: qFaceMat, runes: qRunes, sig: '' });

    // 2. 3D Mechanical Brass Threat Dial (Lower-Left)
    const dialGrp = new THREE.Group();
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.26, 0.14, 36), brass);
    outerRing.receiveShadow = true;
    const innerCoreMat = new THREE.MeshStandardMaterial({ color: 0x591717, emissive: 0x380909, roughness: 0.35, metalness: 0.4 });
    const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.16, 32), innerCoreMat);
    const pointerGrp = new THREE.Group();
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 6), new THREE.MeshStandardMaterial({ color: 0xff9d5c, emissive: 0x992e08, roughness: 0.2, metalness: 0.7 }));
    needle.rotation.x = Math.PI / 2;
    needle.position.set(0, 0.15, -0.95);
    pointerGrp.add(needle);
    const dialFaceMat = new THREE.MeshBasicMaterial({ transparent: true });
    const dialFace = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.95), dialFaceMat);
    dialFace.rotation.x = -Math.PI / 2;
    dialFace.position.y = 0.1;
    dialGrp.add(outerRing, innerCore, pointerGrp, dialFace);
    outerRing.userData.zoneAct = () => { if (!duoPlaying) action('threat'); };
    dialFace.userData.zoneAct = outerRing.userData.zoneAct;
    boardGroup.add(dialGrp);
    zoneActors.set('dial', { group: dialGrp, pointer: pointerGrp, coreMat: innerCoreMat, faceMat: dialFaceMat, sig: '', angle: 0, targetAngle: 0 });

    // 3. 3D Stacked Encounter Deck & Player Deck
    for (const [key, isEnc] of [['encDeck', true], ['playerDeck', false]]) {
      const grp = new THREE.Group();
      const stackMat = [edgeMat, edgeMat, new THREE.MeshStandardMaterial({ map: isEnc ? backEncTex : backPlayerTex, roughness: 0.45 }), edgeMat, edgeMat, edgeMat];
      // BoxGeometry faces: +x, -x, +y (top!), -y, +z, -z
      const stack = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1, 2.16), stackMat);
      stack.castShadow = true;
      stack.receiveShadow = true;
      const capMat = new THREE.MeshBasicMaterial({ transparent: true });
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.82), capMat);
      cap.rotation.x = -Math.PI / 2;
      grp.add(stack, cap);
      const trig = () => action(duoPlaying ? (isEnc ? 'co-enc' : 'co-bin-' + (seenBy ?? 0)) : (isEnc ? 'enc' : 'deck'));
      stack.userData.zoneAct = trig;
      cap.userData.zoneAct = trig;
      boardGroup.add(grp);
      zoneActors.set(key, { group: grp, stack, cap, capMat, sig: '' });
    }

    // 4. First-Player 3D Banner Flag (for Coop)
    const flagGrp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.45, 10), brass);
    pole.position.y = 0.72;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.1, 14), brass);
    ped.position.y = 0.05;
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xf3c781, emissive: 0x3d2a0a, side: THREE.DoubleSide, roughness: 0.5 });
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.42, 8, 2), clothMat);
    cloth.position.set(0.35, 1.18, 0);
    flagGrp.add(ped, pole, cloth);
    flagGrp.visible = false;
    boardGroup.add(flagGrp);
    zoneActors.set('flag', { group: flagGrp, cloth, clothMat, targetPos: new THREE.Vector3() });
  }

  function applyScenarioBase(sc) {
    if (sc === 1) {
      // Journey Along the Anduin — Golden-Azure River Dawn
      scene.background = new THREE.Color(0x091c29);
      scene.fog = new THREE.FogExp2(0x0d2636, 0.022);
      ambientLight.color.setHex(0xa8cde0); ambientLight.intensity = 1.12;
      keyLight.color.setHex(0xffebc4); keyLight.intensity = 1.98;
      rimLight.color.setHex(0x6ad2ff); rimLight.intensity = 1.05;
      torchA.intensity = 0; torchB.intensity = 0;
      waterMesh.visible = true;
      motes.material.color.setHex(0xd8f4ff);
      moteDriftX = 0.25;
    } else if (sc === 2) {
      // Escape from Dol Guldur — Flickering Torchlit Dungeon Fortress
      scene.background = new THREE.Color(0x070a10);
      scene.fog = new THREE.FogExp2(0x0a0d14, 0.027);
      ambientLight.color.setHex(0x77829c); ambientLight.intensity = 0.82;
      keyLight.color.setHex(0xd4e0ff); keyLight.intensity = 1.3;
      rimLight.color.setHex(0x8862ff); rimLight.intensity = 0.9;
      torchA.intensity = 3.4; torchB.intensity = 3.4;
      waterMesh.visible = false;
      motes.material.color.setHex(0xff8c42);
      moteDriftX = 0;
    } else if (sc === 3) {
      // The Oath (MEC102) — Smoky Amber Twilight over Charred Mirkwood
      scene.background = new THREE.Color(0x140d08);
      scene.fog = new THREE.FogExp2(0x1a1009, 0.025);
      ambientLight.color.setHex(0xb58d68); ambientLight.intensity = 0.96;
      keyLight.color.setHex(0xffd79e); keyLight.intensity = 1.78;
      rimLight.color.setHex(0xff7730); rimLight.intensity = 1.12;
      torchA.intensity = 2.6; torchB.intensity = 2.6;
      waterMesh.visible = false;
      motes.material.color.setHex(0xffa952);
      moteDriftX = 0.32;
    } else if (sc === 4) {
      // The Caves of Nibin-Dûm (MEC102) — Subterranean Emerald-Obsidian Dwarven Cavern
      scene.background = new THREE.Color(0x040d14);
      scene.fog = new THREE.FogExp2(0x06131c, 0.031);
      ambientLight.color.setHex(0x6394a8); ambientLight.intensity = 0.8;
      keyLight.color.setHex(0xbae8ff); keyLight.intensity = 1.38;
      rimLight.color.setHex(0x2ff2cb); rimLight.intensity = 1.2;
      torchA.intensity = 2.9; torchB.intensity = 2.9;
      waterMesh.visible = false;
      motes.material.color.setHex(0x6effe0);
      moteDriftX = 0.08;
    } else if (sc >= 5 && sc <= 13) {
      // Angmar Awakened Campaign (MEC108) — Northern Arnor / Angmar Atmospheres
      const angmarThemes = {
        5:  [0x061414, 0x091c1a, 0x024, 0x86b59f, 0.96, 0xf2e3be, 1.78, 0x52d6a0, 0.95, 0, 0xc4ffba, 0.15],
        6:  [0x0c131d, 0x131d2b, 0x026, 0x8ca2bd, 0.92, 0xe8e4d8, 1.68, 0x6ea8e6, 1.05, 0, 0xcce0ff, 0.45],
        7:  [0x0e0817, 0x170d26, 0x030, 0x7d6b99, 0.80, 0xd8c4ff, 1.38, 0xa852ff, 1.25, 2.2, 0xd19eff, 0.2],
        8:  [0x16110a, 0x20180e, 0x025, 0xa88f6c, 0.94, 0xffd9a3, 1.75, 0xe08e45, 1.0, 0, 0xffcc88, 0.75],
        9:  [0x14090a, 0x1d0e10, 0x031, 0x8c6868, 0.78, 0xffc7a6, 1.35, 0xff5a36, 1.15, 2.8, 0xff9466, 0.1],
        10: [0x091520, 0x102233, 0x028, 0x85a8c4, 0.90, 0xdff0ff, 1.62, 0x5ec2ff, 1.15, 0, 0xc4e8ff, 0.55],
        11: [0x0c0b18, 0x141326, 0x029, 0x7e80a8, 0.84, 0xd6d4ff, 1.45, 0x8d6eff, 1.18, 1.8, 0xbdb5ff, 0.25],
        12: [0x17060a, 0x240b11, 0x029, 0x995c66, 0.82, 0xffb3a1, 1.50, 0xff3b4d, 1.30, 3.2, 0xff7082, 0.65],
        13: [0x080412, 0x120824, 0x033, 0x6b5694, 0.74, 0xc9b0ff, 1.28, 0x9e3bff, 1.35, 3.0, 0xc780ff, 0.3]
      };
      const t = angmarThemes[sc] || angmarThemes[5];
      scene.background = new THREE.Color(t[0]);
      scene.fog = new THREE.FogExp2(t[1], t[2] / 1000);
      ambientLight.color.setHex(t[3]); ambientLight.intensity = t[4];
      keyLight.color.setHex(t[5]); keyLight.intensity = t[6];
      rimLight.color.setHex(t[7]); rimLight.intensity = t[8];
      torchA.intensity = t[9]; torchB.intensity = t[9];
      waterMesh.visible = false;
      motes.material.color.setHex(t[10]);
      moteDriftX = t[11];
    } else if (sc >= 14 && sc <= 19) {
      // The Fellowship of the Ring Saga (MEC109) — Shire, Weathertop, Bruinen, Hollin, Moria, Amon Hen
      const sagaThemes = {
        14: [0x091a10, 0x0e2617, 21, 0x9ec997, 1.06, 0xfff0c4, 1.96, 0x7be6a2, 1.0, 0,   0xffe894, 0.12, false],
        15: [0x0c0817, 0x150e26, 29, 0x7f709c, 0.84, 0xd9c8ff, 1.44, 0x9b4dff, 1.25, 2.5, 0xd49eff, 0.28, false],
        16: [0x071d2b, 0x0c293b, 22, 0x96cce3, 1.10, 0xfff0cf, 1.98, 0x52d8ff, 1.22, 0,   0xc4f2ff, 0.65, true],
        17: [0x081622, 0x0e2233, 27, 0x86abc4, 0.92, 0xdff0ff, 1.66, 0x4fd4e8, 1.18, 1.4, 0xb8eeff, 0.45, false],
        18: [0x140604, 0x1f0906, 32, 0x945a49, 0.78, 0xffba8c, 1.42, 0xff451a, 1.38, 3.6, 0xff7b38, 0.15, false],
        19: [0x081c22, 0x0d2830, 22, 0x94c2b8, 1.05, 0xfff0c8, 1.94, 0x62dec8, 1.10, 0,   0xd6ffcf, 0.38, true]
      };
      const t = sagaThemes[sc] || sagaThemes[14];
      scene.background = new THREE.Color(t[0]);
      scene.fog = new THREE.FogExp2(t[1], t[2] / 1000);
      ambientLight.color.setHex(t[3]); ambientLight.intensity = t[4];
      keyLight.color.setHex(t[5]); keyLight.intensity = t[6];
      rimLight.color.setHex(t[7]); rimLight.intensity = t[8];
      torchA.intensity = t[9]; torchB.intensity = t[9];
      waterMesh.visible = !!t[12];
      motes.material.color.setHex(t[10]);
      moteDriftX = t[11];
    } else {
      // Passage Through Mirkwood — Moonlit Emerald Forest Clearing
      scene.background = new THREE.Color(0x051218);
      scene.fog = new THREE.FogExp2(0x071920, 0.024);
      ambientLight.color.setHex(0x8cb8ae); ambientLight.intensity = 1.0;
      keyLight.color.setHex(0xf7e8c3); keyLight.intensity = 1.85;
      rimLight.color.setHex(0x4be0b8); rimLight.intensity = 0.95;
      torchA.intensity = 0; torchB.intensity = 0;
      waterMesh.visible = false;
      motes.material.color.setHex(0xc8ffad);
      moteDriftX = 0;
    }
    const propSc = sc < scenarioProps.length ? sc : baseArenaSc(sc);
    scenarioProps.forEach((grp, idx) => { grp.visible = idx === propSc; });
    if (tableTopMat) {
      tableTopMat.map = getArenaTableTexture(sc);
      tableTopMat.needsUpdate = true;
    }
    if (typeof document !== 'undefined' && document.body?.classList) {
      const baseTexSc = baseArenaSc(sc);
      for (let i = 0; i < 3; i++) document.body.classList.toggle('arenaTex' + i, i === baseTexSc);
    }
  }

  function applyLocationEffect(loc, force = false) {
    if (!scene) return;
    const locId = isBoard3D() && loc ? loc.i : -1;
    const fx = locationFxMap[locId] || null;
    const changed = locId !== activeLocId;
    if (!force && !changed) {
      const badge = hudBar?.querySelector?.('.hud3dArena');
      if (badge) {
        const realm = realmNames[activeTheme] || realmNames[0];
        badge.innerHTML = fx ? `${realm}<small>· ${fx.name}</small>` : realm;
      }
      return;
    }
    activeLocId = locId;

    // Reset base scenario atmosphere before layering active location effect
    applyScenarioBase(activeTheme < 0 ? 0 : activeTheme);

    if (locFx.webFx) locFx.webFx.visible = fx?.fx === 'web';
    if (locFx.streamFx) locFx.streamFx.visible = fx?.fx === 'stream';
    if (locFx.roadFx) locFx.roadFx.visible = fx?.fx === 'road';
    if (locFx.gateFx) locFx.gateFx.visible = fx?.fx === 'gate';
    if (locFx.necroFx) locFx.necroFx.visible = fx?.fx === 'necro';
    if (locFx.wispFx) locFx.wispFx.visible = fx?.fx === 'wisp';
    if (locFx.alarmFx) locFx.alarmFx.visible = fx?.fx === 'alarm';

    if (fx) {
      scene.background = new THREE.Color(fx.fog);
      scene.fog = new THREE.FogExp2(fx.fog, fx.fogD);
      ambientLight.color.setHex(fx.amb); ambientLight.intensity = fx.ambI;
      keyLight.color.setHex(fx.key); keyLight.intensity = fx.keyI;
      rimLight.color.setHex(fx.rim); rimLight.intensity = fx.rimI;
      motes.material.color.setHex(fx.mote);
      moteDriftX = fx.drift || 0;
      if (locFx.tintMat) {
        locFx.tintMat.color.setHex(fx.tint);
        locFx.tintMat.opacity = fx.tintOp;
      }
      locLight.color.setHex(fx.tint);
      locLight.intensity = fx.fx === 'alarm' ? 3.2 : 1.85;
      if (changed && !reducedMotion()) {
        spawnShockwave(0, 0.14, -1.2, fx.tint, 6.5, 0.9, false);
      }
    } else {
      if (locFx.tintMat) locFx.tintMat.opacity = 0;
      locLight.intensity = 0;
    }

    const badge = hudBar?.querySelector?.('.hud3dArena');
    if (badge) {
      const realm = realmNames[activeTheme] || realmNames[0];
      badge.innerHTML = fx ? `${realm}<small>· ${fx.name}</small>` : realm;
    }
  }

  function setScenarioTheme(sc) {
    if (!scene) return;
    const prev = activeTheme;
    activeTheme = sc;
    if (prev !== sc) applyScenarioBase(sc);
    applyLocationEffect(S?.loc || null, prev !== sc);
  }

  function rowPositions(count, centerX, z, maxSpan, stepIdeal = 1.82) {
    if (count <= 0) return [];
    const step = count > 1 ? Math.min(stepIdeal, maxSpan / (count - 1)) : 0;
    const start = centerX - ((count - 1) * step) / 2;
    return Array.from({ length: count }, (_, i) => [start + i * step, z]);
  }

  function setHudFolded(next) {
    hudFolded = !!next;
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.toggle('hudFolded', hudFolded);
    }
    const fb = hudBar?.querySelector?.('[data-hud-fold]');
    if (fb) {
      fb.setAttribute('aria-pressed', String(hudFolded));
      fb.textContent = hudFolded ? '▲ Panel' : '▼ Lipat';
    }
    if (ready) { updateCameraTargets(); ensureLoop(); }
  }

  function ensureHudBar() {
    if (hudBar || typeof document === 'undefined' || !document.body?.append) return;
    hudBar = document.createElement('div');
    hudBar.className = 'hud3dBar';
    hudBar.setAttribute('aria-label', 'Kontrol kamera 3D');
    hudBar.innerHTML =
      `<span class="hud3dArena">${realmNames[0]}</span>` +
      ['Meja', 'Dekat', 'Atas'].map((t, i) => `<button type="button" data-cam3d="${i}" aria-pressed="${i === camPreset}">${t}</button>`).join('') +
      `<button type="button" data-act="toggle-3d" title="Beralih ke tampilan kartu 2D klasik">2D</button>` +
      `<button type="button" class="hud3dFoldBtn" data-hud-fold="1" aria-pressed="false" title="Lipat / buka panel aksi agar meja 3D lebih luas">▼ Lipat</button>` +
      `<span class="hud3dHint">Geser meja · Cubit/Gulir zoom · Tahan/Klik kanan info</span>`;
    hudBar.addEventListener('click', ev => {
      const fb = ev.target.closest('[data-hud-fold]');
      if (fb) {
        ev.stopPropagation();
        setHudFolded(!hudFolded);
        return;
      }
      const b = ev.target.closest('[data-cam3d]');
      if (!b) return;
      ev.stopPropagation();
      camPreset = +b.dataset.cam3d;
      userZoom = 1; userPanX = 0; userPanZ = 0; camCue = null;
      hudBar.querySelectorAll('[data-cam3d]').forEach((el, idx) => el.setAttribute('aria-pressed', idx === camPreset));
      updateCameraTargets();
    });
    document.body.append(hudBar);
  }

