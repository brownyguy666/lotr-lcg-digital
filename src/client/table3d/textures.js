// @lotr/client/table3d/textures — Portrait/Arena Loaders, Procedural Canvas Card/Table Textures & 3D Card Actors
  function loadEmbeddedPortraits() {
    if (typeof document === 'undefined') return;
    const styles = [...(document.querySelectorAll?.('style') || [])].map(s => s.textContent || '').join('\n');
    const re = /\.artNo(\d+)\{--pic:url\("([^"]+)"\)\}/g;
    let m;
    while ((m = re.exec(styles))) {
      const id = +m[1], url = m[2];
      if (!portraitUrls.has(id)) portraitUrls.set(id, url);
    }
    const reArena = /\.arenaTex(\d+)\{--arena:url\("([^"]+)"\)\}/g;
    while ((m = reArena.exec(styles))) {
      const sc = +m[1], url = m[2];
      if (!arenaUrls.has(sc)) arenaUrls.set(sc, url);
    }
  }

  function ensurePortrait(id) {
    if (portraitImgs.has(id)) return portraitImgs.get(id);
    const url = portraitUrls.get(id);
    if (!url || typeof Image === 'undefined') return null;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      for (const [k, tex] of texCache) {
        if (k.startsWith(id + '|')) { tex.dispose(); texCache.delete(k); }
      }
      for (const a of actors.values()) if (a.cardId === id) a.sig = '';
      if (zoneActors.has('quest') && S?.q === id) zoneActors.get('quest').sig = '';
      if (ready) { sync(); ensureLoop(); }
    };
    img.src = url;
    portraitImgs.set(id, img);
    return img;
  }

  function baseArenaSc(sc) {
    if (arenaUrls.has(sc)) return sc;
    if (sc === 3 || sc === 5 || sc === 14) return 0;
    if (sc === 6 || sc === 8 || sc === 10 || sc === 16 || sc === 17 || sc === 19) return 1;
    if (sc === 4 || sc === 7 || sc === 9 || (sc >= 11 && sc <= 13) || sc === 15 || sc === 18) return 2;
    return sc >= 0 && sc <= 2 ? sc : 0;
  }

  function ensureArena(sc) {
    if (arenaImgs.has(sc)) return arenaImgs.get(sc);
    const url = arenaUrls.get(sc);
    if (!url || typeof Image === 'undefined') return null;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      arenaTableTex.get(sc)?.dispose();
      arenaTableTex.delete(sc);
      if (ready && tableTopMat && (activeTheme === sc || baseArenaSc(activeTheme) === sc)) {
        arenaTableTex.get(activeTheme)?.dispose();
        arenaTableTex.delete(activeTheme);
        tableTopMat.map = getArenaTableTexture(activeTheme);
        tableTopMat.needsUpdate = true;
        ensureLoop();
      }
    };
    img.src = url;
    arenaImgs.set(sc, img);
    return img;
  }

  function getArenaTableTexture(sc) {
    if (arenaTableTex.has(sc)) return arenaTableTex.get(sc);
    const baseSc = baseArenaSc(sc);
    const img = ensureArena(baseSc);
    if (!img || !img.complete || !img.naturalWidth) return fallbackTableMap;

    const cv = document.createElement('canvas');
    cv.width = 1536; cv.height = 1024;
    const ctx = cv.getContext('2d');
    const scale = Math.max(1536 / img.naturalWidth, 1024 / img.naturalHeight);
    const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
    ctx.drawImage(img, (1536 - dw) / 2, (1024 - dh) / 2, dw, dh);
    const tints = {
      3: 'rgba(130, 52, 16, 0.26)',
      4: 'rgba(10, 74, 82, 0.32)',
      5: 'rgba(18, 66, 48, 0.24)',
      6: 'rgba(78, 92, 118, 0.28)',
      7: 'rgba(64, 28, 98, 0.32)',
      8: 'rgba(116, 78, 36, 0.26)',
      9: 'rgba(72, 24, 24, 0.30)',
      10: 'rgba(44, 88, 122, 0.30)',
      11: 'rgba(54, 40, 92, 0.32)',
      12: 'rgba(118, 22, 34, 0.32)',
      13: 'rgba(34, 12, 62, 0.38)'
    };
    if (!arenaUrls.has(sc) && tints[sc]) {
      ctx.fillStyle = tints[sc];
      ctx.fillRect(0, 0, 1536, 1024);
    }

    // Subtle dark readability vignette so 3D cards pop sharply over the painted terrain
    const vg = ctx.createRadialGradient(768, 512, 160, 768, 512, 860);
    vg.addColorStop(0, 'rgba(4, 10, 14, 0.14)');
    vg.addColorStop(0.72, 'rgba(4, 10, 14, 0.24)');
    vg.addColorStop(1, 'rgba(3, 7, 11, 0.56)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 1536, 1024);

    // Subtle inlaid Gondorian brass frame & battle-line divider
    ctx.strokeStyle = 'rgba(226, 189, 120, 0.34)';
    ctx.lineWidth = 4;
    roundRect(ctx, 26, 26, 1484, 972, 24);
    ctx.stroke();

    ctx.save();
    ctx.translate(768, 492);
    ctx.strokeStyle = 'rgba(235, 198, 126, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-620, 0); ctx.lineTo(620, 0); ctx.stroke();
    ctx.restore();

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    arenaTableTex.set(sc, tex);
    return tex;
  }

  function makeWebTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.strokeStyle = 'rgba(220, 248, 255, 0.82)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 7; i++) {
      const a = (i / 7) * (Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); ctx.stroke();
    }
    ctx.lineWidth = 1.4;
    for (const r of [42, 82, 124, 168, 212]) {
      ctx.beginPath();
      for (let i = 0; i <= 7; i++) {
        const a = (i / 7) * (Math.PI / 2);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const pa = ((i - 0.5) / 7) * (Math.PI / 2);
          ctx.quadraticCurveTo(Math.cos(pa) * r * 0.88, Math.sin(pa) * r * 0.88, x, y);
        }
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeStreamTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(60, 240, 225, 0)');
    g.addColorStop(0.35, 'rgba(68, 232, 222, 0.48)');
    g.addColorStop(0.5, 'rgba(175, 255, 248, 0.72)');
    g.addColorStop(0.65, 'rgba(68, 232, 222, 0.48)');
    g.addColorStop(1, 'rgba(60, 240, 225, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = 'rgba(220, 255, 252, 0.55)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 14; i++) {
      const y = 32 + (i % 5) * 16;
      const x = (i * 43) % 440;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 35, y - 8, x + 72, y);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSvgPath(ctx, name, cx, cy, size, fill, stroke, lineWidth = 1.7) {
    const d = paths[name] || paths.star;
    if (typeof Path2D === 'undefined') return;
    const vb = name === 'tree' ? 64 : 24;
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    const sc = size / vb;
    ctx.scale(sc, sc);
    const p = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(p);
    }
    ctx.restore();
  }

  function makeBackTexture(isEncounter) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 720;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(256, 340, 30, 256, 360, 420);
    if (isEncounter) {
      g.addColorStop(0, '#5d1c19'); g.addColorStop(0.55, '#240d10'); g.addColorStop(1, '#0c0609');
    } else {
      g.addColorStop(0, '#274d73'); g.addColorStop(0.55, '#11253b'); g.addColorStop(1, '#07111c');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 720);

    // Ornate double gold border
    ctx.strokeStyle = isEncounter ? '#d98a5f' : '#e6c683';
    ctx.lineWidth = 8;
    roundRect(ctx, 18, 18, 476, 684, 24);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isEncounter ? '#ffb08577' : '#ffe8b388';
    roundRect(ctx, 34, 34, 444, 652, 16);
    ctx.stroke();

    // Sunburst seal rings
    ctx.save();
    ctx.translate(256, 360);
    ctx.strokeStyle = isEncounter ? '#e08b58aa' : '#edd092aa';
    ctx.lineWidth = 2.5;
    for (const r of [108, 126, 152]) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 12);
      ctx.beginPath();
      ctx.moveTo(0, -128);
      ctx.lineTo(i % 2 ? 6 : 9, -146);
      ctx.lineTo(0, i % 2 ? -168 : -192);
      ctx.lineTo(i % 2 ? -6 : -9, -146);
      ctx.closePath();
      ctx.fillStyle = isEncounter ? '#d6734766' : '#e8c88266';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    if (isEncounter) {
      drawSvgPath(ctx, 'eye', 256, 360, 140, null, '#ff9c6e', 2.1);
    } else {
      drawSvgPath(ctx, 'tree', 256, 355, 165, '#f5dca0', null, 0);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 2);
  }

  function cardSignature(c, hand, tags, selected, available) {
    const st = [
      c.i, hand ? 1 : 0, c.type === 'Hero' ? c.r : hand ? c.cost : c.engagement_cost,
      c.willpower != null ? wp(c) : '-', c.threat != null ? risk(c) : '-',
      c.hit_points ? `${atk(c)}/${def(c)}/${life(c)}` : '-',
      c.quest_points != null ? `${c.p}/${c.quest_points}` : '-',
      c.a?.length || 0, selected ? 1 : 0, available ? 1 : 0,
      tags.join(','), prefs.contrast ? 1 : 0
    ];
    return st.join('|');
  }

  function getCardTexture(c, hand, tags, selected, available) {
    const sig = cardSignature(c, hand, tags, selected, available);
    if (texCache.has(sig)) return texCache.get(sig);
    if (texCache.size > 220) {
      const oldest = texCache.keys().next().value;
      texCache.get(oldest)?.dispose();
      texCache.delete(oldest);
    }

    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 720;
    const ctx = cv.getContext('2d');
    const colKey = colour(c);
    const pal = palettes[colKey] || palettes.Neutral;

    // Base card body
    const bg = ctx.createLinearGradient(0, 0, 512, 720);
    bg.addColorStop(0, pal.top);
    bg.addColorStop(0.45, pal.base);
    bg.addColorStop(1, pal.dark);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 720);

    // Portrait / Artwork area (lazy-loaded on demand for fast web startup)
    const img = ensurePortrait(c.i);
    const hasArt = hasImage(c) && img && img.complete && img.naturalWidth > 0;
    ctx.save();
    roundRect(ctx, 20, 20, 472, 505, 18);
    ctx.clip();
    if (hasArt) {
      const scale = Math.max(472 / img.naturalWidth, 505 / img.naturalHeight) * 1.06;
      const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      const defaultFy = ['Location', 'Treachery', 'Objective', 'Quest', 'Campaign'].includes(c.type) ? 0.48 : (c.type === 'Enemy' || c.type === 'Event') ? 0.42 : 0.28;
      const fy = heroCropY[c.i] ?? defaultFy;
      const dx = 256 - dw / 2;
      const dy = 20 - Math.max(0, (dh - 505) * fy);
      ctx.drawImage(img, dx, dy, dw, dh);
      const vig = ctx.createLinearGradient(0, 260, 0, 525);
      vig.addColorStop(0, 'rgba(5,12,20,0)');
      vig.addColorStop(0.7, 'rgba(5,12,20,0.55)');
      vig.addColorStop(1, pal.dark);
      ctx.fillStyle = vig;
      ctx.fillRect(20, 20, 472, 505);
    } else {
      const rg = ctx.createRadialGradient(256, 250, 20, 256, 265, 260);
      rg.addColorStop(0, pal.top);
      rg.addColorStop(0.65, pal.base);
      rg.addColorStop(1, '#081018');
      ctx.fillStyle = rg;
      ctx.fillRect(20, 20, 472, 505);

      // Decorative runic circle
      ctx.strokeStyle = pal.accent + '44';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(256, 265, 128, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(256, 265, 106, 0, Math.PI * 2); ctx.stroke();

      const mid = c.type === 'Hero' ? heroMark(c.i) : trait(c, 'Spider') ? 'spider' : emblem(c.type);
      const filled = ['tree', 'heart', 'star'].includes(mid);
      drawSvgPath(ctx, mid, 256, 268, 170, filled ? pal.accent + 'bb' : null, filled ? null : pal.accent + 'cc', 1.85);
    }
    ctx.restore();

    // Inner metallic frame
    ctx.strokeStyle = available ? '#7fffe0' : selected ? '#ffe082' : '#ebd096aa';
    ctx.lineWidth = available || selected ? 7 : 4.5;
    roundRect(ctx, 14, 14, 484, 692, 22);
    ctx.stroke();

    ctx.strokeStyle = '#ffe8b544';
    ctx.lineWidth = 2;
    roundRect(ctx, 24, 24, 464, 672, 16);
    ctx.stroke();

    // Card Type header pill
    ctx.fillStyle = 'rgba(7, 15, 23, 0.78)';
    roundRect(ctx, 136, 28, 240, 38, 19);
    ctx.fill();
    ctx.strokeStyle = pal.accent + '88';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.font = '700 21px "Source Sans 3", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(label(c)).toUpperCase(), 256, 48);

    // Top-left Cost / Resource / Engagement Badge
    const badgeVal = c.type === 'Hero' ? c.r : hand ? c.cost : c.engagement_cost;
    if (badgeVal != null) {
      const isGold = c.type === 'Hero';
      ctx.save();
      ctx.beginPath();
      ctx.arc(68, 68, 44, 0, Math.PI * 2);
      const cg = ctx.createRadialGradient(58, 56, 6, 68, 68, 44);
      if (isGold) {
        cg.addColorStop(0, '#fff0b8'); cg.addColorStop(0.65, '#d99b3c'); cg.addColorStop(1, '#7a4b12');
      } else if (c.type === 'Enemy') {
        cg.addColorStop(0, '#a83a32'); cg.addColorStop(0.7, '#4d1518'); cg.addColorStop(1, '#1f080a');
      } else {
        cg.addColorStop(0, pal.top); cg.addColorStop(0.75, pal.base); cg.addColorStop(1, '#10151f');
      }
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = isGold ? '#fff2be' : '#f2d59b';
      ctx.stroke();
      ctx.fillStyle = isGold ? '#2d1a04' : '#fff8e8';
      ctx.font = '700 44px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(badgeVal), 68, 71);
      ctx.restore();
    }

    // Top-right Attachment Count or Selected Check
    if (c.a?.length) {
      ctx.fillStyle = '#103433ee';
      roundRect(ctx, 404, 30, 82, 46, 14);
      ctx.fill();
      ctx.strokeStyle = '#eac983';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawSvgPath(ctx, 'gem', 427, 53, 24, null, '#ffd984', 2);
      ctx.fillStyle = '#fff3d6';
      ctx.font = '700 26px "Source Sans 3", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(c.a.length), 446, 55);
    }

    // Active status tags pill above title
    if (tags.length) {
      const tagStr = tags.slice(0, 2).join(' · ');
      ctx.font = '700 23px "Source Sans 3", sans-serif';
      const tw = Math.min(448, ctx.measureText(tagStr).width + 34);
      ctx.fillStyle = c.q ? 'rgba(11, 48, 56, 0.92)' : 'rgba(8, 21, 29, 0.92)';
      roundRect(ctx, 256 - tw / 2, 444, tw, 42, 11);
      ctx.fill();
      ctx.strokeStyle = c.q ? '#7fded4' : '#e8c987';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = c.q ? '#c2fbff' : '#ffe9b5';
      ctx.textAlign = 'center';
      ctx.fillText(tagStr, 256, 466);
    }

    // Card Name Banner
    const nb = ctx.createLinearGradient(20, 500, 492, 500);
    nb.addColorStop(0, 'rgba(9,15,24,0.92)');
    nb.addColorStop(0.5, prefs.contrast ? '#02070d' : pal.base);
    nb.addColorStop(1, 'rgba(9,15,24,0.92)');
    ctx.fillStyle = nb;
    ctx.fillRect(20, 498, 472, 102);
    ctx.strokeStyle = '#e5c68b88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 498); ctx.lineTo(492, 498);
    ctx.moveTo(20, 600); ctx.lineTo(492, 600);
    ctx.stroke();

    ctx.fillStyle = '#fff5df';
    ctx.font = '700 37px "Alegreya", Georgia, serif';
    ctx.textAlign = 'center';
    let lines = wrapLines(ctx, c.name, 444);
    if (lines.length === 1) {
      ctx.fillText(lines[0], 256, 551);
    } else {
      ctx.font = '700 32px "Alegreya", Georgia, serif';
      lines = wrapLines(ctx, c.name, 448);
      ctx.fillText(lines[0], 256, 533);
      ctx.fillText(lines[1], 256, 570);
    }

    // Bottom Stats Bar
    ctx.fillStyle = prefs.contrast ? '#01060c' : 'rgba(5, 13, 22, 0.95)';
    roundRect(ctx, 20, 602, 472, 92, 14);
    ctx.fill();

    const items = [];
    if (c.willpower != null) items.push(['star', wp(c), '#ffd87a', delta8(c, 'star', wp(c))]);
    if (c.threat != null) items.push(['eye', risk(c), '#ff8c7b', delta8(c, 'eye', risk(c))]);
    if (c.hit_points) {
      items.push(['sword', atk(c), '#ff9582', delta8(c, 'sword', atk(c))]);
      items.push(['shield', def(c), '#95cbf6', delta8(c, 'shield', def(c))]);
      items.push(['heart', life(c), '#fb7977', delta8(c, 'heart', life(c))]);
    }
    if (c.quest_points != null) items.push(['flag', `${c.p}/${c.quest_points}`, '#96ddb4', '']);

    if (items.length) {
      const stepW = 456 / items.length;
      items.forEach(([ic, val, col, chg], idx) => {
        const cx = 28 + stepW * (idx + 0.5);
        const cy = 648;
        if (chg) {
          ctx.fillStyle = chg === 'raised8' ? '#1c5238' : '#6b2426';
          roundRect(ctx, cx - stepW * 0.44, cy - 28, stepW * 0.88, 56, 10);
          ctx.fill();
        }
        const txt = String(val) + (chg === 'raised8' ? '↑' : chg === 'lowered8' ? '↓' : '');
        ctx.font = items.length >= 4 ? '700 32px "Source Sans 3", sans-serif' : '700 36px "Source Sans 3", sans-serif';
        const tw = ctx.measureText(txt).width;
        const iconSize = items.length >= 4 ? 26 : 30;
        const totalW = iconSize + 6 + tw;
        const startX = cx - totalW / 2;
        const filled = ['star', 'heart'].includes(ic);
        drawSvgPath(ctx, ic, startX + iconSize / 2, cy, iconSize, filled ? col : null, filled ? null : col, 2.1);
        ctx.fillStyle = chg === 'raised8' ? '#adffc4' : chg === 'lowered8' ? '#ffb6a6' : '#fff2d9';
        ctx.textAlign = 'left';
        ctx.fillText(txt, startX + iconSize + 6, cy + 2);
      });
    } else {
      ctx.fillStyle = pal.accent;
      ctx.font = '700 26px "Source Sans 3", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.sphere || c.traits?.[0] || label(c), 256, 648);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texCache.set(sig, tex);
    return tex;
  }

  function makeWoodTextures() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 1024;
    const ctx = cv.getContext('2d');
    const bumpCv = document.createElement('canvas');
    bumpCv.width = 1024; bumpCv.height = 1024;
    const bctx = bumpCv.getContext('2d');

    ctx.fillStyle = '#241811';
    ctx.fillRect(0, 0, 1024, 1024);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 1024, 1024);

    let seed = 9182;
    const rnd = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);

    // Rich walnut planks & organic grain
    for (let y = 0; y < 1024; y += 2) {
      const plank = Math.floor(y / 128);
      const v = 22 + ((plank * 7) % 11) + Math.sin(y * 0.09 + rnd() * 0.5) * 6;
      ctx.fillStyle = `rgb(${v + 16}, ${v + 4}, ${Math.max(8, v - 6)})`;
      ctx.fillRect(0, y, 1024, 2);
      const bv = Math.floor(120 + Math.sin(y * 0.25) * 20 + rnd() * 14);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y, 1024, 2);
    }
    for (let p = 1; p < 8; p++) {
      ctx.fillStyle = '#0f0906';
      ctx.fillRect(0, p * 128 - 1, 1024, 3);
      bctx.fillStyle = '#303030';
      bctx.fillRect(0, p * 128 - 1, 1024, 3);
    }

    // Inlaid Dark-Emerald Leather Playmat & Gondorian Brass Filigree
    const mg = ctx.createRadialGradient(512, 512, 60, 512, 512, 460);
    mg.addColorStop(0, 'rgba(18, 46, 48, 0.76)');
    mg.addColorStop(0.7, 'rgba(11, 28, 33, 0.82)');
    mg.addColorStop(1, 'rgba(14, 20, 22, 0.35)');
    ctx.fillStyle = mg;
    roundRect(ctx, 54, 54, 916, 916, 36);
    ctx.fill();

    ctx.strokeStyle = 'rgba(219, 182, 110, 0.42)';
    ctx.lineWidth = 5;
    roundRect(ctx, 58, 58, 908, 908, 34);
    ctx.stroke();
    ctx.lineWidth = 2;
    roundRect(ctx, 74, 74, 876, 876, 26);
    ctx.stroke();

    // Subtle Middle-earth Compass Rose & Map Contours in center
    ctx.save();
    ctx.translate(512, 502);
    ctx.strokeStyle = 'rgba(226, 189, 120, 0.16)';
    ctx.lineWidth = 2;
    for (const r of [95, 190, 290, 380]) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 8);
      ctx.beginPath(); ctx.moveTo(95, 0); ctx.lineTo(i % 2 ? 220 : 380, 0); ctx.stroke();
      ctx.restore();
    }
    // Battle-line brass divider
    ctx.strokeStyle = 'rgba(235, 196, 122, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-410, 0); ctx.lineTo(410, 0); ctx.stroke();
    ctx.restore();

    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const bump = new THREE.CanvasTexture(bumpCv);
    return { map, bump };
  }

  // Shared token geometries & materials
  let cardGeo, coinGeo, coinMat, woundGeo, woundMat, progGeo, progMat, haloGeo, haloTex, moteTex, beamTex, shadowFaceTex, diamondGeo, diamondMat;

  function makeHaloTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 352;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 256, 352);
    for (let i = 0; i < 6; i++) {
      const pad = 12 + i * 3.5;
      ctx.strokeStyle = `rgba(255,255,255,${(0.34 - i * 0.05).toFixed(3)})`;
      ctx.lineWidth = 14 - i * 1.8;
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 16;
      roundRect(ctx, pad, pad, 256 - pad * 2, 352 - pad * 2, 22);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeMoteTexture() {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.38, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  }

  function makeBeamTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    const vg = ctx.createLinearGradient(0, 0, 0, 256);
    vg.addColorStop(0, 'rgba(255,255,255,0)');
    vg.addColorStop(0.22, 'rgba(255,255,255,0.22)');
    vg.addColorStop(0.74, 'rgba(255,255,255,0.78)');
    vg.addColorStop(0.94, 'rgba(255,255,255,0.92)');
    vg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'destination-in';
    for (let i = 0; i < 8; i++) {
      const x = (i + 0.5) * 32;
      const rg = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
      rg.addColorStop(0, 'rgba(255,255,255,0.18)');
      rg.addColorStop(0.5, 'rgba(255,255,255,1)');
      rg.addColorStop(1, 'rgba(255,255,255,0.18)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - 16, 0, 32, 256);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  function makeShadowFaceTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 364;
    const ctx = cv.getContext('2d');
    const bg = ctx.createRadialGradient(128, 182, 16, 128, 182, 195);
    bg.addColorStop(0, '#3a104f');
    bg.addColorStop(0.55, '#190726');
    bg.addColorStop(1, '#09030f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 364);
    ctx.strokeStyle = 'rgba(220, 120, 255, 0.85)';
    ctx.lineWidth = 6;
    roundRect(ctx, 12, 12, 232, 340, 16);
    ctx.stroke();
    // Glowing Eye of Shadow sigil
    ctx.save();
    ctx.translate(128, 178);
    ctx.shadowColor = '#ff4dff';
    ctx.shadowBlur = 22;
    ctx.strokeStyle = '#ff9be8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-78, 0);
    ctx.quadraticCurveTo(0, -64, 78, 0);
    ctx.quadraticCurveTo(0, 64, -78, 0);
    ctx.closePath();
    ctx.stroke();
    const iris = ctx.createRadialGradient(0, 0, 4, 0, 0, 36);
    iris.addColorStop(0, '#fff3b0');
    iris.addColorStop(0.42, '#ff6833');
    iris.addColorStop(0.78, '#b81d66');
    iris.addColorStop(1, 'rgba(90, 0, 120, 0)');
    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#07020c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f2c8ff';
    ctx.font = '700 22px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EFEK BAYANGAN', 128, 316);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function initSharedAssets() {
    cardGeo = new THREE.BoxGeometry(1.54, 2.2, 0.038);
    edgeMat = new THREE.MeshStandardMaterial({ color: 0xd8be8a, roughness: 0.55, metalness: 0.25 });
    backPlayerTex = makeBackTexture(false);
    backEncTex = makeBackTexture(true);

    coinGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.046, 20);
    coinMat = new THREE.MeshStandardMaterial({ color: 0xffcf66, emissive: 0x3b2504, roughness: 0.24, metalness: 0.86 });

    woundGeo = new THREE.OctahedronGeometry(0.145, 0);
    woundMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0x7a0d08, roughness: 0.2, metalness: 0.35 });

    progGeo = new THREE.OctahedronGeometry(0.135, 0);
    progMat = new THREE.MeshStandardMaterial({ color: 0x62f5a9, emissive: 0x165e3b, roughness: 0.22, metalness: 0.3 });

    haloGeo = new THREE.PlaneGeometry(1.86, 2.54);
    haloTex = makeHaloTexture();
    moteTex = makeMoteTexture();
    beamTex = makeBeamTexture();
    shadowFaceTex = makeShadowFaceTexture();
    diamondGeo = new THREE.OctahedronGeometry(0.16, 0);
    diamondMat = new THREE.MeshStandardMaterial({ color: 0xffe07d, emissive: 0x996b12, roughness: 0.18, metalness: 0.8 });
  }

  function createCardActor(key, isEncounter = false) {
    const group = new THREE.Group();
    const frontMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.42, metalness: 0.08
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: isEncounter ? backEncTex : backPlayerTex, roughness: 0.46, metalness: 0.14
    });
    // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
    const mesh = new THREE.Mesh(cardGeo, [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Lay card flat on XZ table by default whenmesh.rotation.x = -Math.PI/2
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);

    // Glowing selection/playable feathered aura frame
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex, color: 0x57f2c8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.015;
    group.add(halo);

    // Snare / Feint binding ring
    const snareMat = new THREE.MeshBasicMaterial({
      color: 0x88f7b2, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
    });
    const snare = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.68, 24), snareMat);
    snare.rotation.x = -Math.PI / 2;
    snare.position.y = 0.04;
    group.add(snare);

    // Tutorial floating gold beacon
    const beacon = new THREE.Mesh(diamondGeo, diamondMat);
    beacon.visible = false;
    beacon.position.set(0, 0.55, -0.95);
    group.add(beacon);

    const tokenGroup = new THREE.Group();
    group.add(tokenGroup);

    boardGroup.add(group);
    const actor = {
      key, uid: null, cardId: -1, cardRef: null, isHand: false, isEncounter,
      group, mesh, frontMat, backMat, halo, haloMat, snare, snareMat, beacon, tokenGroup,
      sig: '', tokenSig: '',
      pos: new THREE.Vector3(0, 2, 0),
      targetPos: new THREE.Vector3(0, 0, 0),
      rot: new THREE.Euler(0, 0, 0),
      targetRot: new THREE.Euler(0, 0, 0),
      scale: 1, targetScale: 1,
      lungeOffset: new THREE.Vector3(),
      hoverLift: 0, lastSeen: 0,
      hitData: null
    };
    mesh.userData.actor = actor;
    actors.set(key, actor);
    return actor;
  }

  function updateCardTokens(actor, c, faceDown) {
    const coins = !faceDown && (c.type === 'Hero' || c.i === 81) ? Math.min(12, c.r || 0) : 0;
    const wounds = !faceDown ? Math.min(12, c.d || 0) : 0;
    const progs = !faceDown && (c.type === 'Location' || c.quest_points != null) ? Math.min(12, c.p || 0) : 0;
    const tSig = `${coins}|${wounds}|${progs}`;
    if (actor.tokenSig === tSig) return;
    actor.tokenSig = tSig;
    while (actor.tokenGroup.children.length) actor.tokenGroup.remove(actor.tokenGroup.children[0]);
    if (actor.isHand) return;

    for (let i = 0; i < coins; i++) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      const stack = i % 5, col = Math.floor(i / 5);
      m.position.set(-0.55 + col * 0.28, 0.045 + stack * 0.048, -0.14);
      m.castShadow = true;
      actor.tokenGroup.add(m);
    }
    for (let i = 0; i < wounds; i++) {
      const m = new THREE.Mesh(woundGeo, woundMat);
      m.position.set(0.52 - (i % 3) * 0.24, 0.09, -0.36 + Math.floor(i / 3) * 0.26);
      m.scale.set(1, 0.65, 1);
      actor.tokenGroup.add(m);
    }
    for (let i = 0; i < progs; i++) {
      const m = new THREE.Mesh(progGeo, progMat);
      m.position.set(-0.48 + (i % 4) * 0.31, 0.085, 0.42 - Math.floor(i / 4) * 0.25);
      m.scale.set(1, 0.6, 1);
      actor.tokenGroup.add(m);
    }
  }

