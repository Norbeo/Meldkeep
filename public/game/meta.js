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
    desc: l => '−' + 3 * l + ' % sur le prix des invocations',
    apply: (g, l) => { g.mods.disc += 0.03 * l; } },
  { id: 'luck',  name: 'Chance du nécromancien', icon: '🍀', max: 5, base: 60, grow: 1.7,
    desc: l => '+' + 3 * l + ' % de fusion bonus',
    apply: (g, l) => { g.mods.luck += 0.03 * l; } },
  { id: 'champ', name: 'Champion de départ', icon: '🛡️', max: 3, base: 150, grow: 2.6,
    desc: l => 'Commence avec un champion de niveau ' + (l + 1),
    apply: (g, l) => { g.addUnit(g.randomType(), l + 1); } },
];
const upCost = (u, lvl) => Math.round(u.base * Math.pow(u.grow, lvl));   // coût pour passer de lvl à lvl+1

/* Boutique (achats SIMULÉS dans le prototype) */
const PRODUCTS = [
  { id: 'pack_s', name: 'Bourse de cendres', price: '0,99 €', icon: '🪙', cendres: 150,
    desc: '150 Cendres' },
  { id: 'pack_l', name: 'Coffre du seigneur', price: '2,99 €', icon: '🧰', cendres: 600,
    desc: '600 Cendres (meilleur prix)' },
  { id: 'vip',    name: 'Pass Seigneur', price: '4,99 €', icon: '👑', vip: true,
    desc: '+50 % de Cendres · pubs sans attente · 2 champions gratuits par vague' },
];

const DAILY = [20, 30, 40, 50, 60, 80, 150];   // récompense par jour de série (7 jours)

function defaultSave() {
  return { v: 2, cendres: 0, ups: {}, best: 0, vip: false, runs: 0, daily: { last: '', streak: 0 },
    prog: {}, mprog: {}, dt: {}, set: { sfx: true, mus: true, vib: true }, tut: false, spellUsed: false, seen: {}, infOpen: false };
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
  s.tut = !!raw.tut; s.spellUsed = !!raw.spellUsed; s.infOpen = !!raw.infOpen;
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

root.MTMeta = { UPGRADES, PRODUCTS, DAILY, upCost, defaultSave, sanitize, applyMeta, cendresFor,
  buyUpgrade, buyProduct, dailyStatus, claimDaily, dayAdd };
if (typeof module !== 'undefined' && module.exports) module.exports = root.MTMeta;
})(typeof window !== 'undefined' ? window : globalThis);
