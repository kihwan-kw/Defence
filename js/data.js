// =====================================================
// 4. 적 종류
// =====================================================
const ENEMY_TYPES = {
  zombie: { hp:15,  speed:0.8,  size:11, color:'#5cb85c', reward:15,  tank:false, dmg:1 },
  runner: { hp:9,   speed:1.1,  size:9,  color:'#e8a33d', reward:12,  tank:false, dmg:1 },
  tank:   { hp:52,  speed:0.5,  size:16, color:'#7a4a4a', reward:40,  tank:true,  dmg:2 },
  giant:  { hp:110, speed:0.38, size:19, color:'#4a6a8a', reward:70,  tank:true,  dmg:3 },
  boss:   { hp:130, speed:0.45, size:22, color:'#6a2c91', reward:150, tank:true,  dmg:3 },
  swarmer:  { hp:6,  speed:1.25, size:8,  color:'#c9c24a', reward:6,  tank:false, dmg:1 },                 // 떼로 몰려오는 작은 벌레
  brute:    { hp:70, speed:0.55, size:14, color:'#7a5a3a', reward:55, tank:true,  dmg:2, armor:1.2 },     // 갑옷: 약한 공격은 거의 안 통함
  splitter: { hp:34, speed:0.7,  size:13, color:'#4a86d8', reward:30, tank:false, dmg:1, splits:2 },       // 죽으면 슬라임 2마리로 갈라짐
  slime:    { hp:12, speed:0.95, size:8,  color:'#82b4f0', reward:5,  tank:false, dmg:1 },
  healer:   { hp:30, speed:0.65, size:11, color:'#e56bb0', reward:50, tank:false, dmg:1, heals:true },    // 주변 적을 치료
};

// =====================================================
// 5. 타워 종류
// =====================================================
const TOWER_TYPES = {
  machinegun: { name:'기관총', tag:'연발', desc:'가까운 적을 빠르게 연사',     color:'#2a6fff', cost:50,  range:130, damage:1,    rate:20,  target:'nearest',   splash:0,  fx:'tracer',    fxColor:'#ffe066', muzzle:22 },
  cannon:     { name:'대포',   tag:'범위', desc:'폭발로 주변 적까지 공격',     color:'#a0522d', cost:80,  range:120, damage:2,    rate:70,  target:'first',     splash:50, fx:'shell',     fxColor:'#ff9a1f', muzzle:22 },
  sniper:     { name:'저격',   tag:'강타', desc:'멀리서 가장 튼튼한 적을 저격', color:'#9b30d0', cost:120, range:250, damage:6,    rate:120, target:'strongest', splash:0,  fx:'beam',      fxColor:'#e6b3ff', muzzle:32 },
  frost:      { name:'냉동',   tag:'감속', desc:'맞은 적을 느리게 만듦(범위)',  color:'#35c9e8', cost:70,  range:110, damage:1.0,  rate:45,  target:'nearest',   splash:42, fx:'beam',      fxColor:'#bff3ff', muzzle:14, slowTime:100 },
  tesla:      { name:'전격',   tag:'연쇄', desc:'번개가 여러 적에게 튕겨 감',   color:'#e8c92a', cost:110, range:120, damage:1.8,  rate:55,  target:'nearest',   splash:0,  fx:'lightning', fxColor:'#9ff4ff', muzzle:8,  chain:3 },
  flame:      { name:'화염',   tag:'근접', desc:'짧은 사거리, 불꽃으로 연속 피해', color:'#e8501a', cost:90,  range:78,  damage:0.5,  rate:6,   target:'nearest',   splash:24, fx:'flame',     fxColor:'#ff8a1f', muzzle:20 },
};
const PANEL_Y = 710;
const MAX_LEVEL = 3;
// 스테이지가 올라가면 적이 더 촘촘히 나옴 (1~4스테이지는 80 고정)
function spawnGap() { return stageIdx < 4 ? 80 : Math.max(45, 80 - 2 * (stageIdx - 3)); }


// =====================================================
// 보너스 카드 (웨이브 사이에 3장 중 1장 선택, 그 판에서만 유지)
// =====================================================
const PERKS = [
  { id:'dmg',   name:'화력 강화',   desc:'모든 타워 공격력 +15%',     icon:'⚔', color:'#e8501a' },
  { id:'rng',   name:'사거리 확장', desc:'모든 타워 사거리 +10%',     icon:'◎', color:'#35c9e8' },
  { id:'rate',  name:'연사 가속',   desc:'모든 타워 공격 속도 +12%',  icon:'»', color:'#e8c92a' },
  { id:'splash',name:'폭발 확대',   desc:'범위 공격 반경 +25%',       icon:'✹', color:'#ff9a1f' },
  { id:'gold',  name:'황금 손',     desc:'적 처치 보상 +20%',         icon:'●', color:'#ffc933' },
  { id:'disc',  name:'할인 쿠폰',   desc:'건설·강화 비용 -10%',       icon:'%', color:'#55d07a' },
  { id:'cash',  name:'보급품',      desc:'즉시 돈 +90',               icon:'+', color:'#ffd84a' },
  { id:'heal',  name:'응급 수리',   desc:'기지 체력 +3 회복',         icon:'♥', color:'#ff5a6a' },
];
