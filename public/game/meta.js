'use strict';
/* ============================================================
   MERGE & TOWER — méta-progression et économie (logique pure)
   Cendres = monnaie permanente gagnée à la fin de chaque partie.
   Testable sans navigateur (voir sim.js).
   ============================================================ */
(function (root) {

/* Améliorations permanentes achetées avec des Cendres */
const UPGRADES = [
  { id: 'wall',  name: 'Rempart ancien',    icon: '🏰', max: 5,  base: 30,  grow: 1.8,
    desc: l => '+' + 2 * l + ' PV de mur au départ',
    apply: (g, l) => { g.wallMax += 2 * l; g.wall = g.wallMax; } },
  { id: 'purse', name: 'Bourse du mercenaire', icon: '🪙', max: 5, base: 25, grow: 1.7,
    desc: l => '+' + 10 * l + ' or au départ',
    apply: (g, l) => { g.gold += 10 * l; } },
  { id: 'dmg',   name: 'Forge runique',     icon: '⚒️', max: 10, base: 40,  grow: 1.55,
    desc: l => '+' + 6 * l + ' % de dégâts',
    apply: (g, l) => { g.mods.dmg *= 1 + 0.06 * l; } },
  { id: 'rate',  name: 'Cadence vive',      icon: '⚡', max: 8,  base: 45,  grow: 1.6,
    desc: l => '+' + 4 * l + ' % de vitesse d’attaque',
    apply: (g, l) => { g.mods.rate *= 1 + 0.04 * l; } },
  { id: 'disc',  name: 'Marchand rusé',     icon: '💰', max: 6,  base: 35,  grow: 1.6,
    desc: l => '−' + 3 * l + ' % prix des invocations',
    apply: (g, l) => { g.mods.disc += 0.03 * l; } },
  { id: 'luck',  name: 'Chance du nécromancien', icon: '🍀', max: 5, base: 60, grow: 1.7,
    desc: l => '+' + 3 * l + ' % de fusion bonus',
    apply: (g, l) => { g.mods.luck += 0.03 * l; } },
  { id: 'champ', name: 'Champion de départ', icon: '🛡️', max: 3, base: 150, grow: 2.6,
    desc: l => 'Champion niv. ' + (l + 1) + ' au départ',
    apply: (g, l) => { g.addUnit(g.randomType(), l + 1); } },
];
const upCost = (u, lvl) => Math.round(u.base * Math.pow(u.grow, lvl));   // coût pour passer de lvl à lvl+1

/* Boutique (achats SIMULÉS dans le prototype) */
const PRODUCTS = [
  { id: 'starter', name: 'Pack du Conquérant', price: '1,99 €', icon: '⚔️', cendres: 500, once: true,
    desc: '500 Cendres + un champion niveau 2 au départ de chaque partie (achat unique)' },
  { id: 'pack_s', name: 'Bourse de cendres', price: '0,99 €', icon: '🪙', cendres: 150,
    desc: '150 Cendres' },
  { id: 'pack_l', name: 'Coffre du seigneur', price: '2,99 €', icon: '🧰', cendres: 600,
    desc: '600 Cendres · meilleur prix' },
  { id: 'vip',    name: 'Pass Seigneur', price: '4,99 €', icon: '👑', vip: true,
    desc: '+50 % de Cendres, pubs sans attente, 2 champions offerts par vague' },
];

const DAILY = [20, 30, 40, 50, 60, 80, 150];   // récompense par jour de série (7 jours)

function defaultSave() {
  return { v: 2, cendres: 0, ups: {}, best: 0, vip: false, runs: 0, daily: { last: '', streak: 0 },
    prog: {}, mprog: {}, dt: {}, set: { sfx: true, mus: true, vib: true }, tut: false, spellUsed: false, seen: {}, infOpen: false, starter: false, q: null, st: { merges: 0, kills: 0 }, ach: {} };
}
function sanitize(raw) {
  const s = defaultSave();
  if (!raw || typeof raw !== 'object') return s;
  s.cendres = Math.max(0, Math.floor(+raw.cendres || 0));
  s.best = Math.max(0, Math.floor(+raw.best || 0));
  s.runs = Math.max(0, Math.floor(+raw.runs || 0));
  s.vip = !!raw.vip;
  if (raw.ups && typeof raw.ups === 'object') for (const u of UPGRADES) {
    s.ups[u.id] = Math.min(u.max, Math.max(0, Math.floor(+raw.ups[u.id] || 0)));
  }
  if (raw.prog && typeof raw.prog === 'object') for (let i = 1; i <= 40; i++) { const v = Math.min(3, Math.max(0, Math.floor(+raw.prog[i] || 0))); if (v) s.prog[i] = v; }
  if (raw.mprog && typeof raw.mprog === 'object') for (let i = 1; i <= 40; i++) { const v = Math.min(3, Math.max(0, Math.floor(+raw.mprog[i] || 0))); if (v) s.mprog[i] = v; }
  if (raw.dt && typeof raw.dt === 'object') for (const k of Object.keys(raw.dt)) if (/^[mt]\d{1,2}$/.test(k)) { const v = Math.min(5, Math.max(0, Math.floor(+raw.dt[k] || 0))); if (v) s.dt[k] = v; }
  if (raw.set && typeof raw.set === 'object') for (const k of ['sfx', 'mus', 'vib']) if (raw.set[k] === false) s.set[k] = false;
  s.tut = !!raw.tut; s.spellUsed = !!raw.spellUsed; s.infOpen = !!raw.infOpen; s.starter = !!raw.starter;
  s.q = sanitizeQuests(raw.q);
  if (raw.st && typeof raw.st === 'object') { s.st.merges = Math.max(0, Math.floor(+raw.st.merges || 0)); s.st.kills = Math.max(0, Math.floor(+raw.st.kills || 0)); }
  if (raw.ach && typeof raw.ach === 'object') for (const a of ACHS) if (raw.ach[a.id]) s.ach[a.id] = 1;
  if (raw.seen && typeof raw.seen === 'object') for (const k of Object.keys(raw.seen)) if (/^[a-z]{2,12}$/.test(k)) s.seen[k] = 1;
  if (raw.daily && typeof raw.daily === 'object') {
    s.daily.last = typeof raw.daily.last === 'string' ? raw.daily.last : '';
    s.daily.streak = Math.min(7, Math.max(0, Math.floor(+raw.daily.streak || 0)));
  }
  return s;
}

/* Applique les améliorations achetées à une partie neuve (avant le premier tir). */
function applyMeta(g, save) {
  for (const u of UPGRADES) { const l = save.ups[u.id] || 0; if (l > 0) u.apply(g, l); }
  if (save.starter) g.addUnit(g.randomType(), 2);
  if (save.vip) g.adMax = 2, g.adLeft = 2;
}

/* Cendres gagnées à la fin d'une partie. */
function cendresFor(g, save) {
  const base = Math.floor(Math.pow(g.wave, 1.5) * 1.2 + g.kills / 25);
  return Math.round(base * (save.vip ? 1.5 : 1));
}

function buyUpgrade(save, id) {
  const u = UPGRADES.find(x => x.id === id); if (!u) return false;
  const lvl = save.ups[id] || 0;
  if (lvl >= u.max) return false;
  const c = upCost(u, lvl);
  if (save.cendres < c) return false;
  save.cendres -= c; save.ups[id] = lvl + 1;
  return true;
}

function buyProduct(save, id) {            // achat simulé : en vrai, appelé après validation du store
  const p = PRODUCTS.find(x => x.id === id); if (!p) return false;
  if (p.once) { if (save[p.id]) return false; save[p.id] = true; save.cendres += p.cendres; return true; }
  if (p.vip) { if (save.vip) return false; save.vip = true; return true; }
  save.cendres += p.cendres; return true;
}

/* Récompense quotidienne : série de 7 jours, remise à 1 si un jour est manqué. */
function dayAdd(str, n) { const d = new Date(str + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function dailyStatus(save, today) {
  if (save.daily.last === today) return { can: false };
  const streak = save.daily.last === dayAdd(today, -1) ? (save.daily.streak % 7) + 1 : 1;
  return { can: true, streak, reward: DAILY[streak - 1] };
}
function claimDaily(save, today) {
  const st = dailyStatus(save, today); if (!st.can) return 0;
  save.daily.last = today; save.daily.streak = st.streak; save.cendres += st.reward;
  return st.reward;
}


/* ---------- Missions quotidiennes : 3 par jour, mêmes pour tout le monde ce jour-là ---------- */
const QPOOL = [
  { k: 'merges',  txt: n => 'Fusionne ' + n + ' défenseurs',           n: [12, 20, 30] },
  { k: 'kills',   txt: n => 'Vaincs ' + n + ' ennemis',                n: [60, 110, 180] },
  { k: 'runs',    txt: n => 'Termine ' + n + ' parties',               n: [2, 3, 4] },
  { k: 'summons', txt: n => 'Invoque ' + n + ' défenseurs',            n: [18, 30, 45] },
  { k: 'wave',    txt: n => 'Atteins la vague ' + n + ' en une partie', n: [5, 8, 11] },
];
const QREWARD = 25, QBONUS = 40;
function sanitizeQuests(q) {
  if (!q || typeof q !== 'object' || typeof q.day !== 'string' || !Array.isArray(q.list)) return null;
  const list = [];
  for (const it of q.list.slice(0, 3)) {
    if (!it || !QPOOL.some(x => x.k === it.k)) return null;
    list.push({ k: it.k, n: Math.max(1, Math.min(999, Math.floor(+it.n || 1))), p: Math.max(0, Math.min(9999, Math.floor(+it.p || 0))), c: !!it.c });
  }
  if (list.length !== 3) return null;
  return { day: q.day.slice(0, 10), list, bonus: !!q.bonus, dbl: !!q.dbl };
}
function qHash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function questsFor(save, today) {                 // crée les missions du jour si besoin
  if (save.q && save.q.day === today) return save.q;
  let h = qHash(today); const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; h ^= h >>> 16; return h >>> 0; };
  const pool = QPOOL.slice(), list = [];
  while (list.length < 3) { const d = pool.splice(next() % pool.length, 1)[0]; list.push({ k: d.k, n: d.n[next() % 3], p: 0, c: false }); }
  save.q = { day: today, list, bonus: false, dbl: false };
  return save.q;
}
const questText = it => QPOOL.find(x => x.k === it.k).txt(it.n);
/* add = { merges, kills, summons } gagnés depuis le dernier envoi ; wave = vague atteinte ; runDone = une partie de plus */
function questProgress(save, today, add, wave, runDone) {
  const q = questsFor(save, today);
  for (const it of q.list) {
    if (it.c) continue;
    if (it.k === 'wave') it.p = Math.max(it.p, wave | 0);
    else if (it.k === 'runs') it.p += runDone ? 1 : 0;
    else it.p += Math.max(0, add[it.k] | 0);
  }
}
const questReady = it => !it.c && it.p >= it.n;
function claimQuest(save, today, i) {
  const q = questsFor(save, today), it = q.list[i];
  if (!it || !questReady(it)) return 0;
  it.c = true; const r = Math.round(QREWARD * (save.vip ? 1.5 : 1)); save.cendres += r; return r;
}
function claimQuestBonus(save, today) {
  const q = questsFor(save, today);
  if (q.bonus || !q.list.every(x => x.c)) return 0;
  q.bonus = true; const r = Math.round(QBONUS * (save.vip ? 1.5 : 1)); save.cendres += r; return r;
}
function questDouble(save, today) {               // appelé après une pub récompensée : rejoue les gains du jour
  const q = questsFor(save, today);
  if (q.dbl || !q.bonus) return 0;
  q.dbl = true; const r = Math.round((3 * QREWARD + QBONUS) * (save.vip ? 1.5 : 1)); save.cendres += r; return r;
}
function questBadge(save, today) {
  const q = (save.q && save.q.day === today) ? save.q : null;
  if (!q) return true;                            // nouvelles missions à découvrir
  return q.list.some(questReady) || (!q.bonus && q.list.every(x => x.c));
}


/* ---------- Succès : objectifs à long terme, récompensés en Cendres ---------- */
const levelsDone = save => { let n = 0; for (let i = 1; i <= 40; i++) { if ((save.prog[i] || 0) > 0) n++; if ((save.mprog[i] || 0) > 0) n++; } return n; };
const ACHS = [
  { id: 'fus50',   name: 'Apprenti fusionneur',  desc: 'Fusionne 50 défenseurs',          goal: 50,   reward: 30,  val: s => s.st.merges },
  { id: 'fus500',  name: 'Maître des fusions',   desc: 'Fusionne 500 défenseurs',         goal: 500,  reward: 120, val: s => s.st.merges },
  { id: 'kill300', name: 'Chasseur de morts',    desc: 'Vaincs 300 ennemis',              goal: 300,  reward: 30,  val: s => s.st.kills },
  { id: 'kill3k',  name: 'Fléau des ténèbres',   desc: 'Vaincs 3 000 ennemis',            goal: 3000, reward: 120, val: s => s.st.kills },
  { id: 'lvl3',    name: 'Défenseur du royaume', desc: 'Termine 3 niveaux',               goal: 3,    reward: 40,  val: levelsDone },
  { id: 'lvl10',   name: 'Gardien du trône',     desc: 'Termine 10 niveaux',              goal: 10,   reward: 100, val: levelsDone },
  { id: 'runs25',  name: 'Increvable',           desc: 'Joue 25 parties',                 goal: 25,   reward: 50,  val: s => s.runs },
  { id: 'wave20',  name: 'Au-delà de la nuit',   desc: 'Atteins la vague 20 en mode infini', goal: 20, reward: 80,  val: s => s.best },
];
const achVal = (save, a) => Math.min(a.goal, a.val(save) || 0);
const achReady = (save, a) => !save.ach[a.id] && (a.val(save) || 0) >= a.goal;
function claimAch(save, id) {
  const a = ACHS.find(x => x.id === id); if (!a || !achReady(save, a)) return 0;
  save.ach[id] = 1; const r = Math.round(a.reward * (save.vip ? 1.5 : 1)); save.cendres += r; return r;
}
const achBadge = save => ACHS.some(a => achReady(save, a));
function statsAdd(save, merges, kills) { save.st.merges += Math.max(0, merges | 0); save.st.kills += Math.max(0, kills | 0); }

root.MTMeta = { UPGRADES, PRODUCTS, DAILY, upCost, defaultSave, sanitize, applyMeta, cendresFor,
  buyUpgrade, buyProduct, dailyStatus, claimDaily, dayAdd,
  QREWARD, QBONUS, questsFor, questText, questProgress, questReady, claimQuest, claimQuestBonus, questDouble, questBadge,
  ACHS, achVal, achReady, claimAch, achBadge, statsAdd };
if (typeof module !== 'undefined' && module.exports) module.exports = root.MTMeta;
})(typeof window !== 'undefined' ? window : globalThis);
