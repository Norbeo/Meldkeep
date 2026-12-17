'use strict';
/* ============================================================
   MERGE & TOWER — logique pure (aucun accès au DOM)
   Séparée du rendu pour pouvoir la tester en simulation et la
   réutiliser telle quelle (JS/Capacitor) ou la porter (Godot, Unity).
   ============================================================ */
(function (root) {

const CFG = {
  COLS: 5, ROWS: 3, CELL_W: 72, LANE_H: 312, MAX_LVL: 8,
  WALL_HP: 10, START_GOLD: 22,
  DMG_PER_LVL: 2.2, CD_PER_LVL: 0.96,
  TYPES: {
    archer: { name: 'Archer',  glyph: '🏹', color: '#6fbf73', dmg: 6,  cd: 0.55, weight: 4 },
    mage:   { name: 'Mage',    glyph: '🔮', color: '#a874e0', dmg: 5,  cd: 1.0,  weight: 3, splash: 85 },
    lance:  { name: 'Lancier', glyph: '🗡️', color: '#3fc7b5', dmg: 13, cd: 1.3,  weight: 3, pierce: 2 },
    pyro:   { name: 'Pyromancienne', glyph: '🔥', color: '#ef5a2a', dmg: 10, cd: 0.95, weight: 0.5, splash: 60, burn: 3, rare: true },
    cryo:   { name: 'Cryomancien',   glyph: '❄️', color: '#5bbcf0', dmg: 8, cd: 0.9, weight: 0.5, chill: 2.2, rare: true },
    paladin: { name: 'Paladin radieux', glyph: '⚜️', color: '#ffc928', dmg: 11, cd: 1.0, weight: 0.5, splash: 45, holy: true, rare: true },
  },
  KINDS: {
    skeleton: { glyph: '💀', hp: 1,   spd: 1,   gold: 1 },
    ghoul:    { glyph: '🧟', hp: 2.4, spd: 0.7, gold: 2 },
    wraith:   { glyph: '👻', hp: 0.7, spd: 1.7, gold: 1.5 },
    boss:     { glyph: '🐉', hp: 16,  spd: 0.5, gold: 10, boss: true },
    warlord:  { glyph: '⚔️', hp: 8,   spd: 0.5, gold: 7,  boss: true },
    rat:      { glyph: '🐀', hp: 0.45, spd: 1.5, gold: 0.7 },
    bat:      { glyph: '🦇', hp: 0.55, spd: 1.8, gold: 1 },
    zombie:   { glyph: '🧟', hp: 2,   spd: 0.7, gold: 1.8 },
    imp:      { glyph: '👹', hp: 0.65, spd: 1.7, gold: 1.1 },
    dwolf:    { glyph: '🐺', hp: 1,   spd: 1.6, gold: 1.4 },
    spider:   { glyph: '🕷️', hp: 1.3, spd: 1.2, gold: 1.8 },
    knight:   { glyph: '🛡️', hp: 3.2, spd: 0.55, gold: 2.6 },
    gargoyle: { glyph: '🗿', hp: 1.9, spd: 1.1, gold: 2.6 },
    orc:      { glyph: '👺', hp: 4,   spd: 0.65, gold: 3.2 },
    cultist:  { glyph: '🧙', hp: 1.5, spd: 1.0, gold: 2 },
    vampire:  { glyph: '🧛', hp: 2.6, spd: 1.0, gold: 3.4 },
    armor:    { glyph: '⚔️', hp: 5,   spd: 0.6, gold: 3.8 },
    golem:    { glyph: '🪨', hp: 7,   spd: 0.42, gold: 5 },
    lich:     { glyph: '👑', hp: 26,  spd: 0.4, gold: 22, boss: true },
  },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Bénédictions roguelite proposées entre deux vagues */
const BONUSES = [
  { id: 'dmg',  name: 'Lames affûtées',     desc: '+25 % de dégâts pour toute l’armée',
    ok: () => true, apply: g => { g.mods.dmg *= 1.25; } },
  { id: 'rate', name: 'Cadence infernale',  desc: '+15 % de vitesse d’attaque',
    ok: () => true, apply: g => { g.mods.rate *= 1.15; } },
  { id: 'luck', name: 'Fusion chanceuse',   desc: '+12 % de chance de gagner un niveau en plus à la fusion',
    ok: g => g.mods.luck < 0.6, apply: g => { g.mods.luck += 0.12; } },
  { id: 'gold', name: 'Pillage',            desc: '+25 % d’or sur chaque ennemi',
    ok: () => true, apply: g => { g.mods.gold *= 1.25; } },
  { id: 'heal', name: 'Mur renforcé',       desc: 'Le mur gagne +4 PV max et se répare de 4',
    ok: () => true, apply: g => { g.wallMax += 4; g.wall = Math.min(g.wallMax, g.wall + 4); } },
  { id: 'slow', name: 'Rune de givre',      desc: 'Les ennemis avancent 10 % plus lentement',
    ok: g => g.mods.slow < 0.4, apply: g => { g.mods.slow += 0.1; } },
  { id: 'disc', name: 'Pacte de l’ombre',   desc: 'Les invocations coûtent 8 % de moins',
    ok: g => g.mods.disc < 0.4, apply: g => { g.mods.disc += 0.08; } },
  { id: 'free', name: 'Offrande',           desc: 'Un champion de niveau 3 rejoint ton armée',
    ok: () => true, apply: g => { if (!g.addUnit(g.randomType(), 3)) g.gold += 40; } },
];

class Game {
  constructor(seed) {
    this.seed = seed == null ? (Date.now() & 0x7fffffff) : seed;
    this.rng = mulberry32(this.seed);
    this.nextId = 1;
    this.reset();
  }

  reset() {
    this.state = 'play';            // 'play' | 'choose' | 'over'
    this.wave = 0;
    this.wallMax = CFG.WALL_HP; this.wall = this.wallMax;
    this.gold = CFG.START_GOLD;
    this.summons = 0; this.merges = 0; this.kills = 0; this.time = 0;
    this.combo = 0; this.lastMerge = -99;
    this.board = Array.from({ length: CFG.ROWS }, () => Array(CFG.COLS).fill(null));
    this.enemies = []; this.fx = [];
    this.spawnQ = []; this.spawnT = 0; this.spawnGap = 1;
    this.mods = { dmg: 1, rate: 1, luck: 0, gold: 1, slow: 0, disc: 0 };
    this.choices = []; this.adMax = 1; this.adLeft = 1; this.leakT = 0; this.revived = false;
    this.startWave();
  }

  /* ---------- Vagues ---------- */
  hpOf(w) { return (10 * Math.pow(1.46, w - 1) + 2 * w) * (1 + 6 * Math.max(0, (12 - w) / 11)) * (this.hpMul || 1); }

  pickKind(w) {
    const pool = [['skeleton', 5]];
    if (w >= 3) pool.push(['ghoul', 2 + Math.min(w, 10) * 0.2]);
    if (w >= 5) pool.push(['wraith', 1.5]);
    for (const [k, from, wt] of [['rat', 2, 2], ['bat', 4, 1.5], ['zombie', 4, 1.5], ['imp', 6, 1.5], ['dwolf', 7, 1.5], ['spider', 8, 1.5], ['knight', 9, 1.5], ['orc', 10, 1.4], ['gargoyle', 11, 1.4], ['cultist', 12, 1.3], ['vampire', 14, 1.3], ['armor', 16, 1.2], ['golem', 18, 1.1]]) if (w >= from) pool.push([k, wt]);
    const tot = pool.reduce((s, p) => s + p[1], 0);
    let r = this.rng() * tot;
    for (const [k, wgt] of pool) { r -= wgt; if (r <= 0) return k; }
    return 'skeleton';
  }

  startWave() {
    this.wave++;
    const w = this.wave;
    const n = 6 + Math.floor(w * 1.5);
    const q = [];
    for (let i = 0; i < n; i++) q.push(this.pickKind(w));
    if (w % 5 === 0) q.splice(Math.floor(n / 2), 0, (this.level && this.level.bossKind === 'lich' && w === this.level.waves) ? 'lich' : (w % 10 === 5 ? 'warlord' : 'boss'));
    this.spawnQ = q;
    this.spawnGap = Math.max(0.5, 1.15 - 0.025 * w);
    this.spawnT = 1.0;
    this.adLeft = this.adMax;
    this.state = 'play';
  }

  spawn(kind) {
    const K = CFG.KINDS[kind], w = this.wave;
    const hp = this.hpOf(w) * K.hp;
    this.enemies.push({
      id: this.nextId++, kind, col: Math.floor(this.rng() * CFG.COLS),
      y: -10, hp, maxhp: hp, spd: (20 + Math.min(w, 30) * 0.4) * K.spd * (1 + 0.3 * Math.max(0, (8 - w) / 7)),
      dmg: K.boss ? 5 : 1, boss: !!K.boss, flash: 0,
    });
  }

  endWave() {
    this.gold += Math.round((4 + 2 * this.wave) * this.mods.gold);
    const pool = BONUSES.filter(b => b.ok(this));
    const picks = [];
    while (picks.length < 3 && pool.length) {
      picks.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    }
    this.choices = picks; this.rerolled = false;
    this.state = 'choose';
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
    (this.picked = this.picked || []).push(this.choices[i].id);
    this.choices[i].apply(this);
    this.choices = [];
    this.startWave();
    return true;
  }

  /* ---------- Unités ---------- */
  randomType() {
    const ts = Object.keys(CFG.TYPES);
    const tot = ts.reduce((s, t) => s + CFG.TYPES[t].weight, 0);
    let r = this.rng() * tot;
    for (const t of ts) { r -= CFG.TYPES[t].weight; if (r <= 0) return t; }
    return ts[0];
  }

  emptyCells() {
    const out = [];
    for (let r = 0; r < CFG.ROWS; r++) for (let c = 0; c < CFG.COLS; c++) if (!this.board[r][c]) out.push([r, c]);
    return out;
  }

  addUnit(type, lvl) {
    const free = this.emptyCells();
    if (!free.length) return false;
    const [r, c] = free[Math.floor(this.rng() * free.length)];
    this.board[r][c] = { id: this.nextId++, type, lvl, cd: 0.3, kick: 0 };
    return true;
  }

  summonCost() { return Math.max(5, Math.round(10 * Math.pow(1.07, this.summons) * (1 - this.mods.disc))); }

  summon() {
    if (this.state !== 'play') return false;
    const cost = this.summonCost();
    if (this.gold < cost || !this.emptyCells().length) return false;
    this.gold -= cost; this.summons++;
    return this.addUnit(this.randomType(), 1);
  }

  /* Récompense « pub » (simulée dans le prototype, AdMob rewarded en vrai) */
  adReward() {
    if (this.adLeft <= 0 || this.state === 'over') return false;
    this.adLeft--;
    if (!this.addUnit(this.randomType(), 2)) this.gold += 30;
    return true;
  }

  /* Seconde chance (pub récompensée) : le mur se répare et le terrain est nettoyé, une fois par partie. */
  revive() {
    if (this.state !== 'over' || this.revived) return false;
    this.revived = true;
    this.wall = Math.min(this.wallMax, 5);
    for (const e of this.enemies) this.fx.push({ k: 'pop', c: e.col, y: e.y, t: 0, life: 0.3 });
    this.enemies = [];
    this.state = 'play';
    return true;
  }

  canMerge(a, b) { return !!a && !!b && a.type === b.type && a.lvl === b.lvl && a.lvl < CFG.MAX_LVL; }

  /* Déplace / fusionne / échange. Retourne 'move' | 'merge' | 'swap' | false */
  move(r1, c1, r2, c2) {
    if (this.state === 'over') return false;
    if (r1 === r2 && c1 === c2) return false;
    const a = this.board[r1][c1], b = this.board[r2][c2];
    if (!a) return false;
    if (!b) { this.board[r2][c2] = a; this.board[r1][c1] = null; return 'move'; }
    if (this.canMerge(a, b)) {
      this.board[r1][c1] = null;
      let nl = b.lvl + 1;
      if (this.rng() < this.mods.luck && nl < CFG.MAX_LVL) nl++;
      b.lvl = nl; b.cd = 0.3; b.kick = 0.25;
      this.merges++;
      this.fx.push({ k: 'merge', r: r2, c: c2, t: 0, life: 0.45 });
      /* Combo : enchaîner les fusions (moins de 2,5 s entre chacune) rapporte de l'or à partir de la 3e */
      this.combo = (this.time - this.lastMerge < 2.5) ? this.combo + 1 : 1; this.lastMerge = this.time;
      if (this.combo >= 3) { const bonus = Math.min(6, this.combo - 2); this.gold += bonus; this.fx.push({ k: 'combo', r: r2, c: c2, t: 0, life: 0.95, n: this.combo, b: bonus }); }
      return 'merge';
    }
    this.board[r1][c1] = b; this.board[r2][c2] = a;
    return 'swap';
  }

  /* ---------- Combat ---------- */
  unitDmg(u) { return CFG.TYPES[u.type].dmg * Math.pow(CFG.DMG_PER_LVL, u.lvl - 1) * this.mods.dmg; }
  cooldown(u) { return CFG.TYPES[u.type].cd * Math.pow(CFG.CD_PER_LVL, u.lvl - 1) / this.mods.rate; }

  /* Chaque unité vise l'ennemi le plus proche du mur, dans n'importe quelle colonne. */
  fire(u, c, r) {
    const T = CFG.TYPES[u.type];
    const field = this.enemies.filter(e => e.y >= 0 && e.hp > 0).sort((a, b) => b.y - a.y);
    if (!field.length) return false;
    const d = this.unitDmg(u), first = field[0], hits = [];
    if (T.pierce) {
      const n = T.pierce + Math.floor(u.lvl / 3);
      const line = field.filter(e => e.col === first.col);
      for (let i = 0; i < Math.min(n, line.length); i++) hits.push([line[i], d]);
    } else if (T.splash) {
      const rad = T.splash + u.lvl * 3;
      for (const e of field) {
        const dist = Math.hypot((e.col - first.col) * CFG.CELL_W, e.y - first.y);
        if (dist <= rad) hits.push([e, e === first ? d : d * 0.6]);
      }
    } else hits.push([first, d]);
    for (const [e, dm] of hits) {
      e.hp -= dm; e.flash = 0.08;
      if (T.burn) { e.burn = T.burn; e.burnD = d * 0.32 * (1 + 0.1 * u.lvl); }
      if (T.chill) { e.chill = T.chill + 0.12 * u.lvl; if (!e.boss && this.rng() < 0.08 + 0.025 * u.lvl) e.freeze = 0.7; }
    }
    u.kick = 0.12;
    this.fx.push({ k: 'shot', c, r, tc: first.col, y: first.y, t: 0, life: 0.3, type: u.type, lvl: u.lvl });
    return true;
  }

  killReward(e) {
    const K = CFG.KINDS[e.kind];
    return Math.max(1, Math.round((1.5 + 0.35 * this.wave) * K.gold * this.mods.gold));
  }

  update(dt) {
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < f.life);
    if (this.leakT > 0) this.leakT -= dt;
    if (this.state !== 'play') return;
    this.time += dt;

    if (this.spawnQ.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) { this.spawn(this.spawnQ.shift()); this.spawnT += this.spawnGap; }
    }

    for (let r = 0; r < CFG.ROWS; r++) for (let c = 0; c < CFG.COLS; c++) {
      const u = this.board[r][c]; if (!u) continue;
      u.kick = Math.max(0, u.kick - dt);
      u.cd -= dt;
      if (u.cd <= 0) u.cd = this.fire(u, c, r) ? this.cooldown(u) : 0;
    }

    const k = 1 - this.mods.slow;
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      let sm = 1;
      if (e.burn > 0) { e.burn -= dt; e.hp -= (e.burnD || 0) * dt; }
      if (e.freeze > 0) { e.freeze -= dt; sm = 0; } else if (e.chill > 0) { e.chill -= dt; sm = 0.55; }
      e.y += e.spd * k * sm * dt;
    }

    const alive = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) {
        this.gold += this.killReward(e); this.kills++;
        this.fx.push({ k: 'pop', c: e.col, y: e.y, t: 0, life: 0.3 });
      } else if (e.y >= CFG.LANE_H) {
        this.wall -= e.dmg; this.leakT = 0.3;
      } else alive.push(e);
    }
    this.enemies = alive;

    if (this.wall <= 0) { this.wall = 0; this.state = 'over'; return; }
    if (!this.spawnQ.length && !this.enemies.length) this.endWave();
  }
}

root.MT = { CFG, Game, BONUSES, mulberry32 };
if (typeof module !== 'undefined' && module.exports) module.exports = root.MT;
})(typeof window !== 'undefined' ? window : globalThis);
