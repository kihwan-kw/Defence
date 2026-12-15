// =====================================================
// 6. 게임 상태
// =====================================================
let state = 'lobby';          // 'lobby'(로비) / 'upgrade'(강화 화면) / 'play'(게임 중)
let gameSpeed = 1;            // 게임 배속 (1~3)
let lobbySel = Math.min(save.cleared, STAGES.length - 1);

let stageIdx = 0;
let worldW = 400, worldH = 700;   // 지금 스테이지 맵 크기
let path = STAGES[0].path;
let slots = [];
let baseHp = 10, money = 100, killCount = 0, baseFlash = 0;
const enemies = [];
const effects = [];
let selected = -1;
let wave = 1, waveQueue = [], waveSize = 0, spawnedCount = 0, waveFrame = 0, breakTimer = -1;
let bossWarn = 0, bossWarned = false;   // 보스 출현 경고 (남은 프레임 / 이미 경고했는지)
const BOSS_NAMES = ['초원의 수호자','굽이길 파수꾼','얼음 군주','용암 거인','사막의 폭군','숲의 왕','바람 군단장','눈보라 마녀','화산의 군주','해적 선장',
                    '요새 파괴자','안개 괴물','폐허의 기사','수정 거인','천둥 군주','미궁의 지배자','불꽃 사제','별빛 파멸자','어둠의 성주','마왕'];
let perks = {};                // 이번 판에서 고른 보너스 {id:개수}
let perkChoices = null;        // 선택 대기 중인 카드 3장 (없으면 null)
function pk(id) { return perks[id] || 0; }
function rollPerks() {
  const pool = PERKS.slice(), out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}
function pickPerk(p) {
  perks[p.id] = pk(p.id) + 1;
  if (p.id === 'cash') money += 90;
  if (p.id === 'heal') baseHp = Math.min(10 + metaBonus('base_hp'), baseHp + 3);
  for (const s of slots) if (s.tower) applyLevel(s.tower);
  perkChoices = null;
}
function buildCost(key) { return Math.round(TOWER_TYPES[key].cost * (1 - 0.1 * pk('disc'))); }
let result = null;            // 끝나면 {win, reward, first}

function buildWave(w) {
  const n = Math.min(36, 4 + 2 * w + 3 * Math.min(stageIdx, 8));   // 스테이지가 올라갈수록 적이 많아짐
  const q = [];
  for (let i = 0; i < n; i++) {
    let t = 'zombie';
    if (i % 4 === 3 && (stageIdx > 0 || w >= 2)) t = (stageIdx >= 5 && (i + w) % 2 === 0) ? 'brute' : 'tank';   // 1스테이지 1웨이브는 탱크 없음
    else if (stageIdx >= 8 && i % 7 === 6) t = 'giant';
    else if (stageIdx >= 10 && i % 10 === 9) t = 'healer';
    else if (stageIdx >= 7 && i % 9 === 8) t = 'splitter';
    else if (stageIdx >= 2 && i % 5 === 4) t = 'swarmer';
    else if (stageIdx >= 1 && i % 3 === 2) t = 'runner';
    if (t === 'swarmer') { q.push('swarmer', 'swarmer', 'swarmer'); } else q.push(t);
  }
  if (w === STAGES[stageIdx].waves) { q.push('boss'); if (stageIdx >= 14) q.push('boss'); }   // 마지막 웨이브에는 보스
  return q;
}

function startStage(i) {
  stageIdx = i;
  const st = STAGES[i];
  path = st.path;
  slots = st.slots.map(s => ({ x: s.x, y: s.y, tower: null }));
  baseHp = 10 + metaBonus('base_hp');
  money = st.startMoney + metaBonus('start_money');
  killCount = 0; baseFlash = 0;
  enemies.length = 0; effects.length = 0;
  selected = -1; result = null; perks = {}; perkChoices = null;
  wave = 1;
  waveQueue = buildWave(1);
  waveSize = waveQueue.length;
  spawnedCount = 0;
  worldW = st.W || 400; worldH = st.H || 700;
  camU = 1; camUT = 1; camX = worldW / 2; camY = 300;
  bossWarn = 0; bossWarned = false;
  waveFrame = -300;           // 첫 웨이브 전 준비 시간 5초
  breakTimer = -1;
  state = 'play';
}

function finishStage(win) {
  const st = STAGES[stageIdx];
  let reward, first = false;
  if (win) {
    first = stageIdx >= save.cleared;
    reward = Math.round(st.reward * (first ? 1 : 0.4));   // 재도전은 40%
    if (first) save.cleared = stageIdx + 1;
  } else {
    reward = Math.round(st.reward * 0.4 * Math.max(0, wave - 1) / st.waves); // 위로금
  }
  save.gold += reward;
  saveGame();
  result = { win, reward, first };
  SFX.play(win ? 'win' : 'lose');
}

// =====================================================
// 7. 타워 관련 함수
// =====================================================
function applyLevel(tw) {
  const base = TOWER_TYPES[tw.type];
  tw.damage = base.damage * (1 + 0.6 * (tw.level - 1)) * (1 + metaBonus(tw.type + '_dmg'));
  tw.range  = base.range  * (1 + 0.1 * (tw.level - 1)) * (1 + metaBonus(tw.type + '_rng'));
  tw.damage *= 1 + 0.15 * pk('dmg');
  tw.range  *= 1 + 0.10 * pk('rng');
  tw.rate    = base.rate / (1 + 0.12 * pk('rate'));
  tw.splash  = base.splash * (1 + 0.25 * pk('splash'));
}
function upgradeCost(tw) { return Math.round(TOWER_TYPES[tw.type].cost * 0.8 * tw.level * (1 - 0.1 * pk('disc'))); }
function sellValue(tw)   { return Math.round(tw.invested * 0.6); }

function buildTower(idx, key) {
  const cost = buildCost(key);
  if (money < cost || slots[idx].tower) return;
  money -= cost;
  const tw = { ...TOWER_TYPES[key], type:key, level:1, invested:cost,
               x:slots[idx].x, y:slots[idx].y,
               angle:-Math.PI / 2, recoil:0, flash:0, cool:0 };
  applyLevel(tw);
  slots[idx].tower = tw;
  SFX.play('build');
}
function upgradeTower(tw) {
  const cost = upgradeCost(tw);
  if (tw.level >= MAX_LEVEL || money < cost) return;
  money -= cost;
  tw.invested += cost;
  tw.level++;
  applyLevel(tw);
  SFX.play('upgrade');
}
function sellTower(idx) {
  SFX.play('sell');
  money += sellValue(slots[idx].tower);
  slots[idx].tower = null;
}

// =====================================================
// 8. 적 생성 / 공격 대상 선택
// =====================================================
function spawnEnemy(type, at) {
  const d = ENEMY_TYPES[type];
  const st = STAGES[stageIdx];
  const hp = d.hp * st.hpMult * (1 + 0.2 * (wave - 1));                 // 스테이지와 웨이브가 갈수록 튼튼
  const spd = d.speed * Math.min(1, 0.75 + 0.05 * (wave - 1)) * st.speedMult;  // 느리게 시작, 점점 빨라짐
  const e = {
    x: path[0].x, y: path[0].y, target: 1,
    speed: spd, hp: hp, maxHp: hp,
    type: type, size: d.size, tank: d.tank, color: d.color,
    reward: Math.round(d.reward * st.rewardMult),
    baseDmg: d.dmg, armor: d.armor || 0, splits: d.splits || 0, heals: !!d.heals, healT: 90,
    anim: Math.random() * 6, hurt: 0
  };
  if (type === 'boss') {                      // 스테이지마다 다른 색의 보스
    const c = hsl2rgb((stageHue(stageIdx) + 200) % 360, 55, 38);
    e.color = '#' + c.map(v => ('0' + v.toString(16)).slice(-2)).join('');
    e.bossName = BOSS_NAMES[stageIdx] || '보스';
  }
  if (at) { e.x = at.x; e.y = at.y; e.target = at.target; }
  enemies.push(e);
  return e;
}

function pickTarget(tw) {
  let best = null;
  for (const e of enemies) {
    const d = Math.hypot(e.x - tw.x, e.y - tw.y);
    if (d > tw.range) continue;
    if (best === null) { best = e; best.d = d; continue; }
    if (tw.target === 'first' && e.target > best.target) { best = e; best.d = d; }
    else if (tw.target === 'strongest' && e.hp > best.hp) { best = e; best.d = d; }
    else if (tw.target === 'nearest' && d < best.d) { best = e; best.d = d; }
  }
  return best;
}
function damageEnemy(e, dmg) { e.hp -= Math.max(dmg - (e.armor || 0), dmg * 0.3); e.hurt = 4; }   // 갑옷 적은 약한 공격이 덜 들어감
function addEffect(o) { o.max = o.life; effects.push(o); }

