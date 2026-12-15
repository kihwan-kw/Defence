// =====================================================
// 17. 그리기: 게임 화면
// =====================================================
// =====================================================
// 3D 게임 화면: 게임 좌표(x,y)를 바닥 위 3D 좌표로 바꿔서 그림
// =====================================================
const ZK = 1.4;   // 세로(깊이) 방향 늘리기
const PCAM = { cx: 200, cy: 307, f: 1746, D: 2000, spin: 0, tilt: 0.95, bob: 0, amb: 0.5, dif: 0.58,
               fogCol: [20, 30, 30], fog0: 2000, fog1: 2900, fogMax: 0.55 };
function toW(x, y) { return [x - 200, 0, (350 - y) * ZK]; }
function proj(x, y, h) {
  const w = toW(x, y);
  const q = camPt([w[0], h, w[2]], PCAM);
  const sp = scrPt(q, PCAM);
  return [sp[0], sp[1], PCAM.f / q[2]];
}

function stageTheme(i) {
  const hue = stageHue(i);
  return { hue: hue, grass: hsl2rgb(hue, 38, 46), grass2: hsl2rgb(hue, 36, 43.5), sand: hsl2rgb(hue, 26, 74),
           edge: hsl2rgb(hue, 18, 42), edgeDark: hsl2rgb(hue, 18, 30), foliage: hsl2rgb((hue + 25) % 360, 45, 30),
           haze: hsl2rgb(hue, 35, 20) };
}

// 묶음(물체) 만들기 도우미: 위치/방향을 정해두고 상자와 원기둥을 붙임
function mk(F, tx, ty, tz, yaw, layer, grp, sc) {
  sc = sc || 1;
  const tag = n => { for (let i = n; i < F.length; i++) F[i].grp = grp; };
  return {
    box(ox, oy, oz, w, h, d, c, emis) {
      const n = F.length; addBox(F, ox * sc, oy * sc, oz * sc, w * sc, h * sc, d * sc, c, yaw, tx, ty, tz, layer, emis); tag(n);
    },
    cyl(ox, oy, oz, rt, rb, h, sides, cs, ct, emis) {
      const r = rotYp(ox * sc, oz * sc, yaw); const n = F.length;
      addFrustum(F, tx + r[0], ty + oy * sc, tz + r[1], rt * sc, rb * sc, h * sc, sides, cs, ct, yaw, layer, emis); tag(n);
    }
  };
}
function flatPoly(F, pts, y, c, layer, grp, a, emis) {
  F.push({ p: pts.map(q => [q[0], y, q[1]]), n: [0, 1, 0], c: c, layer: layer, grp: grp, a: a, emis: emis });
}
function ellipsePts(cx, cz, rx, rz, n) {
  const o = [];
  for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; o.push([cx + rx * Math.cos(a), cz + rz * Math.sin(a)]); }
  return o;
}

// ----- 나무, 바위, 크리스탈 -----
function addDecor(F, x, z, kind, rnd, th) {
  const grp = { p: [x, 0, z] };
  const sc = 0.8 + rnd() * 0.6;
  const m = mk(F, x, 0, z, rnd() * 6, 5, grp);
  const fol = mixRgb(th.foliage, [255, 255, 255], rnd() * 0.18);
  const fol2 = mixRgb(fol, [255, 255, 255], 0.12);
  if (kind === 0) {            // 소나무
    m.cyl(0, 0, 0, 2 * sc, 2.6 * sc, 7 * sc, 5, [96, 64, 40], [96, 64, 40]);
    m.cyl(0, 5 * sc, 0, 1, 11 * sc, 14 * sc, 7, fol, fol2);
    m.cyl(0, 14 * sc, 0, 1, 9 * sc, 12 * sc, 7, fol, fol2);
    m.cyl(0, 22 * sc, 0, 0.5, 7 * sc, 11 * sc, 7, fol, fol2);
  } else if (kind === 1) {     // 둥근 나무
    m.cyl(0, 0, 0, 2.4 * sc, 3 * sc, 11 * sc, 5, [104, 70, 44], [104, 70, 44]);
    m.cyl(0, 9 * sc, 0, 8 * sc, 11 * sc, 9 * sc, 8, fol, fol2);
    m.cyl(0, 17 * sc, 0, 3 * sc, 8 * sc, 7 * sc, 8, fol2, fol2);
  } else if (kind === 2) {     // 바위
    const g = [128, 130, 138];
    m.cyl(0, 0, 0, 5 * sc, 10 * sc, 7 * sc, 6, g, mixRgb(g, [255, 255, 255], 0.2));
    m.cyl(3, 6 * sc, 1, 2 * sc, 5 * sc, 4 * sc, 5, g, mixRgb(g, [255, 255, 255], 0.25));
  } else {                     // 크리스탈
    const c1 = hsl2rgb((th.hue + 170) % 360, 70, 65);
    m.cyl(0, 0, 0, 0.5, 6 * sc, 24 * sc, 5, c1, mixRgb(c1, [255, 255, 255], 0.5), true);
    m.cyl(6, 0, 3, 0.4, 4 * sc, 14 * sc, 5, c1, mixRgb(c1, [255, 255, 255], 0.5), true);
  }
  const rr = kind === 2 ? 11 : (kind === 3 ? 8 : 13) * sc;
  flatPoly(F, ellipsePts(x + 3, z - 2, rr, rr * 0.8, 10), 0.8, [0, 0, 0], 4, null, 0.22, true);
}

// 길 모양 (월드 좌표로 만들어서 어느 방향이든 폭이 같게)
function addPath(F, th, pth) {
  const pts = pth.map(q => toW(q.x, q.y));
  if (pth[0].y <= 5) pts.unshift(toW(pth[0].x, pth[0].y - 170));
  const sandD = mixRgb(th.sand, [0, 0, 0], 0.12);
  for (let i = 1; i < pts.length; i++) {
    const A = pts[i - 1], B = pts[i];
    const dx = B[0] - A[0], dz = B[2] - A[2], len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const nx = -dz / len, nz = dx / len;
    const quad = (w, y, col, layer) => F.push({ p: [[A[0] + nx * w, y, A[2] + nz * w], [B[0] + nx * w, y, B[2] + nz * w],
      [B[0] - nx * w, y, B[2] - nz * w], [A[0] - nx * w, y, A[2] - nz * w]], n: [0, 1, 0], c: col, layer: layer });
    for (const sg of [-1, 1]) {
      F.push({ p: [[A[0] + sg * nx * 24, 3, A[2] + sg * nz * 24], [B[0] + sg * nx * 24, 3, B[2] + sg * nz * 24],
                   [B[0] + sg * nx * 24, 0, B[2] + sg * nz * 24], [A[0] + sg * nx * 24, 0, A[2] + sg * nz * 24]],
               n: [sg * nx, 0, sg * nz], c: th.edgeDark, layer: 1 });
    }
    quad(24, 3, th.edge, 2);
    quad(20, 3.3, th.sand, 3);
    for (let t = 16; t < len - 6; t += 26) {      // 돌판 이음새
      const cx = A[0] + dx / len * t, cz = A[2] + dz / len * t, ux = dx / len * 0.8, uz = dz / len * 0.8;
      F.push({ p: [[cx + nx * 20 - ux, 3.5, cz + nz * 20 - uz], [cx + nx * 20 + ux, 3.5, cz + nz * 20 + uz],
                   [cx - nx * 20 + ux, 3.5, cz - nz * 20 + uz], [cx - nx * 20 - ux, 3.5, cz - nz * 20 - uz]],
               n: [0, 1, 0], c: sandD, layer: 4 });
    }
  }
  for (const P of pts) {
    addFrustum(F, P[0], 0, P[2], 24, 24, 3, 14, th.edgeDark, th.edge, 0, 1);
    flatPoly(F, ellipsePts(P[0], P[2], 20, 20, 14), 3.3, th.sand, 3);
  }
}

// ----- 카메라: 확대해서 보다가 드래그로 옮김 -----
let camU = 1, camUT = 1, camX = 200, camY = 330;   // camU: 0=전체보기 1=확대
function clampCam() {
  camX = Math.max(95, Math.min(Math.max(95, worldW - 95), camX));
  camY = Math.max(190, Math.min(Math.max(190, worldH - 140), camY));
}
function updateCam() {
  camU += (camUT - camU) * 0.16;
  if (Math.abs(camUT - camU) < 0.003) camU = camUT;
  const u = camU;
  PCAM.D = 2000 + (700 - 2000) * u;
  PCAM.f = 1746 + (1085 - 1746) * u;
  PCAM.fog0 = PCAM.D * 0.97; PCAM.fog1 = PCAM.D * 1.9 + 300; PCAM.fogMax = 0.45 + 0.25 * u;
  const tx = camX * u + 200 * (1 - u), ty = camY * u + 350 * (1 - u);
  PCAM.cx = 0; PCAM.cy = 0;
  const w = toW(tx, ty);
  const sp = scrPt(camPt([w[0], 0, w[2]], PCAM), PCAM);
  PCAM.cx = 200 - sp[0];
  PCAM.cy = 307 + 33 * u - sp[1];
}

// 정적 면(바닥/길/나무)을 100×100 칸으로 나눠서 화면 근처 것만 그림
const BK = 100;
function bucketize(F) {
  const B = {};
  for (const f of F) {
    let cx = 0, cz = 0;
    for (const q of f.p) { cx += q[0]; cz += q[2]; }
    cx /= f.p.length; cz /= f.p.length;
    const key = Math.floor((cx + 200) / BK) + ',' + Math.floor((350 - cz / ZK) / BK);
    (B[key] = B[key] || []).push(f);
  }
  return B;
}
function visibleStatic(B) {
  const out = [];
  const x0 = Math.floor((camX - 260) / BK), x1 = Math.floor((camX + 260) / BK);
  const y0 = Math.floor((camY - 340) / BK), y1 = Math.floor((camY + 260) / BK);
  for (let bx = x0; bx <= x1; bx++) for (let by = y0; by <= y1; by++) {
    const a = B[bx + ',' + by];
    if (a) for (let i = 0; i < a.length; i++) out.push(a[i]);
  }
  return out;
}

let staticBg = null, staticBgIdx = -1, staticTheme = null;
function buildStaticBg(i) {
  const th = stageTheme(i);
  staticTheme = th;
  PCAM.fogCol = th.haze;
  const st = STAGES[i];
  const F = [];
  // 바닥 타일
  const T = 60;
  const WW = st.W || 400, HH = st.H || 700;
  const gx0 = Math.floor(-520 / T), gx1 = Math.ceil((WW + 120) / T);
  const gz0 = Math.floor((350 - HH - 360) * ZK / T), gz1 = Math.ceil((350 + 400) * ZK / T);
  for (let gx = gx0; gx < gx1; gx++) {
    for (let gz = gz0; gz < gz1; gz++) {
      const hsh = (((gx * 73856093) ^ (gz * 19349663)) >>> 0) % 1000 / 1000;
      const c = mixRgb(((gx + gz) & 1) ? th.grass : th.grass2, hsh < 0.5 ? [0, 0, 0] : [255, 255, 255], 0.05 * Math.abs(hsh - 0.5) * 2);
      const x0 = gx * T, z0 = gz * T;
      F.push({ p: [[x0, 0, z0 + T], [x0 + T, 0, z0 + T], [x0 + T, 0, z0], [x0, 0, z0]], n: [0, 1, 0], c: c, layer: 0 });
    }
  }
  addPath(F, th, st.path);
  {   // 풀무늬 얼룩과 작은 꽃
    const gr = mulberry32(555 + i * 31);
    const nP = Math.round((WW + 140) * (HH + 340) / 1800);
    for (let k = 0; k < nP; k++) {
      const x = -70 + gr() * (WW + 140), y = -140 + gr() * (HH + 340);
      if (distToPath(x, y, st.path) < 34) continue;
      const w = toW(x, y), rr = 6 + gr() * 12;
      const tone = gr() < 0.5 ? [0, 0, 0] : [255, 255, 255];
      flatPoly(F, ellipsePts(w[0], w[2], rr, rr * 0.8, 8), 0.2, mixRgb(th.grass, tone, 0.07 + gr() * 0.05), 1, null);
    }
    const nF = Math.round(nP / 4);
    const pal = [[255, 240, 120], [255, 255, 255], [255, 150, 190], [190, 160, 255]];
    for (let k = 0; k < nF; k++) {
      const x = -70 + gr() * (WW + 140), y = -140 + gr() * (HH + 340);
      if (distToPath(x, y, st.path) < 30) continue;
      const w = toW(x, y), c = pal[Math.floor(gr() * pal.length)];
      for (let m = 0; m < 3; m++) {
        const ox = (gr() - 0.5) * 8, oz = (gr() - 0.5) * 8;
        flatPoly(F, [[w[0] + ox - 1.3, w[2] + oz - 1.3], [w[0] + ox + 1.3, w[2] + oz - 1.3], [w[0] + ox + 1.3, w[2] + oz + 1.3], [w[0] + ox - 1.3, w[2] + oz + 1.3]], 0.5, c, 3, null);
      }
    }
  }
  // 시작 문
  const p0 = toW(st.path[0].x, st.path[0].y - 6);
  const gp = { p: [p0[0], 0, p0[2]] };
  const gm = mk(F, p0[0], 0, p0[2], 0, 5, gp);
  const stone = [110, 112, 124];
  gm.box(-24, 14, 0, 7, 28, 7, stone); gm.box(24, 14, 0, 7, 28, 7, stone);
  gm.box(0, 29, 0, 58, 6, 8, mixRgb(stone, [255, 255, 255], 0.15));
  gm.box(0, 36, 0, 14, 8, 8, [200, 60, 50]);
  // 장식 (나무/바위/크리스탈)
  const rnd = mulberry32(1000 + i * 77);
  const end = st.path[st.path.length - 1];
  let placed = 0;
  const list = [];
  const want = Math.round((WW + 140) * (HH + 340) / 3600);
  for (let tries = 0; tries < want * 20 && placed < want; tries++) {
    const x = -70 + rnd() * (WW + 140), y = -140 + rnd() * (HH + 340);
    if (distToPath(x, y, st.path) < 50) continue;
    if (st.slots.some(sl => Math.hypot(sl.x - x, sl.y - y) < 40)) continue;
    if (Math.hypot(x - end.x, y - Math.min(end.y, HH - 40)) < 55) continue;
    if (Math.hypot(x - st.path[0].x, y - st.path[0].y) < 50) continue;
    if (list.some(o => Math.hypot(o.x - x, o.y - y) < 26)) continue;
    list.push({ x: x, y: y });
    const w = toW(x, y);
    const r = rnd();
    addDecor(F, w[0], w[2], r < 0.45 ? 0 : r < 0.68 ? 1 : r < 0.9 ? 2 : 3, rnd, th);
    placed++;
  }
  return bucketize(F);
}

// ----- 타워 -----
function addTower(F, tw) {
  const w = toW(tw.x, tw.y);
  const grp = { p: [w[0], 0, w[2]] };
  const L = tw.level;
  const col = hexToRgb(tw.color), dk = mixRgb(col, [0, 0, 0], 0.4), lt = mixRgb(col, [255, 255, 255], 0.32);
  const gold = [240, 190, 60];
  const yaw = Math.atan2(ZK * Math.sin(tw.angle), Math.cos(tw.angle));
  const rec = tw.recoil;
  const SC = 1.25;
  const base = mk(F, w[0], 3, w[2], 0, 5, grp, SC);
  let hy, top, muz;
  if (tw.type === 'machinegun') {
    base.cyl(0, 0, 0, 10, 13, 9, 8, dk, col);
    if (L >= 2) base.cyl(0, 9, 0, 10.6, 10.6, 2, 8, gold, gold);
    hy = 9 + (L >= 2 ? 2 : 0);
    const t = mk(F, w[0], 3 + hy * SC, w[2], yaw, 5, grp, SC);
    t.cyl(0, 0, 0, 5.5, 8.5, 8, 8, col, lt);
    t.box(14 - rec, 5, 3.4, 20, 3.2, 3.2, [45, 45, 58]);
    t.box(14 - rec, 5, -3.4, 20, 3.2, 3.2, [45, 45, 58]);
    if (L >= 3) { t.box(12 - rec, 9.5, 0, 16, 3, 3, [45, 45, 58]); t.cyl(-3, 8, 0, 0.8, 0.8, 7, 4, gold, gold); }
    top = 3 + hy + 9; muz = 3 + hy + 5;
  } else if (tw.type === 'cannon') {
    base.cyl(0, 0, 0, 12, 15, 10, 8, dk, col);
    if (L >= 2) base.cyl(0, 10, 0, 12.6, 12.6, 2, 8, gold, gold);
    hy = 10 + (L >= 2 ? 2 : 0);
    const t = mk(F, w[0], 3 + hy * SC, w[2], yaw, 5, grp, SC);
    t.cyl(0, 0, 0, 8, 11, 8, 8, col, lt);
    const bh = L >= 3 ? 10 : 8.5;
    t.box(15 - rec, 4.5, 0, 22, bh, bh, [66, 50, 42]);
    t.box(26 - rec, 4.5, 0, 3.5, bh + 2.5, bh + 2.5, [30, 22, 16]);
    t.box(-7, 4, 0, 6, 7, 10, dk);
    if (L >= 3) t.box(12 - rec, 4.5, 0, 2, bh + 2, bh + 2, gold);
    top = 3 + hy + 9; muz = 3 + hy + 4.5;
  } else if (tw.type === 'frost') {
    base.cyl(0, 0, 0, 10, 13, 8, 8, dk, col);
    if (L >= 2) base.cyl(0, 8, 0, 10.6, 10.6, 2, 8, gold, gold);
    hy = 8 + (L >= 2 ? 2 : 0);
    const ice = [170, 235, 255], ice2 = [225, 250, 255];
    const t = mk(F, w[0], 3 + hy * SC, w[2], yaw, 5, grp, SC);
    t.cyl(0, 0, 0, 0.4, 6.5, 16 + L * 2, 6, ice, ice2, true);
    t.cyl(5.5, 0, 3.5, 0.3, 3.4, 9, 5, ice, ice2, true);
    t.cyl(-5, 0, -3.5, 0.3, 3, 8, 5, ice, ice2, true);
    if (L >= 3) t.cyl(-3, 0, 6, 0.3, 2.8, 11, 5, ice, ice2, true);
    t.box(8 - rec, 6, 0, 7, 3, 3, [60, 200, 235], true);
    top = 3 + hy + 17 + L * 2; muz = 3 + hy + 6;
  } else if (tw.type === 'tesla') {
    base.cyl(0, 0, 0, 10, 13, 8, 8, dk, col);
    if (L >= 2) base.cyl(0, 8, 0, 10.6, 10.6, 2, 8, gold, gold);
    hy = 8 + (L >= 2 ? 2 : 0);
    const metal = [170, 176, 192], cu = [200, 120, 60];
    const t = mk(F, w[0], 3 + hy * SC, w[2], yaw, 5, grp, SC);
    t.cyl(0, 0, 0, 3, 4, 16, 8, metal, metal);
    for (let k = 0; k < 2 + L; k++) t.cyl(0, 3 + k * 4, 0, 6.5 - k * 0.4, 6.5 - k * 0.4, 1.6, 8, cu, cu);
    const on = tw.flash > 0;
    const glow = on ? [255, 255, 255] : [120, 235, 255];
    t.cyl(0, 15, 0, 4.2, 5.2, 6, 8, glow, glow, true);
    t.box(7, 17, 3.4, 8, 1.6, 1.6, metal); t.box(7, 17, -3.4, 8, 1.6, 1.6, metal);
    top = 3 + hy + 22; muz = 3 + hy + 17;
  } else if (tw.type === 'flame') {
    base.cyl(0, 0, 0, 10, 13, 8, 8, dk, col);
    if (L >= 2) base.cyl(0, 8, 0, 10.6, 10.6, 2, 8, gold, gold);
    hy = 8 + (L >= 2 ? 2 : 0);
    const t = mk(F, w[0], 3 + hy * SC, w[2], yaw, 5, grp, SC);
    t.cyl(0, 0, 0, 6, 8, 7, 8, col, lt);
    t.box(-6, 6, 4.5, 8, 7, 5, [200, 60, 40]); t.box(-6, 6, -4.5, 8, 7, 5, [200, 60, 40]);
    if (L >= 3) t.box(-6, 12, 0, 8, 5, 6, [200, 60, 40]);
    t.box(11 - rec, 4.5, 0, 14, 3.6 + L * 0.6, 3.6 + L * 0.6, [50, 46, 46]);
    t.box(18.5 - rec, 4.5, 0, 2, 5, 5, [30, 28, 28]);
    t.cyl(20, 3.5, 0, 0.4, 2.2, 5, 5, [255, 190, 60], [255, 240, 140], true);
    top = 3 + hy + 10; muz = 3 + hy + 4.5;
  } else {
    base.cyl(0, 0, 0, 7, 10, 20, 8, dk, col);
    if (L >= 2) base.cyl(0, 20, 0, 7.5, 7.5, 2, 8, gold, gold);
    hy = 20 + (L >= 2 ? 2 : 0);
    const t = mk(F, w[0], 3 + hy * SC, w[2], yaw, 5, grp, SC);
    t.cyl(0, 0, 0, 6, 7.5, 7, 6, col, lt);
    t.box(22 - rec, 3.5, 0, 38, 2.6, 2.6, [34, 34, 46]);
    t.box(8, 8.2, 0, 9, 3, 3, [74, 74, 90]);
    t.box(12.8, 8.2, 0, 1, 2.4, 2.4, [140, 220, 255], true);
    if (L >= 3) { t.cyl(-3, 7, 0, 0.6, 0.6, 9, 4, gold, gold); t.box(22 - rec, 3.5, 0, 6, 4, 4, gold); }
    top = 3 + hy + 8; muz = 3 + hy + 3.5;
  }
  return { top: 3 + (top - 3) * SC, muz: 3 + (muz - 3) * SC };
}

// ----- 적 -----
function addEnemy(F, e) {
  const w = toW(e.x, e.y);
  const tg = path[Math.min(e.target, path.length - 1)];
  const tw = toW(tg.x, tg.y);
  let hx = tw[0] - w[0], hz = tw[2] - w[2];
  if (hx * hx + hz * hz < 0.01) { hx = 0; hz = -1; }
  const yaw = -Math.atan2(hz, hx);
  const hurt = e.hurt > 0;
  const base = hurt ? [255, 255, 255] : (e.slowT > 0 ? mixRgb(hexToRgb(e.color), [110, 200, 255], 0.55) : hexToRgb(e.color));
  const dk = hurt ? base : mixRgb(base, [0, 0, 0], 0.35), lt = hurt ? base : mixRgb(base, [255, 255, 255], 0.22);
  const grp = { p: [w[0], 0, w[2]] };
  const m = mk(F, w[0], 0, w[2], yaw, 5, grp);
  const type = e.type || 'zombie';
  const sw = Math.sin(e.anim), bob = Math.abs(sw) * 1.6;
  const white = [255, 255, 255], black = [20, 20, 28];
  const bone = hurt ? base : [225, 215, 175];
  flatPoly(F, ellipsePts(w[0], w[2], e.size * 1.7, e.size * 1.4, 10), 0.9, [0, 0, 0], 4, null, 0.25, true);
  let top;
  if (type === 'zombie' || type === 'runner') {
    const run = type === 'runner';
    const s = e.size / 11 * 1.7;
    const B = (ox, oy, oz, bw, bh, bd, c, em) => m.box(ox * s, oy * s, oz * s, bw * s, bh * s, bd * s, c, em);
    const lh = run ? 10 : 8, sg = run ? 4 : 2.5;
    B(sw * sg, lh / 2, 3, 3.6, lh, 3.6, dk); B(-sw * sg, lh / 2, -3, 3.6, lh, 3.6, dk);
    const ty = lh + (run ? 4.5 : 5.5) + bob * 0.3;
    B(run ? 1 : 0, ty, 0, 7, run ? 9 : 11, run ? 8.5 : 11, base);
    B(run ? 1 : 0, ty - 1, 0, 7.6, 3, run ? 9 : 11.6, dk);
    const hy = ty + (run ? 4.5 : 5.5) + 4 + bob * 0.3, hxo = run ? 3 : 1;
    B(hxo, hy, 0, 8, 8, 8, lt);
    B(hxo + 4.1, hy + 1, 2.2, 0.8, 2.4, 2.2, white); B(hxo + 4.1, hy + 1, -2.2, 0.8, 2.4, 2.2, white);
    B(hxo + 4.6, hy + 0.8, 2.2, 0.6, 1.4, 1.2, black); B(hxo + 4.6, hy + 0.8, -2.2, 0.6, 1.4, 1.2, black);
    if (run) {
      B(hxo, hy + 3, 0, 8.4, 1.8, 8.4, [200, 40, 40]);
      B(-3 + sw * 2, ty + 1, 5.5, 8, 2.6, 2.6, base); B(-3 - sw * 2, ty + 1, -5.5, 8, 2.6, 2.6, base);
    } else {
      B(5, ty + 2, 6.5, 10, 3, 3, base); B(5, ty + 2, -6.5, 10, 3, 3, base);
    }
    top = (hy + 4) * s;
  } else if (type === 'swarmer') {
    const s = e.size / 8 * 1.5;
    const B = (ox, oy, oz, bw, bh, bd, c, em) => m.box(ox * s, oy * s, oz * s, bw * s, bh * s, bd * s, c, em);
    const C = (ox, oy, oz, rt, rb, h, sd, cs, ct, em) => m.cyl(ox * s, oy * s, oz * s, rt * s, rb * s, h * s, sd, cs, ct, em);
    for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) B((k - 1) * 3 + Math.sin(e.anim * 1.6 + k * 2 + (sg > 0 ? 1.5 : 0)) * 1.4, 1.6, sg * 4.6, 1.3, 3.2, 1.3, dk);
    C(0, 2.5, 0, 3.2, 5, 5, 6, base, lt);
    C(3.5, 3, 0, 2.2, 3.2, 3.5, 6, lt, lt);
    B(5.6, 5.4, 1.4, 0.6, 1.5, 1.5, [255, 255, 255]); B(5.6, 5.4, -1.4, 0.6, 1.5, 1.5, [255, 255, 255]);
    B(5.9, 5.3, 1.4, 0.5, 0.8, 0.8, black); B(5.9, 5.3, -1.4, 0.5, 0.8, 0.8, black);
    B(5.5, 2.6, 1.2, 2.2, 0.7, 0.7, bone); B(5.5, 2.6, -1.2, 2.2, 0.7, 0.7, bone);
    top = 9 * s;
  } else if (type === 'splitter' || type === 'slime') {
    const s = e.size / 9 * 1.5;
    const wob = 1 + 0.1 * Math.sin(e.anim * 2.2);
    const C = (ox, oy, oz, rt, rb, h, sd, cs, ct, em) => m.cyl(ox * s, oy * s, oz * s, rt * s, rb * s, h * s, sd, cs, ct, em);
    const B = (ox, oy, oz, bw, bh, bd, c, em) => m.box(ox * s, oy * s, oz * s, bw * s, bh * s, bd * s, c, em);
    C(0, 0, 0, 7 * wob, 9.2 * wob, 6, 8, base, lt);
    C(0, 6, 0, 3.4, 7 * wob, 5, 8, lt, mixRgb(lt, white, 0.3));
    if (type === 'splitter') { C(5, 0, -7, 2.4, 4.4, 4, 6, base, lt); C(-4, 0, 7, 2, 3.8, 3.5, 6, base, lt); }
    B(5.6, 7.4, 2.4, 0.8, 2.6, 2.4, white); B(5.6, 7.4, -2.4, 0.8, 2.6, 2.4, white);
    B(6.1, 7.2, 2.4, 0.6, 1.4, 1.2, black); B(6.1, 7.2, -2.4, 0.6, 1.4, 1.2, black);
    top = 13 * s;
  } else if (type === 'healer') {
    const s = e.size / 11 * 1.7;
    const B = (ox, oy, oz, bw, bh, bd, c, em) => m.box(ox * s, oy * s, oz * s, bw * s, bh * s, bd * s, c, em);
    const C = (ox, oy, oz, rt, rb, h, sd, cs, ct, em) => m.cyl(ox * s, oy * s, oz * s, rt * s, rb * s, h * s, sd, cs, ct, em);
    const hv = 1.5 + Math.sin(e.anim * 1.3) * 1.2;      // 둥둥 떠다님
    const skin = hurt ? base : [240, 214, 188];
    C(0, hv, 0, 3.4, 8, 14, 8, base, lt);
    B(0, hv + 13.5, 0, 4.4, 3, 13, lt);
    B(0.5, hv + 18.5, 0, 6.4, 6.4, 6.4, skin);
    B(0, hv + 20.6, 0, 7.4, 3.4, 7.4, dk);
    B(3.4, hv + 18.4, 1.7, 0.6, 1.2, 1.2, black); B(3.4, hv + 18.4, -1.7, 0.6, 1.2, 1.2, black);
    B(3, hv + 11, 6, 6, 2.2, 2.2, base);
    B(5, hv + 9, 8, 1.4, 21, 1.4, hurt ? base : [110, 80, 50]);
    B(5, hv + 20.5, 8, 4.2, 4.2, 4.2, hurt ? base : [120, 255, 160], true);
    top = (hv + 24) * s;
  } else {
    const boss = type === 'boss', giant = type === 'giant', brute = type === 'brute';
    const s = e.size / 16 * 1.35;
    const B = (ox, oy, oz, bw, bh, bd, c, em) => m.box(ox * s, oy * s, oz * s, bw * s, bh * s, bd * s, c, em);
    const C = (ox, oy, oz, rt, rb, h, sd, cs, ct, em) => m.cyl(ox * s, oy * s, oz * s, rt * s, rb * s, h * s, sd, cs, ct, em);
    const armor = hurt ? base : [130, 136, 152], armorL = hurt ? base : [176, 182, 198];
    B(sw * 2, 5, 5, 6, 10, 6, dk); B(-sw * 2, 5, -5, 6, 10, 6, dk);
    C(0, 8 + bob * 0.2, 0, 10, 13, 16, 8, base, lt);
    C(0, 20 + bob * 0.2, 0, 9, 12, 5, 8, armor, armorL);
    B(3, 29 + bob * 0.2, 0, 9, 8, 9, lt);
    const eyeC = boss ? [255, 60, 60] : white;
    B(7.6, 29.5 + bob * 0.2, 2.5, 0.8, 2.8, 2.6, eyeC, boss); B(7.6, 29.5 + bob * 0.2, -2.5, 0.8, 2.8, 2.6, eyeC, boss);
    if (!boss) { B(8.1, 29.3 + bob * 0.2, 2.5, 0.6, 1.4, 1.2, black); B(8.1, 29.3 + bob * 0.2, -2.5, 0.6, 1.4, 1.2, black); }
    B(7, 18, 10, 10, 5, 5, base); B(7, 18, -10, 10, 5, 5, base);
    if (boss) {
      for (const z of [-3.5, 0, 3.5]) C(2, 33 + bob * 0.2, z, 0.3, 1.8, z === 0 ? 9 : 6, 5, [240, 190, 60], [255, 230, 120]);
      B(-6, 18, 0, 2, 20, 17, hurt ? base : [60, 22, 84]);
    } else if (giant || brute) {
      for (const z of [-11, 11]) C(0, 22, z, 0.3, 2.2, 6, 5, bone, bone);
      if (brute) { C(1, 33, 0, 0.3, 2, 7, 5, bone, bone); B(4, 31, 0, 3, 2, 10, hurt ? base : [90, 94, 108]); }
      else B(11, 24, 12, 3.6, 22, 3.6, hurt ? base : [100, 70, 44]);
    } else {
      for (const z of [-4.5, 4.5]) C(1, 33 + bob * 0.2, z, 0.4, 2, 7, 5, bone, bone);
    }
    top = (boss ? 43 : 38) * s;
  }
  return top;
}

// ----- 바닥 위 점 이어 그리기 -----
function groundLoop(x, y, r, n, h) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = i * 2 * Math.PI / n;
    const q = proj(x + Math.cos(a) * r, y + Math.sin(a) * r, h);
    if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
  }
}

// ----- 효과 (3D 위치를 화면에 옮겨서 그림) -----
function drawEffect(ef) {
  const p = 1 - ef.life / ef.max;
  if (ef.type === 'tracer' || ef.type === 'beam') {
    const h1 = ef.type === 'beam' ? 30 : 17, h2 = 10;
    const a = proj(ef.x1, ef.y1, h1), b = proj(ef.x2, ef.y2, h2);
    if (ef.type === 'tracer') {
      const t = Math.max(0, p - 0.45), hh = p;
      ctx.strokeStyle = ef.color; ctx.lineWidth = ef.w + 1; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      ctx.lineTo(a[0] + (b[0] - a[0]) * hh, a[1] + (b[1] - a[1]) * hh);
      ctx.stroke();
      ctx.lineCap = 'butt';
    } else {
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = ef.color; ctx.lineWidth = ef.w + 3;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(b[0], b[1], 6 * (1 - p) + 2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (ef.type === 'bolt') {
    const pts = ef.pts.map(q => proj(q.x, q.y, q.h));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const pass of [0, 1]) {
      ctx.strokeStyle = pass === 0 ? 'rgba(120,230,255,0.55)' : '#ffffff';
      ctx.lineWidth = pass === 0 ? 6 : 2;
      ctx.beginPath();
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        ctx.moveTo(a[0], a[1]);
        const segs = 5;
        for (let k = 1; k < segs; k++) {
          const t = k / segs;
          const jx = Math.sin(ef.life * 7.1 + k * 3.7 + i) * 7, jy = Math.cos(ef.life * 5.3 + k * 2.9 + i) * 7;
          ctx.lineTo(a[0] + (b[0] - a[0]) * t + jx, a[1] + (b[1] - a[1]) * t + jy);
        }
        ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
    }
    ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
    for (const q of pts) {
      ctx.fillStyle = 'rgba(180,245,255,' + (0.8 * (1 - p)) + ')';
      ctx.beginPath(); ctx.arc(q[0], q[1], 7 * (1 - p) * q[2] + 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ef.type === 'flame') {
    const a = proj(ef.x1, ef.y1, 8), b = proj(ef.x2, ef.y2, 9);
    for (let k = 0; k < 6; k++) {
      const t = (k + 1) / 6 * Math.min(1, 0.4 + p * 1.4);
      const x = a[0] + (b[0] - a[0]) * t + Math.sin(ef.life * 3 + k * 2) * 3;
      const y = a[1] + (b[1] - a[1]) * t + Math.cos(ef.life * 4 + k) * 3 - t * 4;
      const r = (3 + t * 8) * a[2];
      ctx.fillStyle = 'rgba(255,' + (200 - k * 25) + ',40,' + (0.7 * (1 - p)) + ')';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ef.type === 'heal') {
    const q = proj(ef.x, ef.y, 3), r = ef.r * (0.2 + 0.8 * p) * q[2], ry = r * ZK * Math.sin(PCAM.tilt);
    ctx.strokeStyle = 'rgba(120,255,160,' + (0.8 * (1 - p)) + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(q[0], q[1], r, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(120,255,160,' + (0.12 * (1 - p)) + ')';
    ctx.beginPath(); ctx.ellipse(q[0], q[1], r, ry, 0, 0, Math.PI * 2); ctx.fill();
  } else if (ef.type === 'shell') {
    const x = ef.x1 + (ef.x2 - ef.x1) * p, y = ef.y1 + (ef.y2 - ef.y1) * p;
    const h = 18 - 12 * p + Math.sin(p * Math.PI) * 34;
    const q = proj(x, y, h), g = proj(x, y, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(g[0], g[1], 5 * g[2], 3 * g[2], 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,150,30,0.55)';
    ctx.beginPath(); ctx.arc(q[0], q[1], 7 * q[2], 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(q[0], q[1], 4.5 * q[2], 0, Math.PI * 2); ctx.fill();
  } else if (ef.type === 'boom') {
    const q = proj(ef.x, ef.y, 3), r = ef.r * (0.4 + 0.6 * p) * q[2], ry = r * ZK * Math.sin(PCAM.tilt);
    ctx.fillStyle = 'rgba(255,140,0,' + (0.55 * (1 - p)) + ')';
    ctx.beginPath(); ctx.ellipse(q[0], q[1], r, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,120,' + (0.8 * (1 - p)) + ')';
    ctx.beginPath(); ctx.ellipse(q[0], q[1] - r * 0.15, r * 0.5, ry * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,50,0,' + (0.7 * (1 - p)) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(q[0], q[1], r, ry, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (ef.type === 'puff') {
    const q = proj(ef.x, ef.y, 6 + p * 16);
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = ef.color;
    ctx.beginPath(); ctx.arc(q[0], q[1], ef.r * q[2], 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  } else if (ef.type === 'text') {
    const q = proj(ef.x, ef.y, 22);
    ctx.globalAlpha = Math.min(1, ef.life / 20);
    ctx.font = 'bold 16px sans-serif';
    ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    ctx.textAlign = 'center';
    ctx.strokeText(ef.text, q[0], q[1]);
    ctx.fillStyle = '#ffd400';
    ctx.fillText(ef.text, q[0], q[1]);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

// 오른쪽 위 작은 전체 지도 (반투명). 누르거나 끌면 그곳으로 이동
function drawMinimap() {
  const sc = Math.min(84 / worldW, 132 / worldH);
  const mw = worldW * sc, mh = worldH * sc;
  const mx = 400 - 6 - mw, my = 8;
  miniRect = { x: mx, y: my, w: mw, h: mh, s: sc };
  ctx.save();
  ctx.globalAlpha = 0.62;
  ctx.fillStyle = 'rgba(8,12,22,0.8)';
  rrect(mx - 3, my - 3, mw + 6, mh + 6, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
  rrect(mx - 3, my - 3, mw + 6, mh + 6, 6); ctx.stroke();
  ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
  const th = staticTheme;
  ctx.fillStyle = th ? rgbStr(th.grass, 0.55) : 'rgba(60,110,60,0.5)';
  ctx.fillRect(mx, my, mw, mh);
  // 길
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(235,225,190,0.95)'; ctx.lineWidth = Math.max(2.5, 40 * sc);
  ctx.beginPath();
  path.forEach((q, i) => { const x = mx + q.x * sc, y = my + q.y * sc; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.stroke();
  ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  // 타워 자리와 타워
  for (const sl of slots) {
    const x = mx + sl.x * sc, y = my + sl.y * sc;
    if (sl.tower) { ctx.fillStyle = sl.tower.color; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(100,225,255,0.9)'; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill(); }
  }
  // 기지
  const end = path[path.length - 1];
  ctx.fillStyle = '#e04a3a';
  ctx.fillRect(mx + end.x * sc - 3, my + Math.min(end.y, worldH - 40) * sc - 3, 6, 6);
  // 적
  for (const e of enemies) {
    ctx.fillStyle = e.type === 'boss' ? '#ff3df0' : '#ff4a3a';
    ctx.beginPath(); ctx.arc(mx + e.x * sc, my + e.y * sc, e.tank ? 2.6 : 1.8, 0, Math.PI * 2); ctx.fill();
  }
  if (bossWarn > 0 && Math.floor(Date.now() / 200) % 2 === 0) {
    ctx.fillStyle = '#ff2d2d';
    ctx.beginPath(); ctx.arc(mx + path[0].x * sc, my + path[0].y * sc + 4, 5, 0, Math.PI * 2); ctx.fill();
  }
  // 지금 보이는 범위
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3;
  ctx.strokeRect(mx + (camX - 129) * sc, my + (camY - 239) * sc, 258 * sc, 408 * sc);
  ctx.restore();
}

function drawHud(st) {
  const maxHp = 10 + metaBonus('base_hp');
  glassPanel(8, 8, 196, 72, 12);
  // 체력
  const low = baseHp / maxHp < 0.35;
  const pulse = low ? 1 + 0.12 * Math.sin(Date.now() / 120) : 1;
  drawHeart(26, 26, 8 * pulse);
  drawBar(42, 19, 112, 14, baseHp / maxHp, low ? '#ff8a7a' : '#ff6a6a', '#b01e2e');
  ctx.textAlign = 'left';
  btnText(Math.ceil(baseHp) + ' / ' + maxHp, 160, 31, 'bold 12px sans-serif', '#ffffff');
  // 돈
  drawCoin(26, 47, 8);
  btnText(String(Math.floor(money)), 42, 53, 'bold 18px sans-serif', '#ffe28a');
  // 웨이브
  btnText('STAGE ' + (stageIdx + 1), 120, 53, 'bold 12px sans-serif', '#9fb6e0');
  drawBar(18, 62, 176, 10, (wave - 1 + (waveSize ? spawnedCount / waveSize : 0)) / st.waves, '#7ad7ff', '#2a74c4');
  btnText('WAVE ' + wave + '/' + st.waves, 106, 70.5, 'bold 9px sans-serif', '#ffffff');
}

function drawPlay() {
  const st = STAGES[stageIdx];
  if (staticBgIdx !== stageIdx) { staticBg = buildStaticBg(stageIdx); staticBgIdx = stageIdx; }
  const th = staticTheme;
  PCAM.fogCol = th.haze;
  clampCam();
  updateCam();
  ctx.fillStyle = '#10141c';
  ctx.fillRect(0, 0, 400, 800);

  const F = [];
  // 선택한 타워 사거리 (바닥에 깔림)
  if (selected >= 0 && slots[selected].tower) {
    const tw = slots[selected].tower;
    const ring = (rr) => { const o = []; for (let k = 0; k < 56; k++) { const a = k * Math.PI * 2 / 56; const q = toW(tw.x + Math.cos(a) * rr, tw.y + Math.sin(a) * rr); o.push([q[0], q[2]]); } return o; };
    flatPoly(F, ring(tw.range), 3.5, [255, 170, 30], 4, null, 0.16, true);
    const o1 = ring(tw.range), o2 = ring(tw.range - 2.5);
    for (let k = 0; k < 56; k++) {
      const k2 = (k + 1) % 56;
      F.push({ p: [[o1[k][0], 3.6, o1[k][1]], [o1[k2][0], 3.6, o1[k2][1]], [o2[k2][0], 3.6, o2[k2][1]], [o2[k][0], 3.6, o2[k][1]]],
               n: [0, 1, 0], c: [255, 200, 60], layer: 4, emis: true, a: 0.85 });
    }
  }
  const end = path[path.length - 1];
  {   // 기지(집)
    const w = toW(end.x, Math.min(end.y, worldH - 40));
    const grp = { p: [w[0], 0, w[2]] };
    const m = mk(F, w[0], 0, w[2], 0, 5, grp);
    const fl = baseFlash / 12;
    const wall = mixRgb([204, 160, 104], [255, 40, 40], 0.6 * fl);
    const roof = mixRgb([190, 60, 48], [255, 120, 100], 0.5 * fl);
    flatPoly(F, ellipsePts(w[0] + 3, w[2] - 2, 30, 22, 12), 0.9, [0, 0, 0], 4, null, 0.25, true);
    m.box(0, 9, 0, 32, 18, 26, wall);
    m.cyl(0, 18, 0, 1, 25, 17, 4, roof, mixRgb(roof, [255, 255, 255], 0.15));
    m.box(0, 6, -13.2, 8, 12, 1.5, [70, 44, 24]);
    m.box(-10, 10, -13.2, 6, 6, 1.5, [150, 210, 240], true);
    m.box(10, 10, -13.2, 6, 6, 1.5, [150, 210, 240], true);
    m.cyl(15, 18, 8, 0.8, 0.8, 24, 4, [210, 210, 220], [210, 210, 220]);
    m.box(20, 38, 8, 10, 5, 0.8, [230, 60, 50], true);
  }
  const tops = [];
  for (let i = 0; i < slots.length; i++) {
    const sl = slots[i], w = toW(sl.x, sl.y);
    const grp = { p: [w[0], 0, w[2]] };
    const pm = mk(F, w[0], 0, w[2], 0, 5, grp);
    pm.cyl(0, 0, 0, 16, 18, 3, 10, [96, 100, 112], [136, 140, 152]);
    if (i === selected) {
      const pulse = 0.55 + 0.35 * Math.sin(Date.now() / 160);
      for (let k = 0; k < 16; k++) {
        const a0 = k * Math.PI / 8, a1 = (k + 1) * Math.PI / 8;
        F.push({ p: [[w[0] + 19.5 * Math.cos(a0), 3.4, w[2] + 19.5 * Math.sin(a0)], [w[0] + 24 * Math.cos(a0), 3.4, w[2] + 24 * Math.sin(a0)],
                     [w[0] + 24 * Math.cos(a1), 3.4, w[2] + 24 * Math.sin(a1)], [w[0] + 19.5 * Math.cos(a1), 3.4, w[2] + 19.5 * Math.sin(a1)]],
                 n: [0, 1, 0], c: [255, 175, 40], layer: 4, emis: true, a: pulse });
      }
    }
    if (!sl.tower) {
      const tt = Date.now() / 1000;
      const on = i === selected;
      const gc = on ? [255, 175, 40] : [90, 225, 255];
      const pulse = 0.55 + 0.35 * Math.sin(tt * 3 + i);
      flatPoly(F, ellipsePts(w[0], w[2], 12.5, 12.5, 16), 3.15, mixRgb(gc, [0, 0, 20], 0.78), 5, grp);
      for (let k = 0; k < 16; k++) {      // 빛나는 고리
        const a0 = k * Math.PI / 8, a1 = (k + 1) * Math.PI / 8;
        F.push({ p: [[w[0] + 12.5 * Math.cos(a0), 3.3, w[2] + 12.5 * Math.sin(a0)], [w[0] + 15 * Math.cos(a0), 3.3, w[2] + 15 * Math.sin(a0)],
                     [w[0] + 15 * Math.cos(a1), 3.3, w[2] + 15 * Math.sin(a1)], [w[0] + 12.5 * Math.cos(a1), 3.3, w[2] + 12.5 * Math.sin(a1)]],
                 n: [0, 1, 0], c: gc, layer: 5, emis: true, grp: grp, a: pulse });
      }
      const hv = 12 + Math.sin(tt * 2.2 + i) * 1.8;      // 둥둥 떠서 도는 보석
      const gm = mixRgb(gc, [255, 255, 255], 0.35);
      const dm = mk(F, w[0], 3, w[2], tt * 1.4, 5, grp);
      dm.cyl(0, hv, 0, 0.3, 4.6, 6, 4, gc, gm, true);
      dm.cyl(0, hv - 6, 0, 4.6, 0.3, 6, 4, mixRgb(gc, [0, 0, 0], 0.25), null, true);
    } else {
      tops[i] = addTower(F, sl.tower);
    }
  }
  const etop = [];
  for (const e of enemies) etop.push(addEnemy(F, e));

  render3D(visibleStatic(staticBg).concat(F), PCAM);

  // 총구 불꽃, 별, 체력바, 효과
  for (let i = 0; i < slots.length; i++) {
    const tw = slots[i].tower;
    if (!tw) continue;
    if (tw.flash > 0) {
      const q = proj(tw.x + Math.cos(tw.angle) * (tw.muzzle + 2), tw.y + Math.sin(tw.angle) * (tw.muzzle + 2), tops[i].muz);
      ctx.fillStyle = 'rgba(255,230,120,0.9)';
      ctx.beginPath(); ctx.arc(q[0], q[1], (5 + tw.level) * q[2], 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.arc(q[0], q[1], 2.6 * q[2], 0, Math.PI * 2); ctx.fill();
    }
    const q = proj(tw.x, tw.y, tops[i].top + 8);
    ctx.font = Math.round(12 + 5 * camU) + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText('★'.repeat(tw.level), q[0], q[1]);
    ctx.fillStyle = '#ffc933';
    ctx.fillText('★'.repeat(tw.level), q[0], q[1]);
    ctx.textAlign = 'left';
  }
  for (let k = 0; k < enemies.length; k++) {
    const e = enemies[k];
    const q = proj(e.x, e.y, etop[k] + 6);
    const bw = (e.size * 2.6 + 6) * q[2];
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(q[0] - bw / 2 - 1, q[1] - 1, bw + 2, 6);
    ctx.fillStyle = e.hp / e.maxHp > 0.5 ? '#55e055' : (e.hp / e.maxHp > 0.25 ? '#ffd23a' : '#ff5a4a');
    ctx.fillRect(q[0] - bw / 2, q[1], bw * Math.max(0, e.hp / e.maxHp), 4);
  }
  for (const ef of effects) drawEffect(ef);

  if (baseFlash > 0) {
    ctx.fillStyle = 'rgba(255,0,0,' + (0.3 * baseFlash / 12) + ')';
    ctx.fillRect(0, 0, 400, PANEL_Y);
  }

  drawMinimap();

  // 상단 정보
  drawHud(st);

  if (!result && !perkChoices) {
    if (waveFrame < 0) banner('첫 웨이브까지 ' + Math.ceil(-waveFrame / 60) + '초 - 타워를 설치하세요!');
    else if (breakTimer > 0) banner(wave + 1 === st.waves ? '다음은 마지막 웨이브 - 보스가 나옵니다! (' + Math.ceil(breakTimer / 60) + '초)' : '다음 웨이브까지 ' + Math.ceil(breakTimer / 60) + '초 (+30원)');
    else if (wave === st.waves && spawnedCount < waveSize && waveFrame > 0 && waveFrame < 160) banner('마지막 웨이브! 보스가 나옵니다');
  }

  // 자리 근처에 뜨는 메뉴 배경
  if (selected >= 0 && !result) {
    const hasT = !!slots[selected].tower;
    const R = hasT ? popupRect(selected, 2 * 112 + 4 + 16, 56 + 16, 56) : popupRect(selected, 3 * 80 + 2 * 4 + 16, 2 * 62 + 4 + 16, 30);
    glassPanel(R.x, R.y, R.w, R.h, 14, 'rgba(255,190,60,0.95)');
    const px = Math.max(R.x + 16, Math.min(R.x + R.w - 16, R.ax));       // 자리를 가리키는 작은 화살
    ctx.fillStyle = 'rgba(255,190,60,0.95)';
    ctx.beginPath();
    if (R.below) { ctx.moveTo(px - 9, R.y + 1); ctx.lineTo(px, R.y - 9); ctx.lineTo(px + 9, R.y + 1); }
    else { ctx.moveTo(px - 9, R.y + R.h - 1); ctx.lineTo(px, R.y + R.h + 9); ctx.lineTo(px + 9, R.y + R.h - 1); }
    ctx.fill();
  }

  // 보스 체력바
  const bossE = enemies.find(e => e.type === 'boss');
  if (bossE && !result) {
    const bx = 70, by = 90, bw = 230;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(bx - 3, by - 3, bw + 6, 20, 6); ctx.fill();
    ctx.fillStyle = '#c0392b'; rrect(bx, by, bw * Math.max(0, bossE.hp / bossE.maxHp), 14, 4); ctx.fill();
    ctx.textAlign = 'center'; ctx.font = 'bold 12px sans-serif';
    btnText('보스 ' + bossE.bossName, bx + bw / 2, by + 11, 'bold 12px sans-serif', '#fff');
    ctx.textAlign = 'left';
  }

  // 보스 출현 경고
  if (bossWarn > 0 && !result) {
    const t = Date.now() / 1000, k = 0.5 + 0.5 * Math.sin(t * 9);
    const vg = ctx.createRadialGradient(200, 350, 120, 200, 350, 460);
    vg.addColorStop(0, 'rgba(255,0,0,0)'); vg.addColorStop(1, 'rgba(255,0,0,' + (0.25 + 0.3 * k) + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 400, PANEL_Y);
    for (const yy of [250, 430]) {                       // 위험 줄무늬
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, yy, 400, 20);
      ctx.save(); ctx.beginPath(); ctx.rect(0, yy, 400, 20); ctx.clip();
      ctx.fillStyle = '#ffcf1f';
      for (let x = -40 + (t * 60) % 40; x < 440; x += 40) { ctx.beginPath(); ctx.moveTo(x, yy + 20); ctx.lineTo(x + 20, yy + 20); ctx.lineTo(x + 40, yy); ctx.lineTo(x + 20, yy); ctx.fill(); }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 270, 400, 160);
    ctx.textAlign = 'center';
    btnText('⚠ WARNING ⚠', 200, 330, 'bold ' + Math.round(40 + 4 * k) + 'px sans-serif', k > 0.5 ? '#ff4040' : '#ffd0d0');
    btnText('보스 출현!  ' + (BOSS_NAMES[stageIdx] || ''), 200, 372, 'bold 22px sans-serif', '#ffffff');
    btnText('지도의 깜빡이는 점이 출현 위치', 200, 405, '14px sans-serif', '#ffd0d0');
    ctx.textAlign = 'left';
  }

  if (perkChoices && !result) {
    ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(0, 0, 400, PANEL_Y);
    ctx.textAlign = 'center';
    btnText('웨이브 ' + wave + ' 클리어!', 200, 190, 'bold 18px sans-serif', '#9fd8ff');
    btnText('보너스 카드를 고르세요', 200, 228, 'bold 26px sans-serif', '#ffd84a');
    ctx.textAlign = 'left';
  }

  // 하단 메뉴 영역
  {
    const g = ctx.createLinearGradient(0, PANEL_Y, 0, 800);
    g.addColorStop(0, '#2b3550'); g.addColorStop(1, '#141a2c');
    ctx.fillStyle = g; ctx.fillRect(0, PANEL_Y, 400, 90);
    ctx.fillStyle = '#ffc933'; ctx.fillRect(0, PANEL_Y, 400, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, PANEL_Y + 2, 400, 6);
    ctx.textAlign = 'left';
    if (selected < 0) {
      ctx.textAlign = 'center';
      btnText('빛나는 자리를 눌러 타워를 지으세요', 134, 765, '14px sans-serif', '#cfd8ee');
      ctx.textAlign = 'left';
    } else if (!slots[selected].tower) {
      btnText('건설할 타워를 고르세요', 14, 735, 'bold 15px sans-serif', '#ffffff');
      btnText('위 메뉴에서 선택 · 돈이 모자라면 흐리게 표시', 14, 758, '12px sans-serif', '#9fb0c8');
    } else {
      const tw = slots[selected].tower;
      drawTowerIcon(32, 742, 17, tw.color, tw.type);
      btnText(tw.name + '  ' + '★'.repeat(tw.level) + '☆'.repeat(MAX_LEVEL - tw.level), 58, 733, 'bold 15px sans-serif', '#ffffff');
      btnText('공격력 ' + tw.damage.toFixed(1) + '   사거리 ' + Math.round(tw.range), 58, 752, '12px sans-serif', '#ffe28a');
      btnText(tw.desc, 14, 782, '12px sans-serif', '#aab4c8');
    }
  }
  for (const b of getButtons()) drawButton(b);

  // 결과 화면
  if (result) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, 400, 800);
    glassPanel(40, 250, 320, 260, 18, result.win ? 'rgba(255,210,70,0.95)' : 'rgba(255,90,80,0.9)');
    ctx.textAlign = 'center';
    btnText(result.win ? 'STAGE CLEAR!' : 'GAME OVER', 200, 312, 'bold 34px sans-serif', result.win ? '#ffd84a' : '#ff6a5a');
    drawCoin(122, 358, 9);
    btnText((result.win ? (result.first ? '첫 클리어 보상 ' : '재도전 보상 ') : '위로금 ') + '+' + result.reward, 214, 365, 'bold 17px sans-serif', '#ffe28a');
    if (result.win) {
      if (result.first && stageIdx + 1 < STAGES.length) btnText('다음 스테이지가 열렸습니다!', 200, 400, '15px sans-serif', '#ffffff');
    } else {
      btnText('웨이브 ' + wave + '까지 도달', 200, 400, '15px sans-serif', '#ffffff');
    }
    ctx.textAlign = 'left';
    for (const b of getButtons()) drawButton(b);
  }
}
