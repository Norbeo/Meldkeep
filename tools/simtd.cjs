'use strict';
// Simulation du mode chemin : un bot joue chaque niveau de l'histoire et le mode infini.
const fs = require('fs'), path = require('path'), vm = require('vm');
function loadClassic(rel) {
  const ctx = { module: { exports: {} }, console, Math }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, rel), 'utf8'), ctx); return ctx.module.exports;
}
const { TDGame, LEVELS, INFINITE, buildMap, SPIRAL_PATH, TCFG } = loadClassic('../public/game/td.js');
const M = loadClassic('../public/game/meta.js');
const J = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../public/assets/map1.json'), 'utf8'));
const MAP = buildMap(J.path, { roadHalf: J.roadHalf, slotPos: J.slots });

function bot(g, skill) {
  if (g.state === 'choose') { g.choose(Math.floor(g.rng() * g.choices.length)); return; }
  if (g.state !== 'play') return;
  while (g.summon()) {}
  // fusions
  for (let guard = 0; guard < 20; guard++) {
    let done = false;
    for (let i = 0; i < g.units.length && !done; i++) for (let j = 0; j < g.units.length && !done; j++)
      if (i !== j && g.canMerge(g.units[i], g.units[j])) { g.move(i, j); done = true; }
    if (!done) break;
  }
  if (skill === 'applique') {
    const order = g.map.slots.map((s, i) => i).sort((a, b) => g.map.slots[b].q - g.map.slots[a].q);
    const have = g.units.map((u, i) => [u, i]).filter(x => x[0]).sort((a, b) => b[0].lvl - a[0].lvl);
    have.forEach(([u], rank) => { const cur = g.units.indexOf(u), tgt = order[rank]; if (cur !== tgt && tgt != null && (g.units[tgt] == null || g.units[tgt].lvl < u.lvl)) g.move(cur, tgt); });
    if (g.spellT <= 0 && g.enemies.length > 4) g.castSpell();
  }
}
function play(level, seed, skill, save) {
  const g = new TDGame({ seed, level, map: MAP });
  if (save) M.applyMeta(g, save);
  let t = 0;
  while ((g.state === 'play' || g.state === 'choose') && t < 3600) {
    bot(g, skill); for (let i = 0; i < 5; i++) { g.update(0.1); g.events.length = 0; } t += 0.5;
  }
  return { state: g.state, wave: g.wave, wall: g.wall, wallMax: g.wallMax, stars: g.stars, time: t, kills: g.kills };
}
const N = +process.argv[2] || 40;
const skillArg = process.argv[3] || 'applique';
const save0 = M.defaultSave();
console.log('Histoire — bot ' + skillArg + ' sans amélioration (' + N + ' parties/niveau)');
for (const L of LEVELS) {
  let w = 0, res = [];
  for (let s = 1; s <= N; s++) res.push(play(L, s, skillArg));
  w = res.filter(r => r.state === 'win').length;
  const st = [0, 0, 0, 0]; res.forEach(r => st[r.stars]++);
  const med = res.map(r => r.wave).sort((a, b) => a - b)[N >> 1];
  console.log('N' + L.id + ' ' + L.name.padEnd(26) + ' victoires ' + String(Math.round(100 * w / N)).padStart(3) + ' %  étoiles 1/2/3 : ' + st.slice(1).join('/') + '  vague médiane ' + med + '/' + L.waves);
}
const inf = []; for (let s = 1; s <= N; s++) inf.push(play(INFINITE, s, skillArg).wave);
inf.sort((a, b) => a - b);
console.log('Infini : vague min ' + inf[0] + ' | médiane ' + inf[N >> 1] + ' | max ' + inf[N - 1]);
