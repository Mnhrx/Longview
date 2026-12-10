/* ============================================================
   ART — embedded pixel art for illustrated cards, plus seeded
   procedural pixel art for everything else. Finishes:
   normal | full | shiny | gold. To use a real image for a card,
   add art: { img: 'name' } and put name.png in /art (the build
   embeds it), or art: { src: 'https://...' }.
   ============================================================ */
const ART_IMG = {/*ART_DATA*/};

const ART = (() => {
  const cache = {};
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
  const shade = (c, k) => c.map(v => Math.max(0, Math.min(255, Math.round(v * k))));

  function canvas(w, h) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  // background scene per faction
  function background(px, W, H, fac, R, tall) {
    const col = hex(FACTION_INFO[fac].color), dark = hex(FACTION_INFO[fac].dark);
    const night = [8, 4, 22];
    const hz = Math.floor(H * (tall ? 0.62 : 0.66));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c;
      if (y < hz) { const t = Math.floor((y / hz) * 6) / 6; c = mix(night, mix(dark, col, 0.35), t); }
      else { const t = (y - hz) / (H - hz); c = mix(shade(dark, 0.9), night, t * 0.7); }
      px(x, y, c);
    }
    // stars
    for (let i = 0; i < W * H / 60; i++) { const x = Math.floor(R() * W), y = Math.floor(R() * hz * 0.7); px(x, y, [255, 255, 255].map(v => v * (0.4 + R() * 0.6))); }
    const light = mix(col, [255, 255, 255], 0.45);
    if (fac === 'Legends' || fac === 'Neutral') {
      // striped sun + kampung roofs
      const cx = W / 2, cy = hz, r = W * 0.26;
      for (let y = Math.floor(cy - r); y < cy; y++) for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < r && ((cy - y) > r * 0.45 || (y % 3) !== 0)) px(x, y, mix(light, col, (y - (cy - r)) / r));
      }
      for (let k = 0; k < 3; k++) {
        const bx = Math.floor(R() * W), bw = 6 + Math.floor(R() * 6), bh = 3 + Math.floor(R() * 3);
        for (let y = 0; y < bh + bw / 2; y++) for (let x = -bw; x <= bw; x++) {
          const yy = hz - y; if (yy < 0) continue;
          if (y < bh && Math.abs(x) < bw * 0.7) px(bx + x, yy, night);
          else if (y >= bh && Math.abs(x) < bw - (y - bh) * 2) px(bx + x, yy, night);
        }
      }
    } else if (fac === 'Tide') {
      for (let y = hz; y < H; y++) for (let x = 0; x < W; x++) {
        if (((x + Math.floor(Math.sin(y * 0.9) * 3)) % 9 === 0) || ((y - hz) % 5 === 0 && (x + y) % 4 < 2)) px(x, y, mix(col, night, 0.3 + (y - hz) / (H - hz) * 0.5));
      }
      const mx = Math.floor(W * 0.78), my = Math.floor(hz * 0.3);
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 16) px(mx + x, my + y, [230, 250, 255]);
    } else if (fac === 'Neon') {
      for (let y = hz; y < H; y++) {
        const dy = y - hz + 1;
        for (let x = 0; x < W; x++) {
          const xw = (x - W / 2) / dy * 6;
          if (Math.abs(xw - Math.round(xw)) * dy / 6 < 0.5 || ((1 / dy * 40) % 1) < 0.12) px(x, y, mix(col, night, Math.min(0.7, (H - y) / (H - hz) * 0.6)));
        }
      }
      const cx = W / 2, r = W * 0.22;
      for (let y = Math.floor(hz - r); y < hz; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - cx, y - hz) < r && (y % 3) !== 1) px(x, y, mix([255, 220, 120], col, (y - (hz - r)) / r));
    } else if (fac === 'Wild') {
      for (let i = 0; i < W * 0.7; i++) {
        const x = Math.floor(R() * W), y = hz - Math.floor(R() * hz * 0.5), s = 2 + Math.floor(R() * 4);
        for (let dy = -s; dy <= s; dy++) for (let dx = -s; dx <= s; dx++) if (dx * dx + dy * dy <= s * s) px(x + dx, y + dy, mix(shade(col, 0.35), night, R() * 0.4));
      }
      for (let y = hz; y < H; y++) for (let x = 0; x < W; x++) if ((x * 7 + y * 3) % 11 === 0) px(x, y, shade(col, 0.45));
    } else if (fac === 'Night') {
      const mx = Math.floor(W * 0.25), my = Math.floor(hz * 0.32);
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36) px(mx + x, my + y, (x + 3) * (x + 3) + (y - 1) * (y - 1) < 20 ? [240, 232, 255] : [200, 190, 240]);
      for (let k = 0; k < 7; k++) { const x = Math.floor(R() * W), y = Math.floor(hz * 0.4 + R() * hz * 0.5); px(x, y, [255, 180, 80]); px(x, y + 1, [255, 120, 60]); px(x + 1, y, [255, 200, 110]); px(x + 1, y + 1, [255, 140, 70]); }
    }
  }

  // symmetric creature sprite
  function creature(px, W, H, c, R, tall) {
    const col = hex(FACTION_INFO[c.faction].color);
    const acc = hex(FACTION_INFO[FACTIONS[(FACTIONS.indexOf(c.faction) + 2) % 5] || 'Legends'].color);
    const SW = 12, SH = 16, mask = [];
    const big = Math.min(1, 0.5 + (c.cost || 1) / 12);
    for (let y = 0; y < SH; y++) {
      mask.push([]);
      for (let x = 0; x < SW; x++) {
        const cx = (SW - x) / SW, cy = 1 - Math.abs(y - SH * 0.55) / (SH * 0.55);
        const p = 0.15 + cx * 0.55 * big + cy * 0.35;
        mask[y].push(R() < p ? 1 : 0);
      }
    }
    // keep a solid core
    for (let y = 3; y < SH - 2; y++) for (let x = SW - 3; x < SW; x++) mask[y][x] = 1;
    const full = [];
    for (let y = 0; y < SH; y++) full.push(mask[y].concat(mask[y].slice().reverse()));
    const FW = SW * 2;
    const sc = tall ? 2 : 1.5;
    const ox = Math.floor(W / 2 - FW * sc / 2), oy = Math.floor(H * (tall ? 0.62 : 0.66) - SH * sc * 0.75);
    const inside = (x, y) => y >= 0 && y < SH && x >= 0 && x < FW && full[y][x];
    const plot = (x, y, cc) => { for (let dy = 0; dy < sc; dy++) for (let dx = 0; dx < sc; dx++) px(Math.floor(ox + x * sc + dx), Math.floor(oy + y * sc + dy), cc); };
    for (let y = -1; y <= SH; y++) for (let x = -1; x <= FW; x++) {
      if (inside(x, y)) {
        const lit = !inside(x - 1, y - 1) ? 1.35 : (!inside(x + 1, y + 1) ? 0.6 : 1);
        const band = (y / SH) > 0.62 ? shade(col, 0.75) : col;
        plot(x, y, shade(band, lit));
      } else if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) plot(x, y, [10, 6, 20]);
    }
    // eyes
    const ey = Math.floor(SH * 0.3) + Math.floor(R() * 3), ex = Math.floor(SW * 0.55) + Math.floor(R() * 3);
    [ex, FW - 1 - ex].forEach(x => { plot(x, ey, [255, 255, 255]); plot(x, ey + 1, acc); });
    // accent stripes
    for (let y = 0; y < SH; y++) if (y % 4 === 1) for (let x = 0; x < FW; x++) if (inside(x, y) && inside(x, y - 1) && inside(x, y + 1) && R() < 0.25) plot(x, y, shade(acc, 0.9));
  }

  // radial glyph for spells / relics / terrain
  function glyph(px, W, H, c, R) {
    const col = hex(FACTION_INFO[c.faction].color), light = mix(col, [255, 255, 255], 0.55);
    const cx = W / 2, cy = H * 0.5, n = 5 + Math.floor(R() * 4), r0 = H * 0.18, r1 = H * 0.42;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const ray = Math.abs(Math.cos(a * n)) > 0.92 && d < r1 && d > r0 * 0.6;
      if (d < r0) px(x, y, mix(light, col, d / r0));
      else if (d < r0 + 1.2) px(x, y, [10, 6, 20]);
      else if (ray) px(x, y, mix(col, [10, 6, 20], (d - r0) / (r1 - r0) * 0.7));
    }
    if (c.type === 'Relic' || c.type === 'Terrain') {
      for (let y = Math.floor(cy - r0 * 0.6); y < cy + r0 * 0.6; y++) for (let x = Math.floor(cx - r0 * 0.4); x < cx + r0 * 0.4; x++) px(x, y, (x + y) % 2 ? [10, 6, 20] : shade(col, 0.5));
    }
  }

  function goldMap(r, g, b) {
    const l = Math.min(1, (0.3 * r + 0.59 * g + 0.11 * b) / 255 * 1.15);
    const stops = [[26, 14, 4], [74, 44, 10], [154, 106, 26], [224, 176, 64], [255, 224, 138], [255, 251, 232]];
    const t = l * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(t));
    return mix(stops[i], stops[i + 1], t - i);
  }
  function shinyMap(r, g, b) { // rotate hues toward teal/moonlight
    return [Math.round(g * 0.4 + b * 0.3), Math.round(r * 0.5 + g * 0.5), Math.round(r * 0.6 + b * 0.6)].map(v => Math.min(255, v + 10));
  }

  function procedural(id, finish) {
    const key = id + '|' + finish;
    if (cache[key]) return cache[key];
    const c = CARD_DB[id];
    const tall = finish !== 'normal';
    const W = tall ? 60 : 48, H = tall ? 84 : 40;
    const cv = canvas(W, H);
    if (!cv) return '';
    const ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
    const px = (x, y, cc) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = cc[0]; d[i + 1] = cc[1]; d[i + 2] = cc[2]; d[i + 3] = 255; };
    const seed = hash(id);
    background(px, W, H, c.faction, rng(seed), tall);
    if (ENGINE.isUnitCard(c)) creature(px, W, H, c, rng(seed ^ 0xabcdef), tall);
    else glyph(px, W, H, c, rng(seed ^ 0x1234));
    if (finish === 'gold' || finish === 'shiny') {
      for (let i = 0; i < d.length; i += 4) { const m = (finish === 'gold' ? goldMap : shinyMap)(d[i], d[i + 1], d[i + 2]); d[i] = m[0]; d[i + 1] = m[1]; d[i + 2] = m[2]; }
    }
    ctx.putImageData(img, 0, 0);
    return (cache[key] = cv.toDataURL());
  }

  // returns { src, cls } where cls hints how to fit the image
  function forCard(id, finish) {
    finish = finish || 'normal';
    const c = CARD_DB[id];
    const a = c.art || {};
    if (a.src) return { src: a.src, filter: '' };
    const has = n => n && ART_IMG[n];
    if (finish === 'normal' && has(a.img)) return { src: ART_IMG[a.img], filter: '' };
    if (finish === 'full' && has(a.full)) return { src: ART_IMG[a.full], filter: '' };
    if (finish === 'gold' && has(a.gold)) return { src: ART_IMG[a.gold], filter: '' };
    if (finish === 'shiny' && has(a.shiny)) return { src: ART_IMG[a.shiny], filter: '' };
    if (finish === 'shiny' && has(a.full)) return { src: ART_IMG[a.full], filter: 'hue-rotate(150deg) saturate(1.2)' };
    if (finish !== 'normal' && has(a.img)) return { src: ART_IMG[a.img], filter: finish === 'gold' ? 'sepia(1) saturate(2.2) brightness(1.05)' : (finish === 'shiny' ? 'hue-rotate(150deg)' : '') };
    return { src: procedural(id, finish), filter: '' };
  }
  function cardBack() { return ART_IMG.cardback || ''; }
  return { forCard, cardBack, procedural };
})();
