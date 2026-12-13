'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
function loadClassic(rel) {   // charge un script « navigateur » (ni module ES ni CommonJS)
  const ctx = { module: { exports: {} }, globalThis: null, console, Math };
  ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, rel), 'utf8'), ctx);
  return ctx.module.exports && Object.keys(ctx.module.exports).length ? ctx.module.exports : (ctx.MT || ctx.MTMeta);
}
// Simule un joueur qui enchaîne les parties et achète des améliorations avec ses Cendres.
const { Game, CFG } = loadClassic('../public/game/logic.js');
const M = loadClassic('../public/game/meta.js');

function botMerge(g) {
  let did = true;
  while (did) {
    did = false; const cells = [];
    for (let r = 0; r < CFG.ROWS; r++) for (let c = 0; c < CFG.COLS; c++) if (g.board[r][c]) cells.push([r, c, g.board[r][c]]);
    cells.sort((a, b) => a[2].lvl - b[2].lvl);
    outer: for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++)
      if (g.canMerge(cells[i][2], cells[j][2])) { g.move(cells[i][0], cells[i][1], cells[j][0], cells[j][1]); did = true; break outer; }
  }
}
const PREF = ['dmg', 'rate', 'free', 'luck', 'gold', 'heal', 'slow', 'disc'];
function run(seed, save) {
  const g = new Game(seed); M.applyMeta(g, save);
  const dt = 1 / 30; let react = 0, t = 0;
  while (g.state !== 'over' && t < 3000) {
    t += dt; react -= dt;
    if (g.state === 'choose') {
      let bi = 0, bp = 99; g.choices.forEach((c, i) => { const p = PREF.indexOf(c.id); if (p < bp) { bp = p; bi = i; } });
      g.choose(bi); continue;
    }
    if (react <= 0) { react = 0.8; if (g.adLeft > 0) g.adReward(); while (g.summon()); botMerge(g); }
    g.update(dt);
  }
  return g;
}
function spend(save) {   // achète toujours l'amélioration la moins chère disponible
  let bought = true;
  while (bought) {
    bought = false;
    const opts = M.UPGRADES.filter(u => (save.ups[u.id] || 0) < u.max).sort((a, b) => M.upCost(a, save.ups[a.id] || 0) - M.upCost(b, save.ups[b.id] || 0));
    if (opts.length && M.buyUpgrade(save, opts[0].id)) bought = true;
  }
}
const N = 120, SEEDS = 12, checkpoints = [1, 5, 10, 20, 40, 80, 120];
const rows = Array.from({ length: N }, () => ({ wave: 0, cend: 0, spent: 0 }));
let maxedAt = [];
for (let s = 0; s < SEEDS; s++) {
  const save = M.defaultSave(); let maxed = null;
  for (let i = 0; i < N; i++) {
    const g = run(1000 * s + i + 1, save);
    const gain = M.cendresFor(g, save); save.cendres += gain; save.runs++;
    rows[i].wave += g.wave; rows[i].cend += gain;
    spend(save);
    if (!maxed && M.UPGRADES.every(u => (save.ups[u.id] || 0) >= u.max)) maxed = i + 1;
  }
  maxedAt.push(maxed || '>' + N);
}
console.log('partie n° | vague moyenne | cendres gagnées (moy.)');
for (const c of checkpoints) { const r = rows[c - 1]; console.log(String(c).padStart(9), '|', (r.wave / SEEDS).toFixed(1).padStart(13), '|', (r.cend / SEEDS).toFixed(0).padStart(10)); }
console.log('toutes les améliorations au max après (parties) :', maxedAt.join(', '));
const total = M.UPGRADES.reduce((s, u) => { let c = 0; for (let l = 0; l < u.max; l++) c += M.upCost(u, l); return s + c; }, 0);
console.log('coût total pour tout acheter :', total, 'cendres');
