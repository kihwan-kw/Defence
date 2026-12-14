function drawLobby() {
  const hue = stageHue(lobbySel);
  drawSkyBg(hue);

  ctx.textAlign = 'center';
  btnText('타워 디펜스', 200, 44, 'bold 30px sans-serif', '#ffffff');
  ctx.fillStyle = '#9fb0c8';
  ctx.font = '14px sans-serif';
  ctx.fillText(save.cleared >= STAGES.length ? '모든 스테이지 클리어!' : save.cleared + ' / ' + STAGES.length + ' 스테이지 클리어', 200, 74);

  const st = STAGES[lobbySel];
  const first = lobbySel >= save.cleared;
  btnText('스테이지 ' + (lobbySel + 1), 200, 134, 'bold 26px sans-serif', '#ffffff');
  ctx.fillStyle = '#b8c6dd';
  ctx.font = '15px sans-serif';
  ctx.fillText(st.name, 200, 156);

  drawLobbyScene(hue);

  glassPanel(40, 462, 320, 62, 14);
  btnText('웨이브 ' + st.waves + '개  /  건설 자리 ' + st.slots.length + '개', 200, 487, '15px sans-serif', '#ffffff');
  btnText(first ? '첫 클리어 보상 ' + st.reward + ' 골드' : '클리어함 (재도전 보상 ' + Math.round(st.reward * 0.4) + ' 골드)', 200, 510, '14px sans-serif', first ? '#ffd400' : '#9fb0c8');
  ctx.textAlign = 'left';

  for (const b of getButtons()) drawButton(b);
}

function drawUpgrade() {
  drawSkyBg(stageHue(Math.min(save.cleared, STAGES.length - 1)));
  ctx.textAlign = 'center';
  btnText('영구 강화', 200, 44, 'bold 28px sans-serif', '#ffffff');
  drawCoin(150, 71, 9);
  btnText(String(save.gold), 205, 78, 'bold 20px sans-serif', '#ffe28a');
  ctx.textAlign = 'left';

  upgScroll = Math.max(0, Math.min(upgMax(), upgScroll));
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 92, 400, 622); ctx.clip();
  const typeOf = id => id.split('_')[0];
  META.forEach((m, i) => {
    const y = 100 + i * 62 - upgScroll;
    if (y < 60 || y > 714) return;
    const lv = metaLv(m.id);
    const tt = TOWER_TYPES[typeOf(m.id)];
    glassPanel(10, y, 380, 54, 12, tt ? hexAlpha(tt.color, 0.6) : undefined);
    if (tt) drawTowerIcon(36, y + 27, 15, tt.color, typeOf(m.id));
    else if (m.id === 'base_hp') drawHeart(36, y + 27, 10);
    else drawCoin(36, y + 27, 12);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif';
    ctx.fillText(m.label + '  Lv ' + lv + '/' + m.max, 62, y + 21);
    ctx.fillStyle = '#9fb0c8'; ctx.font = '12px sans-serif';
    let now, next;
    if (m.unit === '%') { now = '+' + Math.round(m.per * 100 * lv) + '%'; next = '+' + Math.round(m.per * 100 * (lv + 1)) + '%'; }
    else { now = '+' + (m.per * lv) + m.unit; next = '+' + (m.per * (lv + 1)) + m.unit; }
    ctx.fillText(lv >= m.max ? '현재 ' + now + ' (최대)' : '현재 ' + now + '  →  ' + next, 62, y + 38);
    drawBar(62, y + 44, 190, 5, lv / m.max, '#ffd24a', '#d98a0c');
  });
  ctx.restore();
  // 스크롤 표시
  if (upgMax() > 0) {
    const th = 622 * 622 / (622 + upgMax());
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    rrect(394, 92 + (622 - th) * upgScroll / upgMax(), 3, th, 1.5); ctx.fill();
    if (upgScroll < upgMax() - 4) btnText('위아래로 밀어서 더 보기', 200, 706, '11px sans-serif', 'rgba(255,255,255,0.6)');
  }
  for (const b of getButtons()) { if (b.scrollItem && (b.y < 88 || b.y > 690)) continue; drawButton(b); }
}
