// =====================================================
// 3. 스테이지 정의 (맵 모양, 자리, 난이도)
//    새 스테이지는 여기에 하나 더 적으면 됨
// =====================================================
const STAGES = [
  { name:'초원 입구', bg:'#e9f4e2', waves:5, hpMult:0.7, speedMult:1.0,  rewardMult:1.0, reward:120, startMoney:120,
    path:[{x:50,y:0},{x:50,y:300},{x:300,y:300},{x:300,y:700}],
    slots:[{x:120,y:150},{x:130,y:230},{x:200,y:380},{x:200,y:520},{x:360,y:420},{x:360,y:580}] },

  { name:'굽이진 길', bg:'#f3ecdc', waves:6, hpMult:1.5, speedMult:1.05, rewardMult:1.2, reward:180, startMoney:140,
    path:[{x:50,y:0},{x:50,y:200},{x:340,y:200},{x:340,y:400},{x:60,y:400},{x:60,y:560},{x:340,y:560},{x:340,y:700}],
    slots:[{x:200,y:140},{x:120,y:300},{x:250,y:300},{x:110,y:480},{x:230,y:480},{x:180,y:640},{x:290,y:630}] },

  { name:'얼음 미로', bg:'#e4eef6', waves:7, hpMult:1.9, speedMult:1.1,  rewardMult:1.4, reward:260, startMoney:180,
    path:[{x:370,y:0},{x:370,y:120},{x:40,y:120},{x:40,y:260},{x:360,y:260},{x:360,y:400},{x:40,y:400},{x:40,y:540},{x:360,y:540},{x:360,y:700}],
    slots:[{x:320,y:50},{x:130,y:190},{x:270,y:190},{x:130,y:330},{x:270,y:330},{x:130,y:470},{x:270,y:470},{x:200,y:625}] },

  { name:'용암 협곡', bg:'#efe3e8', waves:8, hpMult:2.0, speedMult:1.12, rewardMult:1.6, reward:420, startMoney:240,
    path:[{x:30,y:0},{x:30,y:620},{x:200,y:620},{x:200,y:160},{x:370,y:160},{x:370,y:700}],
    slots:[{x:115,y:150},{x:115,y:330},{x:115,y:500},{x:290,y:70},{x:285,y:300},{x:285,y:470},{x:285,y:610}] },
];

// 1~20스테이지의 적 체력 배수 (맵마다 막기 쉬운 정도가 달라서 자동 플레이로 하나씩 맞춘 값, 갈수록 점점 어려워짐)
const HP_TABLE = [0.69, 1.12, 1.42, 1.51, 1.31, 1.27, 1.36, 1.32, 1.05, 1.16, 1.22, 1.4, 1.46, 1.6, 1.76, 2.0, 2.41, 2.5, 3.04, 3.42];

// ----- 맵 자동 생성 도구 (5~20스테이지에 사용) -----
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function distToSeg(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}
function distToPath(px, py, pth) {
  let d = 1e9;
  for (let i = 1; i < pth.length; i++) d = Math.min(d, distToSeg(px, py, pth[i - 1], pth[i]));
  return d;
}
// 일직선으로 이어진 점은 하나로 합침
function mergeCollinear(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1], b = pts[i], c = pts[i + 1];
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) !== 0) out.push(b);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// 길 주변에서 사거리 커버가 좋은 자리를 자동으로 고름 (맵 크기 W×H에 맞춤)
function autoSlots(pth, count, W, H) {
  W = W || 400; H = H || 700;
  const samples = [];
  for (let i = 1; i < pth.length; i++) {
    const a = pth[i - 1], b = pth[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t < len; t += 14) samples.push({ x: a.x + (b.x - a.x) * t / len, y: a.y + (b.y - a.y) * t / len });
  }
  const end = pth[pth.length - 1];
  const cands = [];
  for (let x = 28; x <= W - 28; x += 16) {
    for (let y = 135; y <= H - 50; y += 16) {
      if (Math.hypot(x - end.x, y - Math.min(end.y, H - 40)) < 50) continue;
      const d = distToPath(x, y, pth);
      if (d < 33 || d > 75) continue;
      const cov = [];
      for (let k = 0; k < samples.length; k++) {
        if (Math.hypot(samples[k].x - x, samples[k].y - y) <= 125) cov.push(k);
      }
      cands.push({ x: x, y: y, cov: cov });
    }
  }
  const covered = new Array(samples.length).fill(false);
  const chosen = [];
  while (chosen.length < count) {
    let best = null, bestGain = -1;
    for (const c of cands) {
      if (chosen.some(s => Math.hypot(s.x - c.x, s.y - c.y) < 44)) continue;
      let gain = 0;
      for (const k of c.cov) if (!covered[k]) gain++;
      if (gain > bestGain) { bestGain = gain; best = c; }
    }
    if (!best) break;
    chosen.push(best);
    for (const k of best.cov) covered[k] = true;
  }
  return chosen.map(c => ({ x: c.x, y: c.y }));
}

// 가로로 구불구불한 길 (n줄)
function pathSnakeH(n, W, H) {
  const ys = [];
  for (let k = 0; k < n; k++) ys.push(Math.round(150 + k * ((H - 250) / (n - 1))));
  const pts = [{ x: 40, y: 0 }];
  let x = 40;
  for (let k = 0; k < n; k++) {
    pts.push({ x: x, y: ys[k] });
    x = (x === 40) ? W - 40 : 40;
    pts.push({ x: x, y: ys[k] });
  }
  pts.push({ x: x, y: H });
  return mergeCollinear(pts);
}
// 세로로 구불구불한 길 (n줄, n은 홀수)
function pathSnakeV(n, W, H) {
  const xs = [];
  for (let k = 0; k < n; k++) xs.push(Math.round(50 + k * ((W - 100) / (n - 1))));
  const pts = [{ x: xs[0], y: 0 }];
  for (let k = 0; k < n; k++) {
    const ey = (k % 2 === 0) ? (k === n - 1 ? H : H - 60) : 70;
    pts.push({ x: xs[k], y: ey });
    if (k < n - 1) pts.push({ x: xs[k + 1], y: ey });
  }
  return mergeCollinear(pts);
}
// 대각선 지그재그 길 (k번 꺾임)
function pathZig(k, W, H) {
  const pts = [{ x: 60, y: 0 }];
  const dy = (H - 100) / k;
  for (let j = 1; j <= k; j++) pts.push({ x: (j % 2 === 1) ? W - 60 : 60, y: Math.round(40 + j * dy) });
  const last = pts[pts.length - 1];
  pts.push({ x: last.x, y: H });
  return pts;
}
// 격자 위를 랜덤하게 걷는 미로 길 (같은 시드면 항상 같은 맵). C칸×Rn칸 격자, 칸 크기 80
function mapMaze(seed, minNodes, minTurns, slotCount, C, Rn) {
  const R = mulberry32(seed);
  const W = C * 80, H = Rn * 80 + 60;
  for (let attempt = 0; attempt < 20000; attempt++) {
    const sc = Math.floor(R() * C);
    const seq = [[sc, 0]];
    const seen = {}; seen[sc + ',0'] = 1;
    let c = sc, r = 0, ok = false;
    while (seq.length <= minNodes + 12) {
      if (r === Rn - 1 && seq.length >= minNodes) { ok = true; break; }
      const opts = [];
      for (const d of [[1,0,1.2],[-1,0,1.2],[0,1,1.0],[0,-1,0.6]]) {
        const nc = c + d[0], nr = r + d[1];
        if (nc < 0 || nc >= C || nr < 0 || nr >= Rn || seen[nc + ',' + nr]) continue;
        opts.push([nc, nr, d[2]]);
      }
      if (!opts.length) break;
      let tot = 0; for (const o of opts) tot += o[2];
      let x = R() * tot, pick = opts[0];
      for (const o of opts) { x -= o[2]; if (x <= 0) { pick = o; break; } }
      c = pick[0]; r = pick[1]; seen[c + ',' + r] = 1; seq.push([c, r]);
    }
    if (!ok) continue;
    const pts = [{ x: 40 + 80 * seq[0][0], y: 0 }];
    for (const q of seq) pts.push({ x: 40 + 80 * q[0], y: 60 + 80 * q[1] });
    pts.push({ x: pts[pts.length - 1].x, y: H });
    const pth = mergeCollinear(pts);
    if (pth.length - 2 < minTurns) continue;
    const sl = autoSlots(pth, slotCount, W, H);
    if (sl.length < slotCount) continue;
    return { path: pth, slots: sl, W: W, H: H };
  }
  return null;
}

// ----- 5~20스테이지 정의 (갈수록 맵이 커지고 길이 복잡해짐) -----
const STAGE_NAMES = ['사막 대각선','숲속 오솔길','바람 계곡','눈보라 능선','화산 지대','해적 만','갈림길 요새','안개 습지',
                     '폐허 도시','수정 동굴','천둥 평원','지하 미궁','불꽃 사원','별빛 절벽','어둠의 성채','마왕의 길'];
// 맵 종류: 지그재그 / 가로뱀 / 세로뱀 / 미로
const MAP_FAMILIES = [
  ['zig',5], ['snakeH',4], ['maze'], ['snakeV',3], ['maze'], ['zig',7], ['maze'], ['snakeH',5],
  ['maze'], ['zig',6], ['maze'], ['snakeH',6], ['maze'], ['zig',9], ['maze'], ['snakeH',7]
];
(function buildMoreStages() {
  for (let i = 4; i < 20; i++) {
    const fam = MAP_FAMILIES[i - 4];
    const Rn = 8 + Math.floor((i - 4) * 0.6);            // 세로 칸 수: 8 → 17
    const C = Math.min(9, 5 + Math.floor((i - 4) / 3));  // 가로 칸 수: 5 → 9
    const W = C * 80, H = Rn * 80 + 60;
    const slotCount = Math.min(16, 6 + Math.floor((i - 3) * 0.65));
    const target = 2000 + 160 * (i - 4);                 // 목표 길 길이: 갈수록 길어짐
    const lenOf = pt => { let L = 0; for (let k = 1; k < pt.length; k++) L += Math.hypot(pt[k].x - pt[k - 1].x, pt[k].y - pt[k - 1].y); return L; };
    const pickBest = (maker, from, to, step) => {         // 목표 길이에 가장 가까운 줄 수 고르기
      let best = null, bd = 1e9;
      for (let n = from; n <= to; n += step) {
        const pt = maker(n); const d = Math.abs(lenOf(pt) - target);
        if (d < bd) { bd = d; best = pt; }
      }
      return best;
    };
    let map = null;
    if (fam[0] === 'maze') {
      map = mapMaze(1000 + i * 13, Math.max(Rn + 2, Math.round(target / 80) - 6), 5 + (i - 4), slotCount, C, Rn);
    } else {
      let pth;
      if (fam[0] === 'zig') pth = pickBest(n => pathZig(n, W, H), 3, 16, 1);
      else if (fam[0] === 'snakeH') pth = pickBest(n => pathSnakeH(n, W, H), 3, Math.floor((H - 250) / 95) + 1, 1);
      else pth = pickBest(n => pathSnakeV(n, W, H), 3, Math.floor((W - 100) / 95) + 1, 2);
      map = { path: pth, slots: autoSlots(pth, slotCount, W, H), W: W, H: H };
    }
    if (!map) { const pth = pathSnakeH(5, W, H); map = { path: pth, slots: autoSlots(pth, slotCount, W, H), W: W, H: H }; }

    const t = i - 3;
    STAGES.push({
      name: STAGE_NAMES[i - 4],
      bg: 'hsl(' + ((i * 47) % 360) + ',35%,90%)',
      W: map.W, H: map.H,
      waves: Math.min(10, 8 + Math.floor((i - 4) / 3)),
      hpMult: HP_TABLE[i],
      speedMult: Math.min(1.3, 1.12 + 0.015 * t),
      rewardMult: 1.6 + 0.25 * t,
      reward: Math.round(420 + 90 * t + 4 * t * t),
      startMoney: Math.min(400, 240 + 15 * t),
      path: map.path, slots: map.slots
    });
  }
})();
for (let i = 0; i < 4; i++) { STAGES[i].hpMult = HP_TABLE[i]; STAGES[i].W = 400; STAGES[i].H = 700; }

