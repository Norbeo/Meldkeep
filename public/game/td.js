'use strict';
/* ============================================================
   MERGE & TOWER — mode « chemin » (tower defense + fusion)
   Logique pure : aucun accès au DOM, testable en simulation.
   Les ennemis suivent un chemin ; les défenseurs occupent des
   emplacements autour de la route et ont une portée.
   ============================================================ */
(function (root) {

const W = 360, H = 640;

const TCFG = {
  WALL_HP: 12, START_GOLD: 45, MAX_LVL: 8,
  DMG_PER_LVL: 2.2, CD_PER_LVL: 0.96, RANGE_PER_LVL: 0.05,
  SPELL_CD: 40, SPELL_FIRST: 18,
  TYPES: {
    archer: { name: 'Archer',  color: '#6fbf73', dmg: 7,  cd: 0.6,  range: 118, weight: 4 },
    mage:   { name: 'Mage',    color: '#a874e0', dmg: 6,  cd: 1.1,  range: 98,  weight: 3, splash: 40 },
    lance:  { name: 'Lancier', color: '#3fc7b5', dmg: 15, cd: 1.25, range: 78,  weight: 3, pierce: 2 },
    pyro:   { name: 'Pyromancienne', color: '#ef5a2a', dmg: 11, cd: 0.9, range: 104, weight: 0.5, splash: 30, burn: 3, rare: true },
    cryo:   { name: 'Cryomancien',   color: '#5bbcf0', dmg: 10, cd: 0.85,  range: 106, weight: 0.5, chill: 2.2, rare: true },
    paladin: { name: 'Paladin radieux', color: '#ffc928', dmg: 14, cd: 1.0, range: 92, weight: 0.5, splash: 24, holy: true, rare: true },
  },
  /* hp = multiplicateur de PV · spd = multiplicateur de vitesse · armor : plate | ghost · fly : vole en ligne droite */
  KINDS: {
    skeleton: { name: 'Squelette',     sprite: 'skeleton', hp: 1,    spd: 1,    gold: 1,   size: 46 },
    rat:      { name: 'Rat de tombe',  sprite: 'rat',      hp: 0.42, spd: 1.55, gold: 0.6, size: 32, swarm: 4 },
    ghoul:    { name: 'Goule',         sprite: 'ghoul',    hp: 2.6,  spd: 0.62, gold: 2,   size: 48 },
    bat:      { name: 'Chauve-souris', sprite: 'bat',      hp: 0.55, spd: 1.9,  gold: 1,   size: 42, fly: true },
    knight:   { name: 'Chevalier maudit', sprite: 'knight',   hp: 3.4, spd: 0.55, gold: 2.6, size: 56, armor: 'plate' },
    wraith:   { name: 'Spectre',       sprite: 'wraith',   hp: 1,    spd: 1.3,  gold: 1.6, size: 52, armor: 'ghost' },
    shaman:   { name: 'Chaman',        sprite: 'shaman',   hp: 1.5,  spd: 0.8,  gold: 2.4, size: 54, heals: true },
    necro:    { name: 'Nécromancien',  sprite: 'necro',    hp: 2.8,  spd: 0.62, gold: 3.2, size: 58, summons: true },
    boss:     { name: 'Dragon d’os',   sprite: 'boss',     hp: 20,   spd: 0.38, gold: 12,  size: 92, boss: true },
    warlord:  { name: 'Seigneur de guerre', sprite: 'warlord', hp: 9, spd: 0.5, gold: 7, size: 80, boss: true },
    zombie:   { name: 'Zombie',        sprite: 'zombie',   hp: 2,    spd: 0.7,  gold: 1.8, size: 52 },
    imp:      { name: 'Diablotin',     sprite: 'imp',      hp: 0.6,  spd: 1.8,  gold: 1,   size: 40, swarm: 3 },
    dwolf:    { name: 'Loup des ombres', sprite: 'dwolf',  hp: 1,    spd: 1.7,  gold: 1.4, size: 44, swarm: 2 },
    spider:   { name: 'Araignée funeste', sprite: 'spider', hp: 1.3,  spd: 1.15, gold: 1.8, size: 42 },
    gargoyle: { name: 'Gargouille',    sprite: 'gargoyle', hp: 1.9,  spd: 1.15, gold: 2.6, size: 54, fly: true },
    orc:      { name: 'Brute orque',   sprite: 'orc',      hp: 4.2,  spd: 0.7,  gold: 3.2, size: 60, armor: 'plate' },
    cultist:  { name: 'Cultiste',      sprite: 'cultist',  hp: 1.4,  spd: 1.05, gold: 2,   size: 52, armor: 'ghost' },
    vampire:  { name: 'Vampire',       sprite: 'vampire',  hp: 2.6,  spd: 1.0,  gold: 3.4, size: 58, armor: 'ghost' },
    armor:    { name: 'Armure hantée', sprite: 'armor',    hp: 5,    spd: 0.6,  gold: 3.8, size: 62, armor: 'plate' },
    golem:    { name: 'Golem de pierre', sprite: 'golem',  hp: 7,    spd: 0.42, gold: 5,   size: 66, armor: 'plate' },
    lich:     { name: 'Roi liche',     sprite: 'lich',     hp: 34,   spd: 0.34, gold: 30,  size: 110, boss: true },
  },
};
/* Efficacité par type de dégâts : [archer, mage, lance] */
const VS = { plate: { archer: 0.5, mage: 1.4, lance: 0.6, pyro: 1.1, cryo: 1, paladin: 1 }, ghost: { archer: 0.6, mage: 1.4, lance: 0.6, pyro: 1.2, cryo: 1.2, paladin: 1.6 }, fly: { archer: 1.4, mage: 1, lance: 0, pyro: 1, cryo: 1, paladin: 0.6 } };

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Carte : chemin + emplacements ---------- */
function buildMap(path, opts) {
  opts = opts || {};
  const roadHalf = opts.roadHalf || 17, nSlots = opts.slots || 14;
  const seg = [], cum = [0];
  for (let i = 1; i < path.length; i++) {
    const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(l); cum.push(cum[i - 1] + l);
  }
  const total = cum[cum.length - 1];
  const map = { path, cum, total, roadHalf, start: path[0], end: path[path.length - 1] };
  map.at = function (d) {                 // position à la distance d le long du chemin
    d = Math.max(0, Math.min(total, d));
    let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
    const t = (d - cum[i - 1]) / (seg[i - 1] || 1);
    return { x: path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, y: path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t,
      ang: Math.atan2(path[i][1] - path[i - 1][1], path[i][0] - path[i - 1][0]) };
  };
  if (opts.slotPos) { map.slots = opts.slotPos.map(p => ({ x: p[0], y: p[1] })); }
  else {
    const samples = []; for (let d = 0; d <= total; d += 10) { const p = map.at(d); samples.push(p); }
    const distPath = (x, y) => { let m = 1e9; for (const s of samples) { const q = Math.hypot(s.x - x, s.y - y); if (q < m) m = q; } return m; };
    const cand = [], off = roadHalf + 20, b = opts.bounds || { x0: 26, x1: W - 26, y0: 74, y1: H - 92 };
    for (let d = 0; d <= total; d += 14) {
      const p = map.at(d);
      for (const sgn of [-1, 1]) {
        const x = p.x + Math.cos(p.ang + sgn * Math.PI / 2) * off, y = p.y + Math.sin(p.ang + sgn * Math.PI / 2) * off;
        if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue;
        if (distPath(x, y) < roadHalf + 15) continue;
        if ((opts.avoid || []).some(r => x > r[0] - 22 && x < r[2] + 22 && y > r[1] - 22 && y < r[3] + 22)) continue;
        let q = 0; for (const s of samples) if (Math.hypot(s.x - x, s.y - y) < 100) q++;
        cand.push({ x, y, q });
      }
    }
    cand.sort((a, c) => c.q - a.q);
    const slots = [];
    for (const c of cand) {
      if (slots.length >= nSlots) break;
      if (slots.every(s => Math.hypot(s.x - c.x, s.y - c.y) >= (opts.gap || 50))) slots.push({ x: c.x, y: c.y });
    }
    map.slots = slots;
  }
  map.slots.forEach(s => { let q = 0; for (let d = 0; d <= total; d += 10) { const p = map.at(d); if (Math.hypot(p.x - s.x, p.y - s.y) < 100) q++; } s.q = q; });
  return map;
}

/* Chemin provisoire (spirale rectangulaire) utilisé tant qu'aucune carte peinte n'est fournie */
const SPIRAL_PATH = [[-20, 92], [326, 92], [326, 500], [34, 500], [34, 176], [254, 176], [254, 420], [112, 420], [112, 256], [186, 256], [186, 336]];

/* ---------- Bénédictions ---------- */
const BONUSES = [
  { id: 'dmg',  name: 'Lames affûtées',     desc: '+25 % de dégâts pour toute l’armée', ok: () => true, apply: g => { g.mods.dmg *= 1.25; } },
  { id: 'rate', name: 'Cadence infernale',  desc: '+15 % de vitesse d’attaque', ok: () => true, apply: g => { g.mods.rate *= 1.15; } },
  { id: 'range', name: 'Œil de faucon',     desc: '+12 % de portée pour tous les défenseurs', ok: g => g.mods.range < 1.4, apply: g => { g.mods.range *= 1.12; } },
  { id: 'luck', name: 'Fusion chanceuse',   desc: '+12 % de chance de gagner un niveau en plus à la fusion', ok: g => g.mods.luck < 0.6, apply: g => { g.mods.luck += 0.12; } },
  { id: 'gold', name: 'Pillage',            desc: '+25 % d’or sur chaque ennemi', ok: () => true, apply: g => { g.mods.gold *= 1.25; } },
  { id: 'heal', name: 'Porte renforcée',    desc: 'La porte gagne +4 PV max et se répare de 4', ok: () => true, apply: g => { g.wallMax += 4; g.wall = Math.min(g.wallMax, g.wall + 4); if (g.map && g.map.end) g.fx.push({ k: 'spr', img: 'fxs_heal.png', x: g.map.end[0], y: g.map.end[1] - 10, t: 0, life: 1.0, size: 70, rise: 10 }); } },
  { id: 'slow', name: 'Rune de givre',      desc: 'Les ennemis avancent 10 % plus lentement', ok: g => g.mods.slow < 0.4, apply: g => { g.mods.slow += 0.1; } },
  { id: 'disc', name: 'Pacte de l’ombre',   desc: 'Les invocations coûtent 8 % de moins', ok: g => g.mods.disc < 0.4, apply: g => { g.mods.disc += 0.08; } },
  { id: 'spell', name: 'Foudre des anciens', desc: 'Le sort de feu se recharge 25 % plus vite', ok: g => g.mods.spell < 0.6, apply: g => { g.mods.spell += 0.25; g.spellT = Math.min(g.spellT, g.spellMax() * 0.5); } },
  { id: 'free', name: 'Offrande',           desc: 'Un champion de niveau 3 rejoint ton armée', ok: () => true, apply: g => { if (!g.addUnit(g.randomType(), 3)) g.gold += 40; } },
];

/* ---------- Niveaux de l'histoire (région 1 : Cimetière de Brume) ---------- */
const LEVELS = [
  { id: 1, name: 'Les portes du cimetière', waves: 8,  diff: 1.0,  unlock: ['skeleton'], reward: 30,
    story: 'Les morts se lèvent à la tombée de la nuit. Tiens la porte du château jusqu’à l’aube.' },
  { id: 2, name: 'L’allée des rats', waves: 8,  diff: 1.35, unlock: ['skeleton', 'rat'], reward: 36,
    story: 'Des rats de tombe pullulent dans l’allée. Ils sont fragiles mais rapides : le lancier les perce par dizaines.' },
  { id: 3, name: 'Les fosses', waves: 10, diff: 1.8, unlock: ['skeleton', 'rat', 'ghoul'], reward: 42,
    story: 'Les goules sortent des fosses communes. Lentes, mais tellement résistantes.' },
  { id: 4, name: 'Ciel de chauves-souris', waves: 10, diff: 2.4, unlock: ['skeleton', 'rat', 'ghoul', 'bat'], reward: 50, miniboss: true,
    story: 'Des ombres volent au-dessus du chemin, droit vers la porte. Les archers les voient mieux que personne.' },
  { id: 5, name: 'Les chevaliers déchus', waves: 12, diff: 3.2, unlock: ['skeleton', 'rat', 'ghoul', 'bat', 'knight'], reward: 58,
    story: 'Les anciens gardes reviennent, bardés d’acier. Les flèches rebondissent : appelle les mages.' },
  { id: 6, name: 'La brume spectrale', waves: 12, diff: 4.2, unlock: ['skeleton', 'rat', 'ghoul', 'bat', 'knight', 'wraith', ['zombie', 3]], reward: 66,
    story: 'La brume prend forme. Les spectres glissent, indifférents au métal.' },
  { id: 7, name: 'Le chaman des cendres', waves: 14, diff: 5.4, unlock: ['skeleton', 'rat', 'ghoul', 'bat', 'knight', 'wraith', ['zombie', 3], 'shaman', ['imp', 4]], reward: 75,
    story: 'Un chaman soigne les siens. Frappe-le en premier, ou tu ne finiras jamais.' },
  { id: 8, name: 'Le dragon d’os', waves: 15, diff: 7.5, unlock: ['skeleton', 'rat', 'ghoul', 'bat', 'knight', 'wraith', ['zombie', 3], 'shaman', ['imp', 4], 'necro', ['dwolf', 5]], reward: 110, boss: true,
    story: 'Le nécromancien a réveillé le dragon de la première guerre. C’est la fin de la nuit… ou la tienne.' },
  { id: 9, name: 'La plaine écarlate', waves: 16, diff: 9.5, unlock: ['skeleton', 'rat', 'ghoul', 'bat', 'knight', 'wraith', ['zombie', 3], 'shaman', ['imp', 4], 'necro', ['dwolf', 3], ['spider', 4], ['orc', 5], ['gargoyle', 6]], reward: 130, miniboss: true,
    story: 'Sous la lune de sang, les morts ne dorment plus. Le seigneur de guerre mène la horde vers la porte.' },
  { id: 10, name: 'Le trône du roi liche', waves: 20, diff: 13, unlock: ['skeleton', 'rat', 'ghoul', 'bat', 'knight', 'wraith', ['zombie', 3], 'shaman', ['imp', 4], 'necro', ['dwolf', 3], ['spider', 3], ['orc', 4], ['gargoyle', 5], ['cultist', 6], ['vampire', 8], ['armor', 10], ['golem', 12]], reward: 220, boss: true, bossKind: 'lich',
    story: 'Au cœur du cimetière, le roi liche se lève de son trône. Aucune vague ne sera la dernière tant qu’il vivra.' },
];
const K_OK = k => !!TCFG.KINDS[k];
const INFINITE = { id: 0, name: 'Abysse sans fin', infinite: true, diff: 1.0 };

/* ---------- Partie ---------- */
class TDGame {
  constructor(opts) {
    opts = opts || {};
    this.seed = opts.seed == null ? (Date.now() & 0x7fffffff) : opts.seed;
    this.rng = mulberry32(this.seed);
    this.level = opts.level || INFINITE;
    this.map = opts.map || buildMap(SPIRAL_PATH);
    this.nextId = 1;
    this.reset();
  }

  reset() {
    this.state = 'play';            // 'play' | 'choose' | 'win' | 'over'
    this.wave = 0;
    this.wallMax = TCFG.WALL_HP; this.wall = this.wallMax;
    this.gold = TCFG.START_GOLD;
    this.summons = 0; this.merges = 0; this.kills = 0; this.time = 0;
    this.units = Array(this.map.slots.length).fill(null);
    this.enemies = []; this.fx = []; this.events = [];
    this.spawnQ = []; this.spawnT = 0; this.spawnGap = 1;
    this.mods = { dmg: 1, rate: 1, luck: 0, gold: 1, slow: 0, disc: 0, range: 1, spell: 0 };
    this.choices = []; this.adMax = 1; this.adLeft = 1; this.leakT = 0; this.revived = false;
    this.spellT = TCFG.SPELL_FIRST; this.stars = 0; this.intro = null;
    this.startWave();
  }

  get totalWaves() { return this.level.infinite ? Infinity : this.level.waves; }
  spellMax() { return TCFG.SPELL_CD / (1 + this.mods.spell); }

  /* ---------- Vagues ---------- */
  hpOf(w) {
    const g = this.level.infinite ? 1.30 : 1.285;
    return (11 * Math.pow(g, w - 1) + 2 * w) * (this.level.infinite ? 1 : this.level.diff) * (this.hpMul || 1);
  }

  pool(w) {
    const L = this.level, out = [];
    const intro = L.infinite
      ? [['skeleton', 1, 5], ['rat', 3, 3], ['ghoul', 5, 3], ['bat', 7, 2.5], ['knight', 9, 2.5], ['wraith', 11, 2.5], ['shaman', 13, 1.5], ['necro', 15, 1.2],
         ['zombie', 6, 2], ['imp', 8, 2], ['dwolf', 10, 2], ['spider', 12, 2], ['gargoyle', 14, 2], ['orc', 16, 2], ['cultist', 18, 1.6], ['vampire', 20, 1.6], ['armor', 22, 1.4], ['golem', 25, 1.2]]
      : L.unlock.map((u, i) => Array.isArray(u) ? [u[0], u[1], 2] : [u, i === 0 ? 1 : (i === L.unlock.length - 1 && L.unlock.length > 1 ? 3 : 1 + Math.min(i, 3)), i === 0 ? 5 : 2.5]);
    for (const [k, from, wt] of intro) if (w >= from) out.push([k, wt]);
    return out;
  }

  pickKind(w) {
    const pool = this.pool(w), tot = pool.reduce((s, p) => s + p[1], 0);
    let r = this.rng() * tot;
    for (const [k, wt] of pool) { r -= wt; if (r <= 0) return k; }
    return 'skeleton';
  }

  startWave() {
    this.wave++;
    const w = this.wave, L = this.level;
    const n = 6 + Math.floor(w * 1.35);
    const q = [];
    for (let i = 0; i < n; i++) {
      const k = this.pickKind(w), K = TCFG.KINDS[k];
      if (K.swarm) for (let j = 0; j < K.swarm; j++) q.push({ k, gap: 0.28 });
      else q.push({ k, gap: 1 });
    }
    const last = !L.infinite && w === L.waves;
    if (L.infinite ? w % 5 === 0 : (last && L.boss)) q.splice(Math.floor(q.length / 2), 0, { k: (L.infinite && w % 10 === 5) ? 'warlord' : ((L.bossKind && K_OK(L.bossKind)) ? L.bossKind : 'boss'), gap: 1.4 });
    if (!L.infinite && L.miniboss && last) q.splice(Math.floor(q.length / 2), 0, { k: 'warlord', gap: 1.2 });
    this.spawnQ = q;
    this.spawnGapBase = Math.max(0.55, 1.2 - 0.02 * w);
    this.spawnT = 2.2;
    this.adLeft = this.adMax;
    this.state = 'play';
    this.events.push({ t: 'wave' });
  }

  spawn(item) {
    const k = item.k, K = TCFG.KINDS[k], w = this.wave;
    const hp = this.hpOf(w) * K.hp * (item.big || 1);
    const base = 22 + Math.min(w, 30) * 0.35;
    this.enemies.push({
      id: this.nextId++, kind: k, d: 0, hp, maxhp: hp, spd: base * K.spd * (this.spdMul || 1), flash: 0,
      dmg: K.boss ? 5 : (item.big ? 3 : 1), boss: !!K.boss, fly: !!K.fly, big: item.big || 1, t: 0,
    });
  }

  endWave() {
    this.gold += Math.round((6 + 2.2 * this.wave) * this.mods.gold);
    this.events.push({ t: 'clear' });
    if (!this.level.infinite && this.wave >= this.level.waves) { this.win(); return; }
    if (this.wave % 2 === 1) { this.startWave(); return; }          // une bénédiction toutes les 2 vagues
    const pool = BONUSES.filter(b => b.ok(this)), picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    this.choices = picks; this.rerolled = false; this.state = 'choose';
  }

  win() {
    const f = this.wall / this.wallMax;
    this.stars = f >= 0.8 ? 3 : f >= 0.4 ? 2 : 1;
    this.state = 'win'; this.events.push({ t: 'win' });
  }

  /* Relance des 3 bénédictions (récompense d'une pub) : une seule fois par écran de choix. */
  reroll() {
    if (this.state !== 'choose' || this.rerolled) return false;
    const cur = new Set(this.choices.map(b => b.id));
    let pool = BONUSES.filter(b => b.ok(this) && !cur.has(b.id));
    if (pool.length < 3) pool = BONUSES.filter(b => b.ok(this));
    const picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    this.choices = picks; this.rerolled = false; this.rerolled = true; return true;
  }

  choose(i) {
    if (this.state !== 'choose' || !this.choices[i]) return false;
    (this.picked = this.picked || []).push(this.choices[i].id); this.choices[i].apply(this); this.choices = []; this.startWave(); return true;
  }

  /* ---------- Unités ---------- */
  randomType() {
    const ts = Object.keys(TCFG.TYPES), tot = ts.reduce((s, t) => s + TCFG.TYPES[t].weight, 0);
    let r = this.rng() * tot;
    for (const t of ts) { r -= TCFG.TYPES[t].weight; if (r <= 0) return t; }
    return ts[0];
  }
  emptySlots() { const o = []; this.units.forEach((u, i) => { if (!u) o.push(i); }); return o; }
  addUnit(type, lvl) {
    const free = this.emptySlots(); if (!free.length) return false;
    const i = free[Math.floor(this.rng() * free.length)];
    this.units[i] = { id: this.nextId++, type, lvl, cd: 0.3, kick: 0, ang: 0 }; return i;
  }
  summonCost() { return Math.max(5, Math.round(10 * Math.pow(1.07, this.summons) * (1 - this.mods.disc))); }
  summon() {
    if (this.state !== 'play') return false;
    const cost = this.summonCost();
    if (this.gold < cost || !this.emptySlots().length) return false;
    this.gold -= cost; this.summons++;
    const i = this.addUnit(this.randomType(), 1); this.events.push({ t: 'summon' }); return i !== false;
  }
  adReward() {
    if (this.adLeft <= 0 || this.state === 'over') return false;
    this.adLeft--;
    if (this.addUnit(this.randomType(), 2) === false) this.gold += 30;
    return true;
  }
  revive() {
    if (this.state !== 'over' || this.revived) return false;
    this.revived = true; this.wall = Math.min(this.wallMax, 5);
    for (const e of this.enemies) this.fx.push({ k: 'pop', x: this.pos(e).x, y: this.pos(e).y, t: 0, life: 0.3 });
    this.enemies = []; this.state = 'play'; return true;
  }
  canMerge(a, b) { return !!a && !!b && a.type === b.type && a.lvl === b.lvl && a.lvl < TCFG.MAX_LVL; }

  /* Déplace / fusionne / échange entre deux emplacements. Retourne 'move' | 'merge' | 'swap' | false */
  move(i, j) {
    if (this.state === 'over' || this.state === 'win') return false;
    if (i === j) return false;
    const a = this.units[i], b = this.units[j];
    if (!a) return false;
    if (!b) { this.units[j] = a; this.units[i] = null; return 'move'; }
    if (this.canMerge(a, b)) {
      this.units[i] = null;
      let nl = b.lvl + 1;
      if (this.rng() < this.mods.luck && nl < TCFG.MAX_LVL) nl++;
      b.lvl = nl; b.cd = 0.3; b.kick = 0.25; this.merges++;
      this.fx.push({ k: 'merge', slot: j, t: 0, life: 0.5 });
      { const sp = this.map.slots[j]; if (sp) this.fx.push({ k: 'spr', img: 'fxs_holy.png', x: sp.x, y: sp.y - 4, t: 0, life: 0.55, size: 58, rise: 0, add: true }); }
      this.events.push({ t: 'merge', lvl: nl });
      return 'merge';
    }
    this.units[i] = b; this.units[j] = a; return 'swap';
  }

  /* ---------- Combat ---------- */
  pos(e) {
    if (e.fly) { const s = this.map.start, t = this.map.end, L = Math.hypot(t[0] - s[0], t[1] - s[1]), f = Math.min(1, e.d / L); return { x: s[0] + (t[0] - s[0]) * f, y: s[1] + (t[1] - s[1]) * f }; }
    return this.map.at(e.d);
  }
  progress(e) { if (e.fly) { const s = this.map.start, t = this.map.end; return e.d / Math.hypot(t[0] - s[0], t[1] - s[1]); } return e.d / this.map.total; }
  unitDmg(u) { return TCFG.TYPES[u.type].dmg * Math.pow(TCFG.DMG_PER_LVL, u.lvl - 1) * this.mods.dmg; }
  cooldown(u) { return TCFG.TYPES[u.type].cd * Math.pow(TCFG.CD_PER_LVL, u.lvl - 1) / this.mods.rate; }
  rangeOf(u) { return TCFG.TYPES[u.type].range * (1 + TCFG.RANGE_PER_LVL * (u.lvl - 1)) * this.mods.range; }
  mult(type, e) {
    const K = TCFG.KINDS[e.kind]; let m = 1;
    if (K.armor) m *= VS[K.armor][type];
    if (e.fly) m *= VS.fly[type];
    return m;
  }

  fire(u, si) {
    const T = TCFG.TYPES[u.type], s = this.map.slots[si], R = this.rangeOf(u);
    const inR = [];
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.d < 6) continue;
      if (this.mult(u.type, e) <= 0) continue;
      const p = this.pos(e); if (Math.hypot(p.x - s.x, p.y - s.y) <= R) inR.push([e, p]);
    }
    if (!inR.length) return false;
    inR.sort((a, b) => this.progress(b[0]) - this.progress(a[0]));
    const [first, fp] = inR[0], d = this.unitDmg(u), hits = [];
    if (T.pierce) {
      const n = T.pierce + Math.floor(u.lvl / 3);
      const near = inR.slice().sort((a, b) => Math.hypot(a[1].x - s.x, a[1].y - s.y) - Math.hypot(b[1].x - s.x, b[1].y - s.y));
      for (let i = 0; i < Math.min(n, near.length); i++) hits.push([near[i][0], d]);
    } else if (T.splash) {
      const rad = T.splash + u.lvl * 3;
      for (const [e, p] of inR) { const dist = Math.hypot(p.x - fp.x, p.y - fp.y); if (dist <= rad) hits.push([e, e === first ? d : d * 0.6]); }
      for (const e of this.enemies) if (!inR.find(x => x[0] === e) && e.hp > 0 && e.d >= 6) { const p = this.pos(e); if (Math.hypot(p.x - fp.x, p.y - fp.y) <= rad && Math.hypot(p.x - s.x, p.y - s.y) <= R + rad) hits.push([e, d * 0.6]); }
    } else hits.push([first, d]);
    for (const [e, dm] of hits) {
      e.hp -= dm * this.mult(u.type, e); e.flash = 0.08;
      if (T.burn) { e.burn = T.burn; e.burnD = d * 0.32 * (1 + 0.1 * u.lvl); }
      if (T.chill) { e.chill = T.chill + 0.12 * u.lvl; if (!e.boss && this.rng() < 0.08 + 0.025 * u.lvl) { e.freeze = 0.7; const pe = this.pos(e); this.fx.push({ k: 'spr', img: 'fxs_ice.png', x: pe.x, y: pe.y - 4, t: 0, life: 0.5, size: 40, rise: 0 }); } }
      if (T.holy) { const pe = this.pos(e); this.fx.push({ k: 'spr', img: 'fxs_holy.png', x: pe.x, y: pe.y - 6, t: 0, life: 0.4, size: 36, rise: 0, add: true }); }
      if (u.type === 'lance' && e === first) { const pe = this.pos(e); this.fx.push({ k: 'spr', img: 'fxs_hit.png', x: pe.x, y: pe.y - 6, t: 0, life: 0.3, size: 30, rise: 0, add: true }); }
      if (u.type === 'mage' && e === first) { const pe = this.pos(e); this.fx.push({ k: 'spr', img: 'fxs_magic.png', x: pe.x, y: pe.y - 6, t: 0, life: 0.45, size: 34, rise: 0 }); }
    }
    u.kick = 0.12; u.ang = Math.atan2(fp.y - s.y, fp.x - s.x);
    this.fx.push({ k: 'shot', slot: si, tx: fp.x, ty: fp.y, t: 0, life: 0.3, type: u.type, lvl: u.lvl });
    this.events.push({ t: 'shot', type: u.type });
    return true;
  }

  castSpell() {
    if (this.state !== 'play' || this.spellT > 0) return false;
    this.spellT = this.spellMax();
    const dmg = this.hpOf(this.wave) * 0.4;
    for (const e of this.enemies) {
      const p = this.pos(e); e.hp -= e.boss ? dmg * 0.4 : dmg; e.flash = 0.3;
      this.fx.push({ k: 'meteor', x: p.x, y: p.y, t: -Math.random() * 0.35, life: 0.6 });
    }
    this.events.push({ t: 'spell' });
    return true;
  }

  killReward(e) { const K = TCFG.KINDS[e.kind]; return Math.max(1, Math.round((1.5 + 0.38 * this.wave) * K.gold * this.mods.gold * (e.big || 1) / (e.spawned ? 2 : 1))); }

  update(dt) {
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < f.life);
    if (this.leakT > 0) this.leakT -= dt;
    if (this.state !== 'play') return;
    this.time += dt;
    if (this.spellT > 0) this.spellT = Math.max(0, this.spellT - dt);

    if (this.spawnQ.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) { const it = this.spawnQ.shift(); this.spawn(it); this.spawnT += it.gap * this.spawnGapBase; }
    }
    this.units.forEach((u, i) => {
      if (!u) return;
      u.kick = Math.max(0, u.kick - dt); u.cd -= dt;
      if (u.cd <= 0) u.cd = this.fire(u, i) ? this.cooldown(u) : 0.08;
    });

    const k = 1 - this.mods.slow, born = [];
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt); e.t += dt;
      let sm = 1;
      if (e.burn > 0) { e.burn -= dt; e.hp -= (e.burnD || 0) * dt; }
      if (e.freeze > 0) { e.freeze -= dt; sm = 0; } else if (e.chill > 0) { e.chill -= dt; sm = 0.55; }
      e.d += e.spd * k * sm * dt;
      const K = TCFG.KINDS[e.kind];
      if (K.heals) {
        e.hT = (e.hT || 0) + dt;
        if (e.hT >= 2.2) {
          e.hT = 0; const p = this.pos(e);
          for (const o of this.enemies) if (o !== e && o.hp > 0 && o.hp < o.maxhp) {
            const q = this.pos(o);
            if (Math.hypot(q.x - p.x, q.y - p.y) < 62) { o.hp = Math.min(o.maxhp, o.hp + o.maxhp * 0.1); this.fx.push({ k: 'heal', x: q.x, y: q.y, t: 0, life: 0.5 }); this.fx.push({ k: 'spr', img: 'fxs_heal.png', x: q.x, y: q.y - 8, t: 0, life: 0.6, size: 26, rise: 8 }); }
          }
        }
      }
      if (K.summons && e.d > 30) {
        e.sT = (e.sT || 0) + dt;
        if (e.sT >= 5) {
          e.sT = 0; const hp = this.hpOf(this.wave) * 0.5;
          born.push({ id: this.nextId++, kind: 'skeleton', d: Math.max(0, e.d - 24), hp, maxhp: hp, spd: e.spd * 1.3, flash: 0, dmg: 1, boss: false, fly: false, big: 1, t: 0, spawned: true });
          this.fx.push({ k: 'heal', x: this.pos(e).x, y: this.pos(e).y, t: 0, life: 0.5 });
        }
      }
    }
    for (const b of born) this.enemies.push(b);

    const alive = []; const end = this.map.total;
    for (const e of this.enemies) {
      const p = this.pos(e), limit = e.fly ? Math.hypot(this.map.end[0] - this.map.start[0], this.map.end[1] - this.map.start[1]) : end;
      if (e.hp <= 0) {
        this.gold += this.killReward(e); this.kills++;
        this.fx.push({ k: 'pop', x: p.x, y: p.y, t: 0, life: 0.35 });
        this.fx.push({ k: 'spr', img: 'fxs_gold.png', x: p.x, y: p.y - 6, t: 0, life: 0.7, size: e.boss ? 54 : 30, rise: 16 });
        this.events.push({ t: 'kill', boss: e.boss });
      } else if (e.d >= limit) {
        this.wall -= e.dmg; this.leakT = 0.35; this.events.push({ t: 'leak' });
      } else alive.push(e);
    }
    this.enemies = alive;

    if (this.wall <= 0) { this.wall = 0; this.state = 'over'; this.events.push({ t: 'lose' }); return; }
    if (!this.spawnQ.length && !this.enemies.length) this.endWave();
  }
}

root.TD = { TCFG, TDGame, BONUSES, LEVELS, INFINITE, buildMap, SPIRAL_PATH, mulberry32 };
if (typeof module !== 'undefined' && module.exports) module.exports = root.TD;
})(typeof window !== 'undefined' ? window : globalThis);
