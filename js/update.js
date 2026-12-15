// =====================================================
// 9. 매 프레임 계산
// =====================================================
function update() {
  if (state !== 'play' || result || perkChoices) return;
  waveFrame++;
  if (baseFlash > 0) baseFlash--;

  // 적 내보내기
  if (spawnedCount < waveSize && waveQueue[spawnedCount] === 'boss' && !bossWarned) {
    bossWarned = true; bossWarn = 200; SFX.play('siren'); SFX.vibe([200,100,200,100,300]);                 // 보스 나오기 전에 경고 (약 3초)
  }
  if (bossWarn > 0) {
    bossWarn--;
  } else if (spawnedCount < waveSize && waveFrame > 0 && waveFrame % spawnGap() === 0) {
    spawnEnemy(waveQueue[spawnedCount]);
    spawnedCount++;
  }

  // 웨이브 끝 → (마지막이면 클리어) / 쉬는 시간 → 다음 웨이브
  if (spawnedCount >= waveSize && enemies.length === 0) {
    if (wave >= STAGES[stageIdx].waves) { finishStage(true); return; }
    if (breakTimer < 0) { breakTimer = 180; money += 30; if (wave % 2 === 1) { perkChoices = rollPerks(); SFX.play('wave'); } }
    breakTimer--;
    if (breakTimer === 0) {
      wave++;
      waveQueue = buildWave(wave);
      waveSize = waveQueue.length;
      spawnedCount = 0;
      waveFrame = 0;
      bossWarned = false; bossWarn = 0;
      breakTimer = -1;
      SFX.play('wave');
    }
  }

  // 적 이동
  for (const e of enemies) {
    let spd = e.speed;
    if (e.slowT > 0) { e.slowT--; spd *= 0.5; }       // 냉동 타워에 맞으면 절반 속도
    e.anim += spd * 0.18;
    if (e.hurt > 0) e.hurt--;
    const t = path[e.target];
    const dx = t.x - e.x, dy = t.y - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist < spd) {
      if (e.target < path.length - 1) e.target++;
      else e.arrived = true;
    } else {
      e.x += dx / dist * spd;
      e.y += dy / dist * spd;
    }
  }

  // 치유사: 주변 적의 체력을 가끔 회복
  for (const e of enemies) {
    if (!e.heals) continue;
    if (--e.healT > 0) continue;
    e.healT = 120;
    for (const o of enemies) {
      if (o !== e && o.hp < o.maxHp && Math.hypot(o.x - e.x, o.y - e.y) < 85) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.12);
    }
    addEffect({type:'heal', x:e.x, y:e.y, r:85, life:22});
  }

  // 타워: 조준 + 공격
  for (const slot of slots) {
    const tw = slot.tower;
    if (!tw) continue;
    tw.cool--;
    if (tw.flash > 0) tw.flash--;
    tw.recoil *= 0.8;

    const best = pickTarget(tw);
    if (best) tw.angle = Math.atan2(best.y - tw.y, best.x - tw.x);
    if (tw.cool > 0 || !best) continue;

    const mx = tw.x + Math.cos(tw.angle) * tw.muzzle;
    const my = tw.y + Math.sin(tw.angle) * tw.muzzle;

    const hit = (e) => { damageEnemy(e, tw.damage); if (tw.slowTime) e.slowT = tw.slowTime; };
    let boltPts = null;
    if (tw.chain) {                       // 번개: 가까운 적으로 튕김
      boltPts = [{x:mx, y:my, h:30}, {x:best.x, y:best.y, h:10}];
      const hitSet = [best];
      hit(best);
      let cur = best;
      for (let c = 0; c < tw.chain; c++) {
        let nx = null, nd = 85;
        for (const e of enemies) {
          if (hitSet.includes(e)) continue;
          const d = Math.hypot(e.x - cur.x, e.y - cur.y);
          if (d < nd) { nd = d; nx = e; }
        }
        if (!nx) break;
        hit(nx); hitSet.push(nx); boltPts.push({x:nx.x, y:nx.y, h:10}); cur = nx;
      }
    } else if (tw.splash > 0) {
      for (const e of enemies) {
        if (Math.hypot(e.x - best.x, e.y - best.y) <= tw.splash) hit(e);
      }
    } else {
      hit(best);
    }

    if (tw.fx === 'tracer') addEffect({type:'tracer', x1:mx, y1:my, x2:best.x, y2:best.y, life:5, color:tw.fxColor, w:2});
    else if (tw.fx === 'beam') addEffect({type:'beam', x1:mx, y1:my, x2:best.x, y2:best.y, life:10, color:tw.fxColor, w:3});
    else if (tw.fx === 'shell') addEffect({type:'shell', x1:mx, y1:my, x2:best.x, y2:best.y, life:14, splash:tw.splash});
    else if (tw.fx === 'lightning') addEffect({type:'bolt', pts:boltPts, life:9, color:tw.fxColor});
    else if (tw.fx === 'flame') addEffect({type:'flame', x1:mx, y1:my, x2:best.x, y2:best.y, life:9});

    SFX.play(tw.type);
    tw.cool = tw.rate;
    tw.flash = 4;
    tw.recoil = (tw.fx === 'shell') ? 6 : 3;
  }

  // 죽은 적 / 도착한 적 처리
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.hp <= 0) {
      money += Math.round(e.reward * (1 + 0.2 * pk('gold')));
      killCount++;
      SFX.play('kill'); if (e.type === 'boss') { SFX.play('boom'); SFX.vibe(120); }
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 1.4;
        addEffect({type:'puff', x:e.x, y:e.y, vx:Math.cos(a) * sp, vy:Math.sin(a) * sp - 0.8,
                   life:22, color:e.color, r:2 + Math.random() * 3});
      }
      addEffect({type:'text', x:e.x, y:e.y - e.size - 6, text:'+' + e.reward, life:45});
      if (e.splits) for (let k = 0; k < e.splits; k++) spawnEnemy('slime', { x: e.x + (k ? 7 : -7), y: e.y + (k ? -5 : 5), target: e.target });
      enemies.splice(i, 1);
    } else if (e.arrived) {
      baseHp -= e.baseDmg;          // 튼튼한 적일수록 기지에 큰 피해
      baseFlash = 12;
      SFX.play('hit'); SFX.vibe(e.type === 'boss' ? 300 : 60);
      enemies.splice(i, 1);
    }
  }
  if (baseHp <= 0) { baseHp = 0; finishStage(false); return; }

  // 효과 갱신
  for (let i = effects.length - 1; i >= 0; i--) {
    const ef = effects[i];
    ef.life--;
    if (ef.type === 'puff') { ef.x += ef.vx; ef.y += ef.vy; ef.vy += 0.06; }
    if (ef.type === 'text') ef.y -= 0.6;
    if (ef.life <= 0) {
      if (ef.type === 'shell') SFX.play('boom');
      if (ef.type === 'shell') addEffect({type:'boom', x:ef.x2, y:ef.y2, r:ef.splash, life:16});
      effects.splice(i, 1);
    }
  }
}

