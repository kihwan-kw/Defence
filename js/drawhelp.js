// =====================================================
// 12. 그리기 도우미
// =====================================================
// ----- 색/모양 도우미 -----
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mixRgb(c, t, a) { return [Math.round(c[0] + (t[0] - c[0]) * a), Math.round(c[1] + (t[1] - c[1]) * a), Math.round(c[2] + (t[2] - c[2]) * a)]; }
function rgbStr(c, a) { return a === undefined ? 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')' : 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
function hsl2rgb(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))];
}
function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
function btnText(text, x, y, font, color) {
  ctx.font = font;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(text, x, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// 화살표 버튼: 박스 없이 반짝이는 화살표만 그림
function drawArrow(b) {
  const t = Date.now() / 1000;
  const d = b.dir;
  const cy = b.y + b.h / 2;
  const x = b.x + b.w / 2 + (b.enabled ? Math.sin(t * 3.5) * 3 * d : 0);
  const pts = [[x - d * 9, cy - 20], [x + d * 9, cy], [x - d * 9, cy + 20]];
  const stroke = (w, c) => {
    ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
  };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (b.enabled) {
    stroke(22, 'rgba(255,200,50,0.16)');   // 빛번짐
    stroke(13, 'rgba(0,0,0,0.4)');         // 테두리
    stroke(8, '#ffc933');                  // 본체
    stroke(3, '#fff4bf');                  // 하이라이트
  } else {
    stroke(8, 'rgba(255,255,255,0.12)');
  }
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}

function drawCard(b) {
  const on = b.enabled;
  glassPanel(b.x, b.y, b.w, b.h, 10, on ? hexAlpha(b.icon, 0.85) : 'rgba(120,125,140,0.4)');
  ctx.globalAlpha = on ? 1 : 0.45;
  drawTowerIcon(b.x + b.w / 2, b.y + 19, 11, b.icon, b.key);
  ctx.textAlign = 'center';
  btnText(b.label, b.x + b.w / 2, b.y + 41, 'bold 13px sans-serif', '#ffffff');
  drawCoin(b.x + b.w / 2 - 17, b.y + 52, 5);
  btnText(String(b.cost), b.x + b.w / 2 + 3, b.y + 56, 'bold 13px sans-serif', on ? '#ffe28a' : '#ff9a8a');
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}
function hexAlpha(hex, a) { const c = hexToRgb(hex); return rgbStr(c, a); }

function drawPerk(b) {
  const p = b.p, t = Date.now() / 1000;
  glassPanel(b.x, b.y, b.w, b.h, 14, hexAlpha(p.color, 0.5 + 0.3 * Math.sin(t * 3)));
  const g = ctx.createRadialGradient(b.x + 46, b.y + 38, 4, b.x + 46, b.y + 46, 30);
  g.addColorStop(0, rgbStr(mixRgb(hexToRgb(p.color), [255, 255, 255], 0.5)));
  g.addColorStop(1, rgbStr(mixRgb(hexToRgb(p.color), [0, 0, 0], 0.4)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x + 46, b.y + 46, 28, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  btnText(p.icon, b.x + 46, b.y + 57, 'bold 30px sans-serif', '#ffffff');
  ctx.textAlign = 'left';
  btnText(p.name + (pk(p.id) ? '  (보유 ' + pk(p.id) + ')' : ''), b.x + 88, b.y + 40, 'bold 20px sans-serif', '#ffffff');
  btnText(p.desc, b.x + 88, b.y + 68, '15px sans-serif', '#ffe28a');
}
function drawButton(b) {
  if (b.arrow) { drawArrow(b); return; }
  if (b.perk) { drawPerk(b); return; }
  if (b.card) { drawCard(b); return; }
  const t = Date.now() / 1000;
  const base = hexToRgb(b.enabled ? (b.fill || '#3a8a4a') : '#4d525c');
  const r = Math.min(12, b.h * 0.28);

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rrect(b.x, b.y + 3, b.w, b.h, r); ctx.fill();

  if (b.pulse && b.enabled) {   // 숨 쉬는 듯한 빛
    ctx.fillStyle = rgbStr(base, 0.22 + 0.18 * Math.sin(t * 3.2));
    rrect(b.x - 5, b.y - 5, b.w + 10, b.h + 10, r + 5); ctx.fill();
  }

  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, rgbStr(mixRgb(base, [255, 255, 255], 0.3)));
  g.addColorStop(0.55, rgbStr(base));
  g.addColorStop(1, rgbStr(mixRgb(base, [0, 0, 0], 0.32)));
  ctx.fillStyle = g;
  rrect(b.x, b.y, b.w, b.h, r); ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.14)';   // 윗면 유리 느낌
  rrect(b.x + 2, b.y + 2, b.w - 4, b.h * 0.4, Math.max(2, r - 2)); ctx.fill();

  ctx.strokeStyle = b.sel ? '#ffd400' : rgbStr(mixRgb(base, [255, 255, 255], 0.5), 0.75);
  ctx.lineWidth = b.sel ? 3 : 1.5;
  rrect(b.x, b.y, b.w, b.h, r); ctx.stroke();

  const col = b.enabled ? '#ffffff' : '#9aa0aa';
  ctx.textAlign = 'center';
  if (b.sub) {
    btnText(b.label, b.x + b.w / 2, b.y + b.h * 0.45, (b.font || 16) + 'px sans-serif', col);
    btnText(b.sub, b.x + b.w / 2, b.y + b.h * 0.8, '13px sans-serif', b.enabled ? '#ffeeb0' : '#7f8590');
  } else {
    btnText(b.label, b.x + b.w / 2, b.y + b.h / 2 + (b.font ? b.font * 0.35 : 6), (b.font || 16) + 'px sans-serif', col);
  }
  ctx.textAlign = 'left';
}

function drawLabel(text, x, y, size) {
  ctx.font = size + 'px sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#111';
  ctx.fillText(text, x, y);
}

function banner(text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(30, 150, 340, 26);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 200, 168);
  ctx.textAlign = 'left';
}



// ===== 꾸미기 도우미 (패널, 아이콘) =====
function glassPanel(x, y, w, h, r, accent) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rrect(x, y + 3, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(46,58,88,0.94)');
  g.addColorStop(1, 'rgba(18,24,42,0.96)');
  ctx.fillStyle = g;
  rrect(x, y, w, h, r); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  rrect(x + 2, y + 2, w - 4, h * 0.38, Math.max(2, r - 2)); ctx.fill();
  ctx.strokeStyle = accent || 'rgba(170,195,240,0.45)'; ctx.lineWidth = 1.4;
  rrect(x, y, w, h, r); ctx.stroke();
}
function drawHeart(cx, cy, s, col) {
  ctx.fillStyle = col || '#ff4a5a';
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.7, cy - s * 1.1, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.1, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.ellipse(cx - s * 0.5, cy - s * 0.35, s * 0.22, s * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
}
function drawCoin(cx, cy, r) {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#fff3a8'); g.addColorStop(0.6, '#ffc933'); g.addColorStop(1, '#c98a0a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a05'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,90,5,0.7)'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.stroke();
}
function drawBar(x, y, w, h, frac, c1, c2) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rrect(x, y, w, h, h / 2); ctx.fill();
  frac = Math.max(0, Math.min(1, frac));
  if (frac > 0) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; rrect(x + 1, y + 1, Math.max(h - 2, (w - 2) * frac), h - 2, (h - 2) / 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; rrect(x + 2, y + 2, Math.max(h - 4, (w - 4) * frac), (h - 4) * 0.4, 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; rrect(x, y, w, h, h / 2); ctx.stroke();
}
// 타워 아이콘 (둥근 받침 + 포신)
function drawTowerIcon(cx, cy, r, color, key) {
  const base = hexToRgb(color);
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, rgbStr(mixRgb(base, [255, 255, 255], 0.55)));
  g.addColorStop(1, rgbStr(mixRgb(base, [0, 0, 0], 0.35)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 1;
  ctx.save(); ctx.translate(cx, cy);
  const k = r / 11;
  ctx.scale(k, k);
  ctx.beginPath();
  if (key === 'machinegun') { ctx.rect(-1, -7, 2.4, 9); ctx.rect(-5, -3, 2.2, 7); ctx.rect(2.8, -3, 2.2, 7); }
  else if (key === 'cannon') { ctx.arc(0, 2, 4.5, 0, Math.PI * 2); ctx.rect(-2, -8, 4, 7); }
  else if (key === 'sniper') { ctx.rect(-1, -8, 2, 12); ctx.rect(-6, -0.8, 12, 1.6); }
  else if (key === 'frost') { for (let a = 0; a < 3; a++) { const an = a * Math.PI / 3; ctx.rect(-0.9, -7, 1.8, 14); ctx.moveTo(0, 0); } ctx.rect(-7, -0.9, 14, 1.8); }
  else if (key === 'tesla') { ctx.moveTo(1.5, -8); ctx.lineTo(-4, 1); ctx.lineTo(0, 1); ctx.lineTo(-1.5, 8); ctx.lineTo(4, -1.5); ctx.lineTo(0, -1.5); ctx.closePath(); }
  else if (key === 'flame') { ctx.moveTo(0, -8); ctx.bezierCurveTo(7, -1, 5, 7, 0, 7); ctx.bezierCurveTo(-5, 7, -7, -1, 0, -8); }
  ctx.fill();
  ctx.restore();
}
