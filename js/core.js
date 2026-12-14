const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// =====================================================
// 1. 저장 데이터 (골드, 클리어한 스테이지, 영구 강화 레벨)
// =====================================================
const SAVE_KEY = 'td_save_v1';
let save = { gold: 0, cleared: 0, up: {} };

function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && typeof s.gold === 'number') save = { gold: s.gold, cleared: s.cleared || 0, up: s.up || {} };
  } catch (e) {}
}
function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
}
loadSave();

// =====================================================
// 2. 로비에서 사는 영구 강화 목록
//    per = 레벨 1당 효과, base = 첫 구매 비용 (레벨이 오를수록 비싸짐)
// =====================================================
const META = [
  { id:'machinegun_dmg', label:'기관총 공격력', per:0.12, unit:'%', base:50, max:20 },
  { id:'machinegun_rng', label:'기관총 사거리', per:0.05, unit:'%', base:60, max:10 },
  { id:'cannon_dmg',     label:'대포 공격력',   per:0.12, unit:'%', base:60, max:20 },
  { id:'cannon_rng',     label:'대포 사거리',   per:0.05, unit:'%', base:70, max:10 },
  { id:'sniper_dmg',     label:'저격 공격력',   per:0.12, unit:'%', base:80, max:20 },
  { id:'sniper_rng',     label:'저격 사거리',   per:0.05, unit:'%', base:90, max:10 },
  { id:'frost_dmg',      label:'냉동 공격력',   per:0.12, unit:'%', base:60, max:20 },
  { id:'frost_rng',      label:'냉동 사거리',   per:0.05, unit:'%', base:70, max:10 },
  { id:'tesla_dmg',      label:'전격 공격력',   per:0.12, unit:'%', base:80, max:20 },
  { id:'tesla_rng',      label:'전격 사거리',   per:0.05, unit:'%', base:90, max:10 },
  { id:'flame_dmg',      label:'화염 공격력',   per:0.12, unit:'%', base:70, max:20 },
  { id:'flame_rng',      label:'화염 사거리',   per:0.05, unit:'%', base:80, max:10 },
  { id:'start_money',    label:'시작 자금',     per:20,   unit:'원', base:50, max:15 },
  { id:'base_hp',        label:'기지 체력',     per:1,    unit:'',  base:80, max:10 },
];
function metaLv(id) { return save.up[id] || 0; }
function metaCost(m) { return m.base * (metaLv(m.id) + 1); }
function metaBonus(id) {
  const m = META.find(x => x.id === id);
  return m ? m.per * metaLv(id) : 0;
}

