// =====================================================
// 10. 버튼 목록 (그리기와 터치 판정에 같이 씀)
// =====================================================
// 선택한 자리 근처(위쪽, 공간이 없으면 아래쪽)에 뜨는 메뉴 위치
function popupRect(idx, w, h, off) {
  const sp = proj(slots[idx].x, slots[idx].y, 4);
  let x = Math.max(6, Math.min(394 - w, sp[0] - w / 2));
  let y = sp[1] - off - h;
  let below = false;
  if (y < 92) { y = sp[1] + 30; below = true; }
  y = Math.min(y, PANEL_Y - 4 - h);
  return { x: x, y: y, w: w, h: h, ax: sp[0], ay: sp[1], below: below };
}

function getButtons() {
  const btns = [];

  // ----- 로비: 지금 도전할 스테이지 하나만 보여줌 -----
  if (state === 'lobby') {
    const frontier = Math.min(save.cleared, STAGES.length - 1);
    btns.push({ x: 14, y: 100, w: 64, h: 62, arrow: true, dir: -1,
                enabled: lobbySel > 0,
                action: () => { lobbySel--; } });
    btns.push({ x: 322, y: 100, w: 64, h: 62, arrow: true, dir: 1,
                enabled: lobbySel < frontier,
                action: () => { lobbySel++; } });
    btns.push({ x: 80, y: 540, w: 240, h: 58, label: '출격!', sub: '', font: 24,
                enabled: true, fill: '#d63a2a', pulse: true,
                action: () => startStage(lobbySel) });
    btns.push({ x: 342, y: 12, w: 48, h: 26, label: SFX.muted ? '무음' : '소리', sub: '', font: 12, enabled: true, fill: SFX.muted ? '#5a5a66' : '#2a7a5a',
                action: () => { SFX.setMuted(!SFX.muted); } });
    const canBuy = META.some(m => metaLv(m.id) < m.max && save.gold >= metaCost(m));
    btns.push({ x: 20, y: 722, w: 360, h: 58, label: '영구 강화', font: 18,
                sub: '골드 ' + save.gold + (canBuy ? '  (구매 가능!)' : ''),
                enabled: true, fill: canBuy ? '#d98a0c' : '#3d4f7a', pulse: canBuy,
                action: () => { state = 'upgrade'; } });
    return btns;
  }

  // ----- 강화 화면 -----
  if (state === 'upgrade') {
    META.forEach((m, i) => {
      const lv = metaLv(m.id);
      const maxed = lv >= m.max;
      const cost = metaCost(m);
      btns.push({
        x: 270, y: 109 + i * 62 - upgScroll, w: 120, h: 38, scrollItem: true,
        label: maxed ? 'MAX' : cost + '골드', sub: '', font: 15,
        enabled: !maxed && save.gold >= cost,
        action: () => {
          if (metaLv(m.id) >= m.max || save.gold < metaCost(m)) return;
          save.gold -= metaCost(m);
          save.up[m.id] = metaLv(m.id) + 1;
          saveGame();
        }
      });
    });
    btns.push({ x: 20, y: 722, w: 360, h: 58, label: '로비로', sub: '', font: 18,
                enabled: true, fill: '#3d4f7a',
                action: () => { state = 'lobby'; } });
    return btns;
  }

  // ----- 게임 결과 -----
  if (result) {
    btns.push({ x: 100, y: 440, w: 200, h: 50, label: '로비로', sub: '', enabled: true,
                action: () => { state = 'lobby'; lobbySel = Math.min(save.cleared, STAGES.length - 1); } });
    return btns;
  }

  // ----- 보너스 카드 선택 -----
  if (perkChoices) {
    perkChoices.forEach((p, i) => {
      btns.push({ perk: true, p: p, x: 30, y: 250 + i * 104, w: 340, h: 92, enabled: true,
                  label: p.name, sub: '', action: () => { pickPerk(p); } });
    });
    return btns;
  }

  // ----- 게임 중 -----
  btns.push({ x: 335, y: 713, w: 60, h: 22, label: '나가기', sub: '', font: 12, enabled: true, fill: '#7a2e2e',
              action: () => finishStage(false) });
  btns.push({ x: 268, y: 713, w: 58, h: 22, label: '배속 x' + gameSpeed, sub: '', font: 12, enabled: true, fill: '#2a5d8f',
              action: () => { gameSpeed = gameSpeed % 3 + 1; } });

  btns.push({ x: 335, y: 740, w: 60, h: 22, label: SFX.muted ? '무음' : '소리', sub: '', font: 12, enabled: true, fill: SFX.muted ? '#5a5a66' : '#2a7a5a',
                action: () => { SFX.setMuted(!SFX.muted); } });
  if (selected < 0) return btns;
  const idx = selected;
  const slot = slots[idx];

  if (!slot.tower) {
    const keys = Object.keys(TOWER_TYPES);
    const R = popupRect(idx, 3 * 80 + 2 * 4 + 16, 2 * 62 + 4 + 16, 30);
    keys.forEach((key, i) => {
      const t = TOWER_TYPES[key];
      btns.push({
        x: R.x + 8 + (i % 3) * 84, y: R.y + 8 + Math.floor(i / 3) * 66, w: 80, h: 62,
        card: true, key: key, icon: t.color, cost: buildCost(key), label: t.name, sub: '', font: 15, fill: t.color,
        enabled: money >= buildCost(key),
        action: () => { buildTower(idx, key); }
      });
    });
  } else {
    const tw = slot.tower;
    const maxed = tw.level >= MAX_LEVEL;
    const up = upgradeCost(tw);
    const R = popupRect(idx, 2 * 112 + 4 + 16, 56 + 16, 56);
    btns.push({
      x: R.x + 8, y: R.y + 8, w: 112, h: 56,
      label: maxed ? '최대 레벨' : '업그레이드', sub: maxed ? '' : up + '원', font: 15,
      enabled: !maxed && money >= up, fill: '#2f8f4a',
      action: () => upgradeTower(tw)
    });
    btns.push({
      x: R.x + 8 + 116, y: R.y + 8, w: 112, h: 56,
      label: '판매', sub: '+' + sellValue(tw) + '원', font: 15, enabled: true, fill: '#a8442f',
      action: () => { sellTower(idx); }
    });
  }
  return btns;
}

// =====================================================
// 11. 터치/클릭
// =====================================================
canvas.addEventListener('pointerdown', (ev) => {
  const r = canvas.getBoundingClientRect();
  const x = (ev.clientX - r.left) * canvas.width / r.width;
  const y = (ev.clientY - r.top) * canvas.height / r.height;

  if (state === 'upgrade' && y >= 92 && y <= 714) {
    drag = { upg: true, sx: x, sy: y, s0: upgScroll, moved: false };
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    return;
  }
  for (const b of getButtons()) {
    if (b.scrollItem && (y < 92 || y > 714)) continue;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.enabled) { SFX.play('click'); b.action(); } else SFX.play('deny');
      return;
    }
  }
  if (state !== 'play' || result || perkChoices || y >= PANEL_Y) return;
  if (miniRect && x >= miniRect.x - 6 && x <= miniRect.x + miniRect.w + 6 && y >= miniRect.y - 6 && y <= miniRect.y + miniRect.h + 6) {
    drag = { mini: true };
    miniJump(x, y);
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    return;
  }
  const p0 = proj(camX, camY, 0), px = proj(camX + 1, camY, 0), py = proj(camX, camY + 1, 0);
  drag = { sx: x, sy: y, cx: camX, cy: camY, kx: px[0] - p0[0] || 1, ky: py[1] - p0[1] || 1, moved: false };
  try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
});
let drag = null;
let upgScroll = 0;
function upgMax() { return Math.max(0, META.length * 62 - 620); }
let miniRect = null;     // 미니맵 위치 {x,y,w,h,s}
function miniJump(x, y) {
  if (!miniRect) return;
  camX = (x - miniRect.x) / miniRect.s;
  camY = (y - miniRect.y) / miniRect.s;
  clampCam();
}
function pointerPos(ev) {
  const r = canvas.getBoundingClientRect();
  return [(ev.clientX - r.left) * canvas.width / r.width, (ev.clientY - r.top) * canvas.height / r.height];
}
canvas.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const pp = pointerPos(ev);
  if (drag.mini) { miniJump(pp[0], pp[1]); return; }
  if (drag.upg) {
    if (Math.abs(pp[1] - drag.sy) > 8) drag.moved = true;
    if (drag.moved) upgScroll = Math.max(0, Math.min(upgMax(), drag.s0 - (pp[1] - drag.sy)));
    return;
  }
  const dx = pp[0] - drag.sx, dy = pp[1] - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) > 10) drag.moved = true;
  if (drag.moved && camUT > 0.5) {
    camX = drag.cx - dx / drag.kx;
    camY = drag.cy - dy / drag.ky;
    clampCam();
  }
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('pointerup', (ev) => {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.upg) {
    if (!d.moved) for (const b of getButtons()) {
      if (b.scrollItem && d.sx >= b.x && d.sx <= b.x + b.w && d.sy >= b.y && d.sy <= b.y + b.h) {
        if (b.enabled) { SFX.play('upgrade'); b.action(); } else SFX.play('deny');
        break;
      }
    }
    return;
  }
  if (d.mini || d.moved) return;
  let bi = -1, bd = 46;
  for (let i = 0; i < slots.length; i++) {
    const pp = proj(slots[i].x, slots[i].y, 6);
    const dd = Math.hypot(d.sx - pp[0], d.sy - pp[1]);
    if (dd < bd) { bd = dd; bi = i; }
  }
  selected = bi;
});


