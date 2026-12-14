// =====================================================
// 16. 그리기: 로비
// =====================================================
// =====================================================
// 16-1. 로비 배경과 3D 장면 (간단한 3D 엔진: 도형 → 회전 → 원근 투영 → 조명)
// =====================================================
function stageHue(i) { return i < 4 ? [110, 40, 200, 340][i] : (i * 47) % 360; }

function drawSkyBg(hue) {
  const t = Date.now() / 1000;
  const g = ctx.createLinearGradient(0, 0, 0, 800);
  g.addColorStop(0, '#0a0d1f');
  g.addColorStop(0.55, rgbStr(hsl2rgb(hue, 45, 20)));
  g.addColorStop(1, '#0d1222');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 400, 800);
  // 별
  for (let i = 0; i < 60; i++) {
    const x = (i * 97 + 31) % 400, y = (i * 53 + 17) % 560;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.35 * Math.sin(t * 1.6 + i)) + ')';
    ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
  }
  // 달
  ctx.fillStyle = 'rgba(255,244,200,0.10)';
  ctx.beginPath(); ctx.arc(342, 64, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,244,200,0.18)';
  ctx.beginPath(); ctx.arc(342, 64, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(342, 64, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ead9a0';
  ctx.beginPath(); ctx.arc(336, 60, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(349, 70, 3, 0, Math.PI * 2); ctx.fill();
}

const LIGHT = (function () { const v = [-0.45, 0.75, -0.5]; const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();

function rotYp(x, z, a) { const c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, -x * s + z * c]; }

// 원뿔대/원기둥 (옆면 + 윗면)
function addFrustum(F, cx, cy, cz, rt, rb, h, sides, cSide, cTop, rot, layer, emis) {
  const tops = [];
  for (let i = 0; i < sides; i++) {
    const a0 = rot + i * 2 * Math.PI / sides, a1 = rot + (i + 1) * 2 * Math.PI / sides, am = (a0 + a1) / 2;
    const t0 = [cx + rt * Math.cos(a0), cy + h, cz + rt * Math.sin(a0)];
    const t1 = [cx + rt * Math.cos(a1), cy + h, cz + rt * Math.sin(a1)];
    const b0 = [cx + rb * Math.cos(a0), cy, cz + rb * Math.sin(a0)];
    const b1 = [cx + rb * Math.cos(a1), cy, cz + rb * Math.sin(a1)];
    let n = [Math.cos(am), (rb - rt) / h, Math.sin(am)];
    const l = Math.hypot(n[0], n[1], n[2]); n = [n[0] / l, n[1] / l, n[2] / l];
    F.push({ p: [t0, t1, b1, b0], n: n, c: cSide, layer: layer, emis: emis });
    tops.push(t0);
  }
  if (cTop) F.push({ p: tops, n: [0, 1, 0], c: cTop, layer: layer, emis: emis });
}
// 상자 (yaw만큼 돌려서 (tx,ty,tz)에 놓음)
function addBox(F, ox, oy, oz, w, h, d, color, yaw, tx, ty, tz, layer, emis) {
  const x0 = ox - w / 2, x1 = ox + w / 2, y0 = oy - h / 2, y1 = oy + h / 2, z0 = oz - d / 2, z1 = oz + d / 2;
  const faces = [
    { q: [[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[x1,y0,z0]], n: [1,0,0] },
    { q: [[x0,y1,z1],[x0,y1,z0],[x0,y0,z0],[x0,y0,z1]], n: [-1,0,0] },
    { q: [[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]], n: [0,1,0] },
    { q: [[x0,y0,z1],[x1,y0,z1],[x1,y0,z0],[x0,y0,z0]], n: [0,-1,0] },
    { q: [[x1,y1,z1],[x0,y1,z1],[x0,y0,z1],[x1,y0,z1]], n: [0,0,1] },
    { q: [[x0,y1,z0],[x1,y1,z0],[x1,y0,z0],[x0,y0,z0]], n: [0,0,-1] },
  ];
  for (const f of faces) {
    const P = f.q.map(p => { const r = rotYp(p[0], p[2], yaw); return [r[0] + tx, p[1] + ty, r[1] + tz]; });
    const rn = rotYp(f.n[0], f.n[2], yaw);
    F.push({ p: P, n: [rn[0], f.n[1], rn[1]], c: color, layer: layer, emis: emis });
  }
}

// 월드 좌표 → 카메라 좌표 (장면을 spin만큼 돌리고, tilt만큼 위에서 내려다봄)
function camPt(p, cam) {
  const cs = Math.cos(cam.spin), sn = Math.sin(cam.spin), ct = Math.cos(cam.tilt), st = Math.sin(cam.tilt);
  const x = p[0] * cs + p[2] * sn, z = -p[0] * sn + p[2] * cs, y = p[1] + cam.bob;
  return [x, y * ct + z * st, -y * st + z * ct + cam.D];
}
function camNrm(n, cam) {
  const cs = Math.cos(cam.spin), sn = Math.sin(cam.spin), ct = Math.cos(cam.tilt), st = Math.sin(cam.tilt);
  const x = n[0] * cs + n[2] * sn, z = -n[0] * sn + n[2] * cs, y = n[1];
  return [x, y * ct + z * st, -y * st + z * ct];
}
function scrPt(q, cam) { return [cam.cx + q[0] * cam.f / q[2], cam.cy - q[1] * cam.f / q[2]]; }

let r3dStamp = 0;
function render3D(F, cam, g) {
  g = g || ctx;
  const stamp = ++r3dStamp;
  const amb = cam.amb === undefined ? 0.42 : cam.amb;
  const dif = cam.dif === undefined ? 0.62 : cam.dif;
  const out = [];
  for (const f of F) {
    const P = f.p, q = [], sps = [];
    let mx = 0, my = 0, mz = 0, bad = false;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < P.length; i++) {
      const v = camPt(P[i], cam);
      if (v[2] < 60) { bad = true; break; }                // 카메라 뒤/코앞
      const sx = cam.cx + v[0] * cam.f / v[2], sy = cam.cy - v[1] * cam.f / v[2];
      if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
      q.push(v); sps.push(sx, sy); mx += v[0]; my += v[1]; mz += v[2];
    }
    if (bad || x1 < -80 || x0 > 480 || y1 < -80 || y0 > 880) continue;   // 화면 밖
    mx /= P.length; my /= P.length; mz /= P.length;
    const n = camNrm(f.n, cam);
    if (n[0] * mx + n[1] * my + n[2] * mz >= 0) continue;   // 뒷면은 안 그림
    let gz = mz;
    if (f.grp) {                                           // 한 물체(묶음)는 같이 정렬
      if (f.grp.st !== stamp) { f.grp.st = stamp; f.grp.z = camPt(f.grp.p, cam)[2]; }
      gz = f.grp.z;
    }
    out.push({ sp: sps, z: mz, gz: gz, layer: f.layer || 0, c: f.c, n: n, emis: f.emis, a: f.a });
  }
  out.sort((a, b) => (a.layer - b.layer) || (b.gz - a.gz) || (b.z - a.z));    // 멀리 있는 것부터
  g.lineJoin = 'round'; g.lineWidth = 0.8;
  for (const o of out) {
    const k = o.emis ? 1.0 : amb + dif * Math.max(0, o.n[0] * LIGHT[0] + o.n[1] * LIGHT[1] + o.n[2] * LIGHT[2]);
    let r = o.c[0] * k, gg = o.c[1] * k, b = o.c[2] * k;
    if (cam.fogCol) {                                       // 멀수록 안개색으로
      const fk = Math.max(0, Math.min(1, (o.z - cam.fog0) / (cam.fog1 - cam.fog0))) * cam.fogMax;
      r += (cam.fogCol[0] - r) * fk; gg += (cam.fogCol[1] - gg) * fk; b += (cam.fogCol[2] - b) * fk;
    }
    const col = 'rgb(' + Math.min(255, r | 0) + ',' + Math.min(255, gg | 0) + ',' + Math.min(255, b | 0) + ')';
    g.fillStyle = col; g.strokeStyle = col;
    if (o.a !== undefined) g.globalAlpha = o.a;
    g.beginPath();
    const sp = o.sp;
    g.moveTo(sp[0], sp[1]);
    for (let i = 2; i < sp.length; i += 2) g.lineTo(sp[i], sp[i + 1]);
    g.closePath(); g.fill();
    if (o.a === undefined) g.stroke(); else g.globalAlpha = 1;
  }
  g.lineJoin = 'miter';
}

let lobbyAim = 0;   // 로비 타워 포탑 방향

// 떠 있는 섬 위의 타워가 몬스터를 쏘는 장면
function drawLobbyScene(hue) {
  const t = Date.now() / 1000;
  const cam = { cx: 200, cy: 322, f: 560, D: 560, spin: t * 0.22, tilt: 0.52, bob: Math.sin(t * 1.3) * 5 };

  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(200, 452, 92 - Math.sin(t * 1.3) * 4, 13, 0, 0, Math.PI * 2); ctx.fill();

  const F = [];
  const grass = hsl2rgb(hue, 42, 50);
  // 섬: 바위 아래쪽 + 풀밭
  addFrustum(F, 0, -96, 0, 112, 26, 74, 10, [92, 84, 104], [92, 84, 104], 0.2, 0);
  addFrustum(F, 0, -24, 0, 126, 112, 24, 10, [118, 84, 56], grass, 0, 1);
  // 길 (고리 모양)
  for (let i = 0; i < 24; i++) {
    const a0 = i * Math.PI / 12, a1 = (i + 1) * Math.PI / 12;
    F.push({ p: [[66 * Math.cos(a0), 0.7, 66 * Math.sin(a0)], [98 * Math.cos(a0), 0.7, 98 * Math.sin(a0)],
                 [98 * Math.cos(a1), 0.7, 98 * Math.sin(a1)], [66 * Math.cos(a1), 0.7, 66 * Math.sin(a1)]],
             n: [0, 1, 0], c: [214, 196, 150], layer: 2 });
  }
  // 소나무와 크리스탈
  for (let k = 0; k < 6; k++) {
    const ang = 0.5 + k * Math.PI / 3, x = 111 * Math.cos(ang), z = 111 * Math.sin(ang);
    if (k % 2 === 0) {
      const pine = hsl2rgb((hue + 20) % 360, 45, 32);
      addFrustum(F, x, 0, z, 1, 15, 26, 7, pine, pine, 0, 3);
      addFrustum(F, x, 18, z, 1, 11, 24, 7, pine, pine, 0.3, 3);
    } else {
      addFrustum(F, x, 0, z, 0.5, 8, 36, 5, [110, 225, 255], [180, 248, 255], k, 3, true);
      addFrustum(F, x + 9, 0, z + 5, 0.5, 5, 22, 5, [90, 200, 240], [160, 240, 255], k + 1, 3, true);
    }
  }

  // 몬스터 3마리가 길을 따라 돎
  const types = [
    { col: [92, 184, 92], r: 11, h: 20 },    // 좀비
    { col: [232, 163, 61], r: 9, h: 16 },    // 러너
    { col: [122, 74, 74], r: 15, h: 26, horn: true }  // 탱크
  ];
  const cyc = Math.floor(t / 1.3), phase = t - cyc * 1.3, tgt = cyc % 3;
  const firing = phase < 0.13;
  const epos = [];
  for (let k = 0; k < 3; k++) {
    const e = types[k];
    const th = -t * 0.7 + k * 2.094;
    const ex = 82 * Math.cos(th), ez = 82 * Math.sin(th);
    const bob = Math.abs(Math.sin(t * 5 + k)) * 3;
    epos.push([ex, 14, ez]);
    let col = e.col;
    if (firing && k === tgt) col = mixRgb(col, [255, 255, 255], 0.8);   // 맞으면 번쩍
    addFrustum(F, ex, bob + 0.7, ez, e.r * 0.9, e.r, e.h, 8, col, col, 0, 3);
    const ix = -Math.cos(th), iz = -Math.sin(th), tx = -Math.sin(th), tz = Math.cos(th);
    for (const sgn of [-1, 1]) {
      const px = ex + ix * e.r * 0.8 + tx * sgn * e.r * 0.4, pz = ez + iz * e.r * 0.8 + tz * sgn * e.r * 0.4;
      addBox(F, 0, 0, 0, 4.5, 5.5, 4.5, [255, 255, 255], 0, px, bob + e.h * 0.7, pz, 3);
      addBox(F, 0, 0, 0, 2.2, 2.6, 2.2, [20, 20, 30], 0, px + ix * 2, bob + e.h * 0.68, pz + iz * 2, 3);
    }
    if (e.horn) {
      for (const sgn of [-1, 1]) {
        addFrustum(F, ex + tx * sgn * e.r * 0.6, bob + e.h, ez + tz * sgn * e.r * 0.6, 0.3, 4, 12, 5, [225, 215, 175], [240, 235, 200], 0, 3);
      }
    }
  }

  // 타워
  const aimGoal = Math.atan2(-epos[tgt][2], epos[tgt][0]);
  let diff = aimGoal - lobbyAim;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  lobbyAim += diff * 0.12;
  const gem = 150 + 90 * Math.sin(t * 4);
  addFrustum(F, 0, 0, 0, 34, 41, 22, 8, [140, 140, 152], [160, 160, 172], 0.4, 3);       // 받침대
  addFrustum(F, 0, 22, 0, 22, 24, 40, 8, [62, 110, 200], [90, 140, 225], 0.4, 3);        // 몸통
  addFrustum(F, 0, 58, 0, 26, 26, 6, 8, [232, 182, 62], [250, 210, 100], 0.4, 3);        // 금색 띠
  addFrustum(F, 0, 64, 0, 19, 26, 18, 8, [48, 82, 160], [70, 110, 190], 0.4, 3);          // 포탑
  const rec = firing ? -4 * (1 - phase / 0.13) : 0;
  addBox(F, 34 + rec, 0, 6.5, 44, 6, 6, [50, 52, 64], lobbyAim, 0, 75, 0, 3);            // 쌍열 포신
  addBox(F, 34 + rec, 0, -6.5, 44, 6, 6, [50, 52, 64], lobbyAim, 0, 75, 0, 3);
  addFrustum(F, 0, 82, 0, 0.5, 8, 12, 5, [60 + gem * 0.3 | 0, gem | 0, 255], [160, 240, 255], t, 3, true);   // 빛나는 보석

  render3D(F, cam);

  // 발사 효과 (총알 줄기, 총구 불꽃, 맞은 자리 번쩍)
  if (firing) {
    const k = phase / 0.13;
    const rt = rotYp(58, 0, lobbyAim);
    const tip = scrPt(camPt([rt[0], 75, rt[1]], cam), cam);
    const tg = scrPt(camPt(epos[tgt], cam), cam);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,225,110,0.9)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(tip[0] + (tg[0] - tip[0]) * Math.min(1, k * 2.2), tip[1] + (tg[1] - tip[1]) * Math.min(1, k * 2.2)); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(tip[0] + (tg[0] - tip[0]) * Math.min(1, k * 2.2), tip[1] + (tg[1] - tip[1]) * Math.min(1, k * 2.2)); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = 'rgba(255,230,120,0.95)';
    ctx.beginPath(); ctx.arc(tip[0], tip[1], 12 * (1 - k) + 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(tg[0], tg[1], 10 * k + 2, 0, Math.PI * 2); ctx.fill();
  }

  // 반짝이는 입자
  for (let i = 0; i < 16; i++) {
    const x = 50 + (i * 53) % 300 + Math.sin(t + i) * 8;
    const y = 470 - ((t * 22 + i * 37) % 300);
    ctx.fillStyle = 'rgba(255,240,190,' + (0.15 + 0.35 * Math.abs(Math.sin(t * 1.5 + i))) + ')';
    ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
}

