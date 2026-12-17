'use strict';
/* ============================================================
   MERGE & TOWER — rendu canvas + entrées tactiles
   Tout est dessiné en coordonnées logiques 360 x 640 (portrait).
   ============================================================ */
(function () {
const { TCFG, TDGame, LEVELS, INFINITE, buildMap, SPIRAL_PATH, BONUSES } = window.TD;
const AUDIO = window.MTAudio || { unlock() {}, play() {}, event() {}, setSfx() {}, setMusic() {} };
const M = window.MTMeta;
const W = 360, H = 640;
const BTN = {
  summon: { x: 12,  y: 578, w: 158, h: 52 },
  spell:  { x: 176, y: 578, w: 56,  h: 52 },
  ad:     { x: 238, y: 578, w: 60,  h: 52 },
  speed:  { x: 304, y: 578, w: 44,  h: 52 },
};
const R = {
  revive: { x: 50, y: 396, w: 260, h: 48 }, dbl: { x: 50, y: 450, w: 260, h: 48 }, next: { x: 50, y: 392, w: 260, h: 48 },
  retry: { x: 50, y: 506, w: 124, h: 50 }, home: { x: 186, y: 506, w: 124, h: 50 },
  mstory: { x: 40, y: 340, w: 280, h: 48 }, play: { x: 40, y: 392, w: 280, h: 38 }, story: { x: 40, y: 452, w: 280, h: 48 }, inf: { x: 40, y: 504, w: 280, h: 38 },
  ups: { x: 20, y: 558, w: 162, h: 42 }, shop: { x: 188, y: 558, w: 152, h: 42 }, gear: { x: 8, y: 8, w: 40, h: 40 },
  daily: { x: 30, y: 258, w: 300, h: 50 }, back: { x: 100, y: 584, w: 160, h: 44 },
  lvBack: { x: 20, y: 582, w: 140, h: 46 }, lvPlay: { x: 180, y: 582, w: 160, h: 46 },
  payOk: { x: 60, y: 366, w: 110, h: 44 }, payNo: { x: 190, y: 366, w: 110, h: 44 },
};
R.restore = { x: 100, y: 524, w: 160, h: 40 };
R.reroll = { x: 60, y: 536, w: 240, h: 46 };
R.quests = { x: 54, y: 8, w: 40, h: 40 }; R.ach = { x: 100, y: 8, w: 40, h: 40 };
R.offerYes = { x: 50, y: 396, w: 260, h: 46 }; R.offerNo = { x: 110, y: 448, w: 140, h: 36 };
R.qBonus = { x: 246, y: 400, w: 84, h: 44 }; R.qDbl = { x: 40, y: 474, w: 280, h: 48 };
const aCard = i => ({ x: 20, y: 78 + i * 56, w: 320, h: 50 });
const aBtn = i => ({ x: 258, y: 78 + i * 56 + 6, w: 74, h: 38 });
const qCard = i => ({ x: 20, y: 84 + i * 96, w: 320, h: 88 });
const qBtn = i => ({ x: 246, y: 84 + i * 96 + 22, w: 84, h: 44 });
R.pause = { x: 312, y: 44, w: 40, h: 28 };
R.bon = { x: 266, y: 44, w: 40, h: 28 };
const PM = { cont: { x: 70, y: 214, w: 220, h: 44 }, sfx: { x: 66, y: 272, w: 70, h: 38 }, mus: { x: 145, y: 272, w: 70, h: 38 }, vib: { x: 224, y: 272, w: 70, h: 38 }, redo: { x: 70, y: 330, w: 220, h: 44 }, quit: { x: 70, y: 386, w: 220, h: 44 } };
const upRow = i => ({ x: 12, y: 82 + i * 71, w: 336, h: 68 });
const upBuy = i => ({ x: 256, y: 82 + i * 71 + 17, w: 80, h: 34 });
const prodCard = i => ({ x: 20, y: 88 + i * 92, w: 320, h: 86 });
const prodBuy = i => ({ x: 246, y: 88 + i * 92 + 21, w: 84, h: 44 });
const cardRect = i => ({ x: 20, y: 132 + i * 132, w: 320, h: 124 });
const setRow = i => ({ x: 24, y: 110 + i * 64, w: 312, h: 52 });
const nodePos = i => { const row = Math.floor(i / 2), a = i % 2, col = row % 2 === 0 ? a : 1 - a; return { x: col ? 250 : 110, y: 96 + row * 52 }; };

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let scale = 1, dpr = 1;
function resize() {
  scale = Math.min(innerWidth / W, innerHeight / H);
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px';
  cv.width = Math.round(W * scale * dpr); cv.height = Math.round(H * scale * dpr);
}
addEventListener('resize', resize); resize();

/* ---------- Sauvegarde, analytics, état ---------- */
const KEY = 'mt_save1';
function loadRaw() {
  try {
    const r = localStorage.getItem(KEY); if (r) return JSON.parse(r);
    const b = parseInt(localStorage.getItem('mt_best') || '0', 10); if (b) return { best: b };
  } catch (e) {}
  return null;
}
let save = M.sanitize(loadRaw());
function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }
/* Point d'entrée analytics : en vrai, brancher Firebase / GameAnalytics ici. */
function track(name, props) { (window.__mtEvents = window.__mtEvents || []).push({ t: Date.now(), name, props: props || {} }); }
function localDay() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

const MLEVELS = [
  { id: 1, name: 'Le portail brisé', waves: 5, reward: 24, story: 'Les premiers morts rampent hors du sol. Fusionne tes défenseurs et tiens les remparts.' },
  { id: 2, name: 'La garde oubliée', waves: 7, reward: 30, story: 'Les anciens gardes se relèvent, plus nombreux. Chaque fusion compte.' },
  { id: 3, name: 'Les nuits sans lune', waves: 9, reward: 38, story: 'Les spectres glissent à travers la pierre. Garde des mages en réserve.' },
  { id: 4, name: 'Le premier colosse', waves: 11, boss: true, reward: 48, story: 'Un colosse d’os défonce la herse. Abats-le avant qu’il n’atteigne le mur.' },
  { id: 5, name: 'La marée des goules', waves: 13, reward: 56, story: 'Les goules déferlent par vagues entières. Ne laisse aucune colonne sans défense.' },
  { id: 6, name: 'La brume maudite', waves: 15, reward: 66, story: 'Une brume épaisse cache la horde. Fusionne vite : tes héros doivent monter en rang.' },
  { id: 7, name: 'Le siège des cendres', waves: 18, reward: 78, story: 'Les cendres tombent du ciel. Le dernier rempart ne tiendra pas longtemps.' },
  { id: 8, name: 'Le roi des cendres', waves: 22, boss: true, reward: 120, story: 'Le roi des morts mène l’assaut final. Tiens jusqu’à l’aube et le royaume est sauvé.' },
  { id: 9, name: 'La lune de sang', waves: 25, reward: 140, story: 'Le ciel vire au rouge. La horde ne s’arrête plus : fusionne sans relâche.' },
  { id: 10, name: 'Le trône du roi liche', waves: 30, boss: true, bossKind: 'lich', reward: 240, story: 'Le roi liche en personne marche sur ta herse. C’est la dernière bataille.' },
];
let storyMode = 'td', paused = false, selTier = 0, bonView = false;
const DIFFS = [
  { n: 'Normal',    tag: 'Normal',  hp: 1,   rw: 1 },
  { n: 'Difficile', tag: '+60 %',   hp: 1.6, rw: 1.5 },
  { n: 'Cauchemar', tag: '+150 %',  hp: 2.5, rw: 2.2 },
  { n: 'Enfer',     tag: '+300 %',  hp: 4,   rw: 3.2 },
  { n: 'Apocalypse', tag: '+500 %', hp: 6,   rw: 4.5 },
];
const dtKey = L => (storyMode === 'merge' ? 'm' : 't') + L.id;
const dtOf = L => Math.max(save.dt[dtKey(L)] || 0, (SP()[L.id] || 0) > 0 ? 1 : 0);
const tierOK = (L, t) => t === 0 ? unlocked(L.id) : ((SP()[L.id] || 0) > 0 && dtOf(L) >= t);
const tierRect = i => ({ x: 32 + i * 59, y: 540, w: 54, h: 22 });

const SL = () => storyMode === 'merge' ? MLEVELS : LEVELS;
const SP = () => storyMode === 'merge' ? save.mprog : save.prog;
let MAPDATA = { map: buildMap(SPIRAL_PATH), painted: false }, flipCache = {}, mapDone = false, fontsDone = false;
/* Cartes et entrées : chaque niveau a sa carte [numéro, miroir gauche/droite] */
const LMAP = { 1: [1, 0], 2: [2, 0], 3: [3, 0], 4: [4, 0], 5: [5, 0], 6: [6, 0], 7: [7, 0], 8: [8, 0], 9: [9, 0], 10: [0, 0] };
function mapFor(mi, fl) {
  const raw = (MAPS[mi] && MAPS[mi].raw) || MAPS[0].raw;
  if (!raw) return MAPDATA.map;
  const key = mi + ':' + fl; if (flipCache[key]) return flipCache[key];
  const tx = q => [fl ? 360 - q[0] : q[0], q[1]];
  return flipCache[key] = buildMap(raw.path.map(tx), { roadHalf: raw.roadHalf, slotPos: raw.slots.map(tx) });
}

const MAPS = [{ img: 'map1.jpg', json: 'assets/map1.json' }, { img: 'map2.jpg', json: 'assets/map2.json' }, { img: 'map3.jpg', json: 'assets/map3.json' }, { img: 'map4.jpg', json: 'assets/map4.json' }, { img: 'map5.jpg', json: 'assets/map5.json' }, { img: 'map6.jpg', json: 'assets/map6.json' }, { img: 'map7.jpg', json: 'assets/map7.json' }, { img: 'map8.jpg', json: 'assets/map8.json' }, { img: 'map9.jpg', json: 'assets/map9.json' }, { img: 'map10.jpg', json: 'assets/map10.json' }];
function loadMapFile() {
  try {
    Promise.all(MAPS.map(m => fetch(m.json).then(r => r.ok ? r.json() : null).catch(() => null))).then(js => {
      js.forEach((j, i) => { if (j && j.path) MAPS[i].raw = j; });
      const j = MAPS[0].raw;
      if (j) { MAPDATA = { map: buildMap(j.path, { roadHalf: j.roadHalf, slotPos: j.slots }), painted: true, raw: j }; flipCache = {}; }
    }).catch(() => {}).then(() => { mapDone = true; });
  } catch (e) { mapDone = true; }
}
loadMapFile();
try { Promise.all(['500', '600', '700'].map(w => document.fonts.load(w + ' 20px "Fira Sans"'))).catch(() => {}).then(() => { fontsDone = true; }); } catch (e) { fontsDone = true; }

let game = new TDGame({ map: MAPDATA.map });
let scene = 'loading';        // 'loading' | 'menu' | 'story' | 'game' | 'ups' | 'shop' | 'settings'
let speed = 1, drag = null, ad = null, pay = null, settled = false, selLevel = 0, sel = null, banner = null, wipe = 0;
const toasts = [];
let offerPending = false, offer = false;     // offre de bienvenue (une seule fois, après la première victoire)
function noteRare(list, TY) {
  for (const u of list) { if (!u) continue; const T = TY[u.type]; if (T && T.rare && !save.seen[u.type]) { save.seen[u.type] = 1; persist(); if (scene === 'game') banner = { s: T.name, sub: 'Défenseur rare découvert !', t: 3 }; else toast('Défenseur rare : ' + T.name + ' !'); if (save.set.vib) buzz(30); break; } }
}
function toast(s) { toasts.push({ s, t: 2.4 }); if (toasts.length > 2) toasts.shift(); }
const unlocked = id => id === 1 || (SP()[id - 1] || 0) > 0;
function startMerge(L) { if (artPending > 0) { toast('Chargement des illustrations…'); return; } paused = false; if (!L) selTier = 0; CL.start(L); settled = false; ad = null; scene = 'classic'; track('run_start', { mode: 'merge', level: L ? L.id : 0, runs: save.runs, vip: save.vip }); }
function newGame(level) { if (artPending > 0) { toast('Chargement des illustrations…'); return; }
  paused = false;
  if (!level || level.infinite) selTier = 0;
  const ml = MAPS[0].raw ? ((!level || level.infinite) ? [Math.floor(Math.random() * MAPS.length), Math.floor(Math.random() * 2)] : (LMAP[level.id] || [0, 0])) : [0, 0];
  game = new TDGame({ level: level || INFINITE, map: mapFor(ml[0], ml[1]) }); game.mapIdx = ml[0]; game.flip = ml[1]; game.spdMul = Math.max(0.45, Math.min(1.05, game.map.total / 1600)); M.applyMeta(game, save); game.tier = selTier; game.hpMul = DIFFS[selTier].hp;
  settled = false; drag = null; ad = null; sel = null; banner = null; scene = 'game'; speed = 1;
  track('run_start', { level: game.level.id, runs: save.runs, vip: save.vip });
}
/* Missions quotidiennes : on envoie ce qui a été fait depuis le dernier envoi ; offre de bienvenue après la 1re victoire. */
function afterRun(G, won) {
  const d = G._qd = G._qd || { merges: 0, kills: 0, summons: 0 };
  const add = { merges: (G.merges || 0) - d.merges, kills: (G.kills || 0) - d.kills, summons: (G.summons || 0) - d.summons };
  d.merges = G.merges || 0; d.kills = G.kills || 0; d.summons = G.summons || 0;
  M.questProgress(save, localDay(), add, G.wave || 0, !G._qRun); G._qRun = true;
  M.statsAdd(save, add.merges, add.kills);
  if (window.MTPlatform && window.MTPlatform.scheduleReminder) window.MTPlatform.scheduleReminder();
  if (won && !save.starter && !save.seen.offer) offerPending = true;
}
function settle() {      // crédite les Cendres de la partie
  if (scene === 'classic') {
    const g = CL.game; let total;
    if (g.level) {
      const L = g.level;
      const old = save.mprog[L.id] || 0, t = g.tier || 0, k = 'm' + L.id, dk = save.dt[k] || 0;
      const cleared = t === 0 ? old > 0 : dk > t;      // déjà terminé à ce palier : plus de récompense
      if (g._cleared === undefined) g._cleared = cleared;
      if (g.won) {
        if (t === 0) { total = g._cleared ? 10 * Math.max(0, g.stars - old) : L.reward + 10 * g.stars; save.mprog[L.id] = Math.max(old, g.stars); save.dt[k] = Math.max(dk, 1); }
        else { total = g._cleared ? 0 : Math.round(L.reward * DIFFS[t].rw) + 10 * g.stars; save.dt[k] = Math.max(dk, t + 1); }
      } else total = g._cleared ? 0 : Math.floor(g.wave * 1.2 + g.kills / 40);
      if (save.vip) total = Math.round(total * 1.5);
    } else { total = M.cendresFor(g, save); save.best = Math.max(save.best, g.wave); }
    const add = total - (g._paid || 0);
    if (add > 0) { save.cendres += add; g._paid = total; }
    if (!g._counted) { g._counted = true; save.runs++; }
    afterRun(g, !!g.won); persist(); track('run_end', { mode: 'merge', wave: g.wave, kills: g.kills, merges: g.merges, cendres: g._paid }); return;
  }
  const L = game.level; let total;
  if (L.infinite) { total = M.cendresFor(game, save); save.best = Math.max(save.best, game.wave); }
  else {
    const old = save.prog[L.id] || 0, t = game.tier || 0, k = 't' + L.id, dk = save.dt[k] || 0;
    const cleared = t === 0 ? old > 0 : dk > t;      // déjà terminé à ce palier : plus de récompense
    if (game._cleared === undefined) game._cleared = cleared;
    if (game.state === 'win') {
      if (t === 0) { total = game._cleared ? 10 * Math.max(0, game.stars - old) : L.reward + 10 * game.stars; save.prog[L.id] = Math.max(old, game.stars); save.dt[k] = Math.max(dk, 1); }
      else { total = game._cleared ? 0 : Math.round(L.reward * DIFFS[t].rw) + 10 * game.stars; save.dt[k] = Math.max(dk, t + 1); }
      save.infOpen = true;
    } else total = game._cleared ? 0 : Math.floor(game.wave * 1.5 + game.kills / 30);
  }
  if (save.vip) total = Math.round(total * 1.5);
  const add = total - (game._paid || 0);
  if (add > 0) { save.cendres += add; game._paid = total; }
  if (!game._counted) { game._counted = true; save.runs++; }
  afterRun(game, game.state === 'win'); persist();
  track('run_end', { level: L.id, state: game.state, wave: game.wave, kills: game.kills, merges: game.merges, cendres: game._paid });
}
function startAd(kind) {
  track('ad_start', { kind });
  const P = window.MTPlatform;
  if (P && P.isNative) {                       // vraie pub AdMob (Pass Seigneur : récompense directe)
    if (save.vip) { grantAd(kind); return; }
    ad = { kind, t: 0, pending: true };
    P.showRewarded().then(ok => { ad = null; if (ok) grantAd(kind); else toast('Pub indisponible, réessaie plus tard'); })
      .catch(() => { ad = null; toast('Pub indisponible, réessaie plus tard'); });
    return;
  }
  ad = { kind, t: save.vip ? 0.4 : 3 };       // version web : pub simulée
}
function grantAd(k) {
  track('ad_reward', { kind: k });
  const G = scene === 'classic' ? CL.game : game;
  if (k === 'champion') G.adReward();
  else if (k === 'revive') { if (G.revive()) settled = false; }
  else if (k === 'reroll') { G.reroll(); }
  else if (k === 'questx2') { const r = M.questDouble(save, localDay()); if (r) { persist(); toast('+' + r + ' 🔥 Cendres !'); } }
  else if (k === 'double') { if (!G._doubled) { G._doubled = true; save.cendres += G._paid; G._paid *= 2; persist(); } }
  buzz(20);
}
function finishAd() { const k = ad.kind; ad = null; grantAd(k); }


/* ---------- Illustrations peintes (facultatives : le jeu garde un décor de secours) ---------- */
const art = {};
let artPending = 0, artTotal = 0, loadT = 0;
function loadArt(name, tries) {
  tries = tries || 0; if (!tries) { artPending++; artTotal++; }
  const im = new Image();
  im.onload = () => { art[name] = im; artPending--; };
  im.onerror = () => { if (tries < 4) setTimeout(() => loadArt(name, tries + 1), 600 * (tries + 1)); else artPending--; };
  im.src = 'assets/' + name + (tries ? '?r=' + tries + Date.now() % 1000 : '');
}
['menu.jpg', 'battle.jpg', 'map1.jpg', 'map2.jpg', 'map3.jpg', 'map4.jpg', 'map5.jpg', 'map6.jpg', 'map7.jpg', 'map8.jpg', 'map9.jpg', 'map10.jpg', 'zombie.png', 'zombie_walk.png', 'imp.png', 'imp_walk.png', 'dwolf.png', 'dwolf_walk.png', 'spider.png', 'spider_walk.png', 'gargoyle.png', 'gargoyle_walk.png', 'orc.png', 'orc_walk.png', 'cultist.png', 'cultist_walk.png', 'vampire.png', 'vampire_walk.png', 'armor.png', 'armor_walk.png', 'golem.png', 'golem_walk.png', 'lich.png', 'lich_walk.png', 'ar_gold.png', 'ar_glow.png', 'ar_red.png', 'warlord_walk.png', 'warlord.png', 'paladin1.png', 'paladin2.png', 'paladin3.png', 'paladin4.png', 'cadre.png', 'logo.png', 'tt_aventure.png', 'tt_histoire.png', 'tt_invoquer.png', 'tt_ameliorations.png', 'tt_boutique.png', 'tt_pause.png', 'tt_victoire.png', 'tt_defaite.png', 'fxs_gold.png', 'fxs_heal.png', 'fxs_hit.png', 'fxs_ice.png', 'fxs_holy.png', 'fxs_magic.png', 'archer1.png', 'archer2.png', 'archer3.png', 'archer4.png', 'mage1.png', 'mage2.png', 'mage3.png', 'mage4.png', 'lance1.png', 'lance2.png', 'lance3.png', 'lance4.png', 'fx_arrow1.png', 'fx_arrow2.png', 'fx_arrowhit.png', 'fx_orb1.png', 'fx_orb2.png', 'fx_orbhit.png', 'fx_slash1.png', 'fx_slash2.png', 'fx_slashhit.png', 'ui_btn.png', 'ui_panel.png', 'ic_wall.png', 'ic_bag.png', 'ic_forge.png', 'ic_bolt.png', 'ic_clover.png', 'ic_shield.png', 'ic_gift.png', 'ic_tv.png', 'ic_skull.png', 'ic_crown.png', 'ic_dragon.png', 'ic_chest.png', 'ui_square.png', 'ui_coin.png', 'ui_flame.png', 'skeleton.png', 'rat.png', 'knight.png', 'bat.png', 'shaman.png', 'necro.png', 'skel_walk.png', 'ghoul_walk.png', 'wraith_walk.png', 'dragon_walk.png', 'rat_walk.png', 'pyro1.png', 'pyro2.png', 'pyro3.png', 'pyro4.png', 'cryo1.png', 'cryo2.png', 'cryo3.png', 'cryo4.png', 'fx_fire1.png', 'fx_fire2.png', 'fx_firehit.png', 'fx_ice1.png', 'fx_ice2.png', 'fx_icehit.png', 'knight_walk.png', 'bat_walk.png', 'shaman_walk.png', 'necro_walk.png', 'lv_gold.png', 'lv_bronze.png', 'lv_lock.png', 'star_on.png', 'star_off.png', 'badge.png', 'boss_icon.png', 'fond.jpg', 'g_gear.png', 'g_arrow.png', 'g_sound.png', 'g_music.png', 'g_vib.png', 'g_book.png', 'g_trash.png', 'socle1.png', 'socle2.png', 'socle3.png', 'ghoul.png', 'wraith.png', 'boss.png'].forEach(n => loadArt(n));

function drawSprite(im, cx, cy, h) { const w = im.width * h / im.height; ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); }
function coverImage(im, x, y, w, h) {
  const k = Math.max(w / im.width, h / im.height), dw = im.width * k, dh = im.height * k;
  ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/* ---------- Utilitaires de dessin ---------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
/* ---------- Texte net : police lisible, contour sombre, icônes peintes ---------- */
const CFONT = '"Fira Sans", "Segoe UI", Roboto, Arial, sans-serif';
const ksz = size => size < 22 ? Math.max(12, size * 1.2) : size;
const cfont = (size, weight) => (weight || 600) + ' ' + size + 'px ' + CFONT;
function readable(c) {                      // éclaircit les couleurs trop sombres pour un fond foncé
  const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return c || '#f3e6c8';
  const n = parseInt(m[1], 16); let R = n >> 16, G = (n >> 8) & 255, B = n & 255;
  const lum = (0.3 * R + 0.59 * G + 0.11 * B) / 255; if (lum >= 0.6) return c;
  const t = 0.62 * (0.6 - lum) / 0.6 + 0.2; R += (243 - R) * t; G += (230 - G) * t; B += (200 - B) * t;
  return 'rgb(' + (R | 0) + ',' + (G | 0) + ',' + (B | 0) + ')';
}
function tw(s, size, weight) {
  size = ksz(size); ctx.font = cfont(size, weight);
  if (!ICON_RE.test(s)) return ctx.measureText(s).width;
  return s.split(ICON_RE).filter(p => p !== '').reduce((a, p) => a + (ICONS[p] && art[ICONS[p]] ? art[ICONS[p]].width * size * 1.25 / art[ICONS[p]].height + 2 : ctx.measureText(p).width), 0);
}
const ICONS = { '🔥': 'ui_flame.png', '🪙': 'ui_coin.png', '🏰': 'ic_wall.png', '💰': 'ic_bag.png', '⚒️': 'ic_forge.png', '⚡': 'ic_bolt.png', '🍀': 'ic_clover.png', '🛡️': 'ic_shield.png',
  '🎁': 'ic_gift.png', '📺': 'ic_tv.png', '💀': 'ic_skull.png', '👑': 'ic_crown.png', '🐉': 'ic_dragon.png', '🧰': 'ic_chest.png' };
const ICON_RE = new RegExp('(' + Object.keys(ICONS).join('|') + ')', 'u');
function text(s, x, y, size, color, align, weight) {
  size = ksz(size); s = String(s); color = readable(color); align = align || 'center';
  ctx.font = cfont(size, weight); ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.2, size * 0.2); ctx.strokeStyle = 'rgba(8,5,12,0.92)'; ctx.fillStyle = color;
  const draw = (t, cx) => { ctx.textAlign = 'left'; ctx.strokeText(t, cx, y); ctx.fillText(t, cx, y); };
  if (ICON_RE.test(s) && art['ui_flame.png'] && art['ui_coin.png']) {      // icônes peintes à la place des émojis
    const parts = s.split(ICON_RE).filter(p => p !== ''), ih = size * 1.25;
    const wid = parts.map(p => ICONS[p] && art[ICONS[p]] ? art[ICONS[p]].width * ih / art[ICONS[p]].height + 2 : ctx.measureText(p).width);
    const tot = wid.reduce((a, b) => a + b, 0); let cx = align === 'right' ? x - tot : align === 'left' ? x : x - tot / 2;
    parts.forEach((p, i) => { if (ICONS[p] && art[ICONS[p]]) ctx.drawImage(art[ICONS[p]], cx + 1, y - ih / 2, wid[i] - 2, ih); else draw(p, cx); cx += wid[i]; });
    return;
  }
  const w = ctx.measureText(s).width; draw(s, align === 'right' ? x - w : align === 'left' ? x : x - w / 2);
}
function emoji(s, x, y, size, native) {
  if (!native && ICONS[s] && art[ICONS[s]]) { const im = art[ICONS[s]], h = size * 1.15, w = im.width * h / im.height; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); return; }
  ctx.font = size + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(s, x, y);
}
/* ---------- Habillage peint de l'interface (9-tranches, avec repli si l'image manque) ---------- */
const uiCache = {};
function nine(im, x, y, w, h, sc, dc, tint) {          // sc = bord source (px), dc = bord affiché
  const key = [im.src, w, h, tint].join('|'); let cv = uiCache[key];
  if (!cv) {
    const k = 2; cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k;
    const g = cv.getContext('2d'), X = [0, dc * k, w * k - dc * k, w * k], Y = [0, dc * k, h * k - dc * k, h * k];
    const SX = [0, sc, im.width - sc, im.width], SY = [0, sc, im.height - sc, im.height];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.drawImage(im, SX[i], SY[j], SX[i + 1] - SX[i], SY[j + 1] - SY[j], X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j]);
    if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, cv.width, cv.height); }
    uiCache[key] = cv;
  }
  ctx.drawImage(cv, x, y, w, h);
}

function cframe(x, y, w, h, tint) {
  const im = art['cadre.png']; if (!im) { plate(x, y, w, h, tint); return; }
  nine(im, x, y, w, h, 62, 13, null);
  if (tint) { ctx.save(); ctx.fillStyle = tint; ctx.fillRect(x + 8, y + 8, w - 16, h - 16); ctx.restore(); }
}
function iconText(icon, s, x, y, size, color, align) {
  const im = art[icon]; if (!im) return false;
  ctx.font = cfont(size, 700); const tww = tw(s, size), ih = size + 6, iw = im.width * ih / im.height;
  const left = align === 'right' ? x - tww - iw - 5 : x;
  ctx.drawImage(im, left, y - ih / 2, iw, ih); text(s, left + iw + 5, y, size, color, 'left', '700'); return true;
}
function panel(x, y, w, h, tint) {
  const im = art['ui_panel.png'];
  if (im) nine(im, x, y, w, h, 80, Math.min(30, h * 0.3, w * 0.3), tint);
  else { rr(x, y, w, h, 14); ctx.fillStyle = '#1d1626'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c9a15a'; ctx.stroke(); }
}
function plate(x, y, w, h, tint) {
  const im = art['ui_btn.png'];
  if (im) nine(im, x, y, w, h, 70, Math.min(h * 0.45, 26), tint);
  else { rr(x, y, w, h, 10); ctx.fillStyle = tint || '#241d2b'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#c9a15a'; ctx.stroke(); }
}
const TTN = { 'Aventure': 'tt_aventure.png', 'Histoire': 'tt_histoire.png', 'Invoquer': 'tt_invoquer.png', 'Améliorations': 'tt_ameliorations.png', 'Boutique': 'tt_boutique.png', 'Pause': 'tt_pause.png', 'Victoire !': 'tt_victoire.png', 'Défaite': 'tt_defaite.png' };
/* Titres peints (illustration gothique) ; renvoie false si l'image n'est pas encore chargée */
const TTBODY = { 'Aventure': 70, 'Histoire': 70, 'Invoquer': 68, 'Améliorations': 68, 'Boutique': 48, 'Retour': 49, 'Jouer': 49, 'Pause': 48 };   // hauteur du corps des lettres (pour égaliser les tailles)
function paintTitle(label, cx, cy, h, maxW, maxH) {
  const im = TTN[label] && art[TTN[label]]; if (!im) return false;
  let hh = h * (TTBODY[label] ? Math.min(1.08, 69 / TTBODY[label]) : 1); if (maxH && hh > maxH) hh = maxH;
  let w = im.width * hh / im.height; if (maxW && w > maxW) { hh *= maxW / w; w = maxW; }
  ctx.drawImage(im, cx - w / 2, cy - hh / 2, w, hh); return true;
}
function header(title) { plate(8, 8, 190, 40, 'rgba(20,12,28,0.55)'); if (!paintTitle(title, 103, 28.5, 28, 170, 38)) text(title, 103, 28.5, 18, '#f3e6c8', 'center', '700'); }
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
/* Pictos dorés (engrenage, son, musique…) dessinés au même style que l'interface */
function glyph(kind, cx, cy, sz, on) {
  const GI = { gear: 'g_gear.png', arrow: 'g_arrow.png', sound: 'g_sound.png', note: 'g_music.png', vib: 'g_vib.png', book: 'g_book.png', trash: 'g_trash.png' }[kind], gim = GI && art[GI];
  if (gim) {
    const k = sz * 1.15 / Math.max(gim.width, gim.height), w = gim.width * k, h = gim.height * k;
    ctx.save(); if (on === false) { ctx.globalAlpha *= 0.4; ctx.filter = 'grayscale(0.8)'; }
    ctx.drawImage(gim, cx - w / 2, cy - h / 2, w, h); ctx.restore();
    if (on === false) { ctx.save(); ctx.strokeStyle = '#e06a6a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - w / 2 + 2, cy + h / 2 - 2); ctx.lineTo(cx + w / 2 - 2, cy - h / 2 + 2); ctx.stroke(); ctx.restore(); }
    return;
  }
  ctx.save(); ctx.translate(cx, cy); const k = sz / 20; ctx.scale(k, k);
  const g = ctx.createLinearGradient(0, -10, 0, 10); g.addColorStop(0, on === false ? '#8a8190' : '#fff0b8'); g.addColorStop(0.55, on === false ? '#6c6475' : '#e6c36e'); g.addColorStop(1, on === false ? '#4d4655' : '#a8742a');
  ctx.fillStyle = g; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const fs = () => { ctx.fill(); ctx.stroke(); };
  if (kind === 'gear') {
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, a2 = a + Math.PI / 8; const r1 = 10, r2 = 7.4;
      ctx.lineTo(Math.cos(a - 0.2) * r2, Math.sin(a - 0.2) * r2); ctx.lineTo(Math.cos(a - 0.12) * r1, Math.sin(a - 0.12) * r1); ctx.lineTo(Math.cos(a + 0.12) * r1, Math.sin(a + 0.12) * r1); ctx.lineTo(Math.cos(a + 0.2) * r2, Math.sin(a + 0.2) * r2); }
    ctx.closePath(); fs(); ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 6.2832); ctx.fillStyle = '#1a1020'; ctx.fill();
  } else if (kind === 'sound') {
    ctx.beginPath(); ctx.moveTo(-9, -3.5); ctx.lineTo(-4, -3.5); ctx.lineTo(1, -8); ctx.lineTo(1, 8); ctx.lineTo(-4, 3.5); ctx.lineTo(-9, 3.5); ctx.closePath(); fs();
    if (on !== false) { ctx.lineWidth = 1.8; ctx.strokeStyle = '#e6c36e'; ctx.beginPath(); ctx.arc(1, 0, 5, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(1, 0, 9, -0.9, 0.9); ctx.stroke(); }
    else { ctx.strokeStyle = '#d96a6a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(5, -4); ctx.lineTo(10, 4); ctx.moveTo(10, -4); ctx.lineTo(5, 4); ctx.stroke(); }
  } else if (kind === 'note') {
    ctx.beginPath(); ctx.ellipse(-4, 6, 4.2, 3.2, -0.4, 0, 6.2832); fs(); ctx.beginPath(); ctx.ellipse(6, 4, 4.2, 3.2, -0.4, 0, 6.2832); fs();
    ctx.beginPath(); ctx.moveTo(-1, 5.5); ctx.lineTo(-1, -8); ctx.lineTo(9, -10); ctx.lineTo(9, 3.5); ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1.6;
    if (on === false) { ctx.strokeStyle = '#d96a6a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 10); ctx.lineTo(10, -10); ctx.stroke(); }
  } else if (kind === 'vib') {
    rrect(-4.5, -8, 9, 16, 2.5); fs(); ctx.beginPath(); ctx.arc(0, 5, 1.1, 0, 6.2832); ctx.fillStyle = '#1a1020'; ctx.fill();
    if (on !== false) { ctx.strokeStyle = '#e6c36e'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-10, 0); ctx.lineTo(-8, 4); ctx.moveTo(8, -4); ctx.lineTo(10, 0); ctx.lineTo(8, 4); ctx.stroke(); }
  } else if (kind === 'book') {
    ctx.beginPath(); ctx.moveTo(-10, -6); ctx.quadraticCurveTo(-4, -9, 0, -5); ctx.quadraticCurveTo(4, -9, 10, -6); ctx.lineTo(10, 7); ctx.quadraticCurveTo(4, 4, 0, 8); ctx.quadraticCurveTo(-4, 4, -10, 7); ctx.closePath(); fs();
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 8); ctx.stroke();
  } else if (kind === 'trash') {
    ctx.fillStyle = '#d96a6a'; rrect(-6, -4, 12, 14, 2); fs(); ctx.fillStyle = '#e8a0a0'; rrect(-8, -8, 16, 3.5, 1.5); fs(); ctx.beginPath(); ctx.moveTo(-2.5, -8); ctx.lineTo(-2.5, -10); ctx.lineTo(2.5, -10); ctx.lineTo(2.5, -8); ctx.stroke();
  } else if (kind === 'arrow') {
    ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(8, 0); ctx.lineTo(-7, 8); ctx.lineTo(-3.5, 0); ctx.closePath(); fs();
  }
  ctx.restore();
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function button(rect, label, sub, enabled, accent) {
  const bi = art['ui_btn.png'];
  if (bi) { const tint = enabled ? (accent || '#5a2b2b') + 'a0' : 'rgba(20,16,26,0.8)'; nine(bi, rect.x, rect.y, rect.w, rect.h, 70, Math.min(rect.h * 0.45, 26), tint); }
  else {
  rr(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = enabled ? (accent || '#5a2b2b') : '#241d2b'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = enabled ? '#c9a15a' : '#3a3244'; ctx.stroke(); }
  const a = enabled ? 1 : 0.45;
  ctx.globalAlpha = a;
  if (sub) { if (!paintTitle(label, rect.x + rect.w / 2, rect.y + rect.h / 2 - 9, 24, rect.w - 40, 30)) text(label, rect.x + rect.w / 2, rect.y + rect.h / 2 - 9, Math.min(15, 15 * (rect.w - 12) / (tw(label, 15) + 18)), '#f3e6c8'); let ss = 13; const sw = tw(sub, 13); if (sw > rect.w - 14) ss = Math.max(7, 12 * (rect.w - 16) / sw); text(sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 11, ss, '#e6c36e', 'center', '500'); }
  else if (label === '⚙') glyph('gear', rect.x + rect.w / 2, rect.y + rect.h / 2, Math.min(26, rect.h * 0.55));
  else if (label.endsWith(' ▶')) { const l = label.slice(0, -2), tww = tw(l, 15); text(l, rect.x + rect.w / 2 - 10, rect.y + rect.h / 2, 15, '#f3e6c8'); glyph('arrow', rect.x + rect.w / 2 - 10 + tww / 2 + 12, rect.y + rect.h / 2, 15); }
  else if (/^(Retour|Jouer|Rejouer)$/.test(label)) text(label, rect.x + rect.w / 2, rect.y + rect.h / 2, 19, '#f3e6c8', 'center', '700');
  else if (!paintTitle(label, rect.x + rect.w / 2, rect.y + rect.h / 2, Math.min(28, rect.h * 0.74), rect.w - 14, rect.h * 0.92)) text(label, rect.x + rect.w / 2, rect.y + rect.h / 2, 15, '#f3e6c8');
  ctx.globalAlpha = 1;
}

/* ---------- Carte : décor, chemin, emplacements ---------- */
const tintCache = {};
function tinted(name, tint) {
  const im = art[name]; if (!im) return null; if (!tint) return im;
  const key = name + tint; if (tintCache[key]) return tintCache[key];
  const c = document.createElement('canvas'), k = Math.min(1, 200 / im.height); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.globalAlpha = 0.5; g.fillRect(0, 0, c.width, c.height);
  tintCache[key] = c; return c;
}
/* Flèches animées le long de la route + marqueur d'entrée des monstres */
function drawPathArrows() {
  const m = game.map, t = performance.now() / 1000, gap = 44, off = (t * 26) % gap;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let d = off; d < m.total - 30; d += gap) {
    const p = m.at(d); if (p.x < 8 || p.x > W - 8 || p.y < 30 || p.y > H - 56) continue;
    const a = Math.min(1, d / 50, (m.total - d) / 80) * (0.5 + 0.3 * Math.sin(t * 3 - d * 0.045));
    if (a <= 0.02) continue;
    const big = Math.round(d / gap + (t * 26 / gap)) % 3 === 0, im = art[big ? 'ar_glow.png' : 'ar_gold.png'];
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang + 1.5708);
    if (im) { const w = big ? 31.5 : 21, h = w * im.height / im.width; ctx.globalAlpha = Math.min(1, a * 1.5) * (big ? 0.8 : 1); ctx.drawImage(im, -w / 2, -h / 2, w, h); }
    else { ctx.rotate(-1.5708); ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(3, 0); ctx.lineTo(-4, 6); ctx.strokeStyle = 'rgba(255,214,120,' + a + ')'; ctx.lineWidth = 2.8; ctx.stroke(); }
    ctx.restore();
  }
  let d0 = 0; for (; d0 < m.total; d0 += 6) { const q = m.at(d0); if (q.x > 14 && q.x < W - 14 && q.y > 68 && q.y < H - 60) break; }
  const q = m.at(d0), pl = 0.5 + 0.5 * Math.sin(t * 4);
  ctx.translate(q.x, q.y); ctx.rotate(q.ang);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26 + pl * 6); g.addColorStop(0, 'rgba(255,60,40,0.55)'); g.addColorStop(1, 'rgba(255,60,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 26 + pl * 6, 0, 6.2832); ctx.fill();
  const ri = art['ar_red.png']; if (ri) { ctx.rotate(1.5708); const w = 40 + pl * 5, h = w * ri.height / ri.width; ctx.drawImage(ri, -w / 2, -h / 2, w, h); }
  else { for (let k = 0; k < 2; k++) { const x = -8 + k * 9 + pl * 3; ctx.beginPath(); ctx.moveTo(x - 4, -8); ctx.lineTo(x + 5, 0); ctx.lineTo(x - 4, 8); ctx.strokeStyle = 'rgba(255,60,40,0.9)'; ctx.lineWidth = 3; ctx.stroke(); } }
  ctx.restore();
}
function drawDecor() {
  const m = game.map;
  const mimg = art[(MAPS[game.mapIdx || 0] || MAPS[0]).img] || art['map1.jpg'];
  if (mimg && MAPDATA.painted) {
    const fl = game.flip || 0; ctx.save(); if (fl) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    coverImage(mimg, 0, 0, W, H); ctx.restore(); drawPathArrows(); return;
  }
  if (art['battle.jpg']) { coverImage(art['battle.jpg'], 0, 0, W, H); ctx.fillStyle = 'rgba(8,6,12,0.55)'; ctx.fillRect(0, 0, W, H); }
  else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#10161a'); g.addColorStop(1, '#0a1014'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const poly = () => { ctx.beginPath(); m.path.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); };
  poly(); ctx.strokeStyle = '#1a171e'; ctx.lineWidth = m.roadHalf * 2 + 10; ctx.stroke();
  poly(); ctx.strokeStyle = '#6d6a74'; ctx.lineWidth = m.roadHalf * 2; ctx.stroke();
  poly(); ctx.strokeStyle = 'rgba(190,185,200,0.25)'; ctx.lineWidth = m.roadHalf * 1.1; ctx.stroke();
  ctx.restore();
  const e = m.end; if (art['ic_wall.png']) drawSprite(art['ic_wall.png'], e[0], e[1], 54);
  drawPathArrows();
}
function slotPos(i) { return game.map.slots[i]; }
function slotAt(p, rad) {
  let best = -1, bd = rad || 30;
  game.map.slots.forEach((s, i) => { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = i; } });
  return best;
}

/* ---------- Évolution : chaque fusion fait monter le rang ----------
   1-2 Recrue · 3-4 Vétéran (argent) · 5-6 Élite (or) · 7 Héros (flammes) · 8 Légende (runes + couronne) */
const TIERS = [null, { n: 0 }, { n: 0 }, { n: 1, c: '#cfd8e6' }, { n: 1, c: '#cfd8e6' }, { n: 2, c: '#f0c35a' }, { n: 2, c: '#f0c35a' }, { n: 3, c: '#ff8a3d' }, { n: 4, c: '#ffe27a' }];
function groundAura(T, lvl, t) {
  const k = 0.9 + Math.min(lvl, 8) * 0.075, pul = 0.72 + 0.28 * Math.sin(t * 3 + lvl);
  ctx.save(); ctx.translate(0, 13); ctx.scale(1, 0.42);
  const R = 40 * k, g = ctx.createRadialGradient(0, 0, 3, 0, 0, R);
  g.addColorStop(0, T.color + 'dd'); g.addColorStop(0.55, T.color + '66'); g.addColorStop(1, T.color + '00');
  ctx.globalAlpha = pul; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = 0.9; ctx.shadowColor = T.color; ctx.shadowBlur = 10 + lvl; ctx.strokeStyle = T.color; ctx.lineWidth = 3.2 + lvl * 0.2;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.68, 0, 6.2832); ctx.stroke(); ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.65; ctx.lineWidth = 2; ctx.setLineDash([10, 9]); ctx.rotate(t * 0.9);
  ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawAura(tier, T, t, lvl) {
  if (!tier.n) return;
  const r = 24 + tier.n * 4 + (lvl % 2) * 2, pul = 0.75 + 0.25 * Math.sin(t * 3);
  const g = ctx.createRadialGradient(0, 2, 4, 0, 2, r + 10);
  g.addColorStop(0, T.color + (['', '66', '99', 'cc', 'ee'][tier.n])); g.addColorStop(0.6, T.color + (['', '22', '33', '55', '66'][tier.n])); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = pul; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 2, r + 10, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1;
  if (tier.n >= 2) {
    const n = tier.n >= 3 ? 7 : 4;
    for (let i = 0; i < n; i++) { const ph = (t * 0.55 + i / n) % 1, px = Math.sin(i * 12.9 + t) * 20, py = 22 - ph * 54; ctx.globalAlpha = (1 - ph) * 0.9; ctx.fillStyle = T.color; ctx.fillRect(px - 1, py, 2, 2); }
    ctx.globalAlpha = 1;
  }
  if (tier.n === 4) { ctx.save(); ctx.rotate(t * 0.8); ctx.strokeStyle = T.color; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(0, 2, r + 3, 0, 6.2832); ctx.stroke(); ctx.restore(); ctx.setLineDash([]); }
}
function drawUnit(u, cx, cy, lift) {
  const T = TCFG.TYPES[u.type], s = 1 + u.kick * 1.4 + (lift ? 0.12 : 0), t = performance.now() / 1000;
  const tier = TIERS[u.lvl] || TIERS[1], rank = Math.ceil(u.lvl / 2), spr = art[u.type + rank + '.png'] || art[u.type + '1.png'];
  const now = performance.now();
  if (u._rk !== undefined && u._rk !== rank) u._ft = now;
  u._rk = rank;
  const ev = u._ft ? Math.max(0, 1 - (now - u._ft) / 700) : 0;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  groundAura(T, u.lvl, t);
  drawAura(tier, T, t, u.lvl);
  if (spr) {
    ctx.save(); ctx.shadowColor = T.color; ctx.shadowBlur = u.lvl >= 3 ? 5 + u.lvl * 2 : 0;
    const bob = (tier.n >= 3 ? Math.sin(t * 2.4) * 1.2 : 0) + Math.sin(t * 1.8 + u.id) * 0.8, h = 50 + u.lvl * 1.3;
    // 2.5D : le défenseur se tourne vers sa cible (flip progressif), recule au tir et se penche selon la direction
    const want = u.ang !== undefined && Math.cos(u.ang) < -0.05 ? -1 : 1;
    if (u._f === undefined) u._f = want;
    const dtf = Math.min(0.1, (now - (u._tf || now)) / 1000); u._tf = now;
    u._f += Math.max(-1, Math.min(1, (want - u._f))) * Math.min(1, dtf * 14);
    const rec = u.kick > 0 ? Math.min(1, u.kick / 0.12) : 0, ang = u.ang || 0;
    const sx = Math.abs(u._f) < 0.12 ? 0.12 * Math.sign(u._f || 1) : u._f;     // traversée du demi-tour : le perso se « retourne »
    ctx.save(); ctx.translate(-Math.cos(ang) * rec * 4, 10 + bob - Math.sin(ang) * rec * 2);
    ctx.rotate(Math.cos(ang) * rec * 0.06 * Math.sign(u._f || 1)); ctx.scale(sx, 1 + 0.05 * Math.sin(ang) - rec * 0.04);
    drawSprite(spr, 0, -h / 2, h);
    if (ev > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ev * 0.9; drawSprite(spr, 0, -h / 2, h); }
    ctx.restore();
    ctx.restore();
    if (ev > 0) { ctx.save(); ctx.globalAlpha = ev; ctx.strokeStyle = T.color; ctx.lineWidth = 3 * ev + 1; ctx.beginPath(); ctx.arc(0, -4, 10 + (1 - ev) * 34, 0, 6.2832); ctx.stroke(); ctx.restore(); }
  }
  const stars = Math.min(u.lvl - 1, 7);
  for (let i = 0; i < stars; i++) { ctx.fillStyle = T.color; ctx.beginPath(); ctx.arc(-17 + i * 5.2, -41, 1.9, 0, 6.2832); ctx.fill(); }
  if (u.lvl === 8) emoji('👑', 0, -48, 14, true);
  ctx.beginPath(); ctx.arc(17, 13, 9, 0, 6.2832); ctx.fillStyle = '#0d0a12'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = T.color; ctx.stroke();
  text(String(u.lvl), 17, 13.5, 11, '#fff', 'center', '700');
  ctx.restore();
}
function rangeRing(u, x, y, merge) {
  const R0 = game.rangeOf(u), col = TCFG.TYPES[u.type].color;
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, R0, 0, 6.2832);
  ctx.fillStyle = col + '18'; ctx.fill(); ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = col + 'aa'; ctx.stroke(); ctx.restore();
}
function socleAt(img, x, y, w, a) {
  const h = w * img.height / img.width;
  ctx.globalAlpha = a; ctx.drawImage(img, x - w / 2, y + 11 - h * 0.38, w, h); ctx.globalAlpha = 1;
}
function drawSlots() {
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 260), dragU = drag ? game.units[drag.i] : null;
  const over = drag ? slotAt(drag, 34) : -1;
  const S1 = art['socle1.png'], S2 = art['socle2.png'], S3 = art['socle3.png'];
  game.map.slots.forEach((s, i) => {
    const u = game.units[i];
    const pair = u && !drag && game.units.some((o, j) => j !== i && game.canMerge(u, o));
    const target = dragU && over === i && i !== drag.i;
    if (S1) {
      socleAt(S1, s.x, s.y, 50, 1);
      if (pair && S2) socleAt(S2, s.x, s.y, 50, 0.35 + 0.65 * pulse);
      if (target) {
        if (game.canMerge(dragU, u) && S3) socleAt(S3, s.x, s.y, 54, 1);
        else { ctx.beginPath(); ctx.ellipse(s.x, s.y + 12, 29, 14, 0, 0, 6.2832); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.5; ctx.stroke(); }
      }
      return;
    }
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 12, 25, 11, 0, 0, 6.2832);
    ctx.fillStyle = 'rgba(12,9,18,0.62)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(201,161,90,0.55)'; ctx.stroke();
    if (pair) { ctx.beginPath(); ctx.ellipse(s.x, s.y + 12, 28, 13, 0, 0, 6.2832); ctx.strokeStyle = 'rgba(230,195,110,' + (0.25 + 0.5 * pulse) + ')'; ctx.lineWidth = 2; ctx.stroke(); }
    if (target) { ctx.beginPath(); ctx.ellipse(s.x, s.y + 12, 29, 14, 0, 0, 6.2832); ctx.strokeStyle = game.canMerge(dragU, u) ? '#7ee081' : 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.stroke(); }
  });
}
function drawUnits() {
  if (sel && game.units[sel.i]) { const s = slotPos(sel.i); rangeRing(game.units[sel.i], s.x, s.y); }
  const order = game.map.slots.map((s, i) => i).sort((a, b) => game.map.slots[a].y - game.map.slots[b].y);
  for (const i of order) { const u = game.units[i]; if (!u || (drag && drag.i === i)) continue; const s = slotPos(i); drawUnit(u, s.x, s.y, false); }
  if (drag && game.units[drag.i]) { const u = game.units[drag.i], over = slotAt(drag, 34), c = over >= 0 ? slotPos(over) : drag; rangeRing(u, c.x, c.y); drawUnit(u, drag.x, drag.y - 14, true); }
}

/* ---------- Ennemis ---------- */
const ANIM = { skeleton: { img: 'skel_walk.png', n: 6, step: 6 }, ghoul: { img: 'ghoul_walk.png', n: 6, step: 7 }, wraith: { img: 'wraith_walk.png', n: 6, step: 8 }, boss: { img: 'dragon_walk.png', n: 6, step: 10 }, warlord: { img: 'warlord_walk.png', n: 4, step: 10 }, rat: { img: 'rat_walk.png', n: 6, step: 5 }, knight: { img: 'knight_walk.png', n: 6, step: 8 }, bat: { img: 'bat_walk.png', n: 6, step: 5 }, shaman: { img: 'shaman_walk.png', n: 6, step: 7 }, necro: { img: 'necro_walk.png', n: 6, step: 8 }, zombie: { img: 'zombie_walk.png', n: 4, step: 9 }, imp: { img: 'imp_walk.png', n: 4, step: 5 }, dwolf: { img: 'dwolf_walk.png', n: 4, step: 6 }, spider: { img: 'spider_walk.png', n: 4, step: 6 }, gargoyle: { img: 'gargoyle_walk.png', n: 4, step: 7 }, orc: { img: 'orc_walk.png', n: 4, step: 9 }, cultist: { img: 'cultist_walk.png', n: 4, step: 8 }, vampire: { img: 'vampire_walk.png', n: 4, step: 8 }, armor: { img: 'armor_walk.png', n: 4, step: 9 }, golem: { img: 'golem_walk.png', n: 4, step: 10 }, lich: { img: 'lich_walk.png', n: 4, step: 10 } };
function drawEnemies() {
  const t = performance.now() / 1000;
  const list = game.enemies.filter(e => e.d > 0).map(e => ({ e, p: game.pos(e) })).sort((a, b) => a.p.y - b.p.y);
  for (const { e, p } of list) {
    const K = TCFG.KINDS[e.kind], size = K.size * (e.big > 1 ? 1.25 : 1), im = tinted(K.sprite + '.png', K.tint);
    // Vraie animation image par image (cf. ANIM) ; échelle selon la profondeur (plus grand en bas de l'écran).
    const persp = 0.86 + 0.28 * (p.y / H), sz = size * persp, lift = K.fly ? 14 : 0;
    const dirx = e.fly || K.fly ? Math.cos(Math.atan2(game.map.end[1] - game.map.start[1], game.map.end[0] - game.map.start[0])) : Math.cos(game.map.at(e.d).ang);
    const want = dirx < -0.05 ? -1 : 1;
    if (e._f === undefined) e._f = want;
    const dtf = Math.min(0.1, (performance.now() - (e._tf || performance.now())) / 1000); e._tf = performance.now();
    e._f += (want - e._f) * Math.min(1, dtf * 9);
    const fx0 = Math.abs(e._f) < 0.15 ? 0.15 * Math.sign(e._f || 1) : e._f;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, sz * 0.28, sz * 0.1, 0, 0, 6.2832); ctx.globalAlpha = 0.38; ctx.fillStyle = '#000'; ctx.fill(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(p.x, p.y - lift); ctx.scale(fx0, 1);
    if (im) {
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 5;
      const A = ANIM[K.sprite] && art[ANIM[K.sprite].img];
      if (A) {            // vraie animation : image de la marche choisie selon la distance parcourue
        const an = ANIM[K.sprite], fw = A.width / an.n, fi = Math.floor(((e.d || 0) / an.step + e.id) % an.n + an.n) % an.n, w = fw * sz / A.height;
        ctx.drawImage(A, fi * fw, 0, fw, A.height, -w / 2, -sz, w, sz);
        if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; ctx.drawImage(A, fi * fw, 0, fw, A.height, -w / 2, -sz, w, sz); }
      } else {
        const w = im.width * sz / im.height; ctx.drawImage(im, -w / 2, -sz, w, sz);
        if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; ctx.drawImage(im, -w / 2, -sz, w, sz); }
      }
    }
    ctx.restore();
    if (e.hp < e.maxhp) {
      const bw = e.boss ? 54 : 28, by = p.y - sz - lift - 6;
      ctx.fillStyle = '#000a'; ctx.fillRect(p.x - bw / 2, by, bw, 4);
      ctx.fillStyle = e.boss ? '#d9534f' : (K.armor ? '#8fb3d9' : '#7fc97f'); ctx.fillRect(p.x - bw / 2, by, bw * Math.max(0, e.hp / e.maxhp), 4);
    }
  }
}

/* ---------- Effets ---------- */
function fxKind(type) {
  if (type === 'archer') return 'arrow';
  if (type === 'pyro') return art['fx_fire1.png'] ? 'fire' : 'orb';
  if (type === 'cryo') return art['fx_ice1.png'] ? 'ice' : 'orb';
  return type === 'mage' ? 'orb' : 'slash';
}
function drawFx() {
  for (const f of game.fx) {
    if (f.t < 0) continue;
    const k = f.t / f.life;
    if (f.k === 'spr') { const im = art[f.img]; if (im) { const sz = f.size * (0.65 + 0.5 * Math.min(1, k * 1.6)); ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k * k); if (f.add) ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(im, f.x - sz / 2, f.y - (f.rise || 0) * k - sz / 2, sz, sz * im.height / im.width); ctx.restore(); } continue; }
    if (f.k === 'shot') {
      const a = slotPos(f.slot), sx0 = a.x, sy0 = a.y - 22, tx = f.tx, ty = f.ty - 10;
      const hi = f.lvl >= 5, kind = fxKind(f.type);
      const imgM = art['fx_' + kind + (hi ? 2 : 1) + '.png'], imgH = art['fx_' + kind + 'hit.png'];
      if (!imgM || !imgH) { ctx.globalAlpha = 1 - k; ctx.strokeStyle = TCFG.TYPES[f.type].color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0 + (tx - sx0) * Math.min(1, k * 2.2), sy0 + (ty - sy0) * Math.min(1, k * 2.2)); ctx.stroke(); ctx.globalAlpha = 1; continue; }
      const fly = Math.min(1, k / 0.55), ang = Math.atan2(ty - sy0, tx - sx0) + Math.PI / 2;
      ctx.save();
      if (kind !== 'slash' && k < 0.55) {
        const px = sx0 + (tx - sx0) * fly, py = sy0 + (ty - sy0) * fly, h = kind === 'arrow' ? (hi ? 42 : 36) : (kind === 'fire' || kind === 'ice') ? (hi ? 58 : 46) : (hi ? 38 : 48);
        ctx.translate(px, py); if (kind === 'arrow' || kind === 'fire' || kind === 'ice' || !hi) ctx.rotate(ang);
        if (kind === 'orb' || kind === 'fire' || kind === 'ice') ctx.globalCompositeOperation = 'lighter';
        const w = imgM.width * h / imgM.height; ctx.drawImage(imgM, -w / 2, -h / 2, w, h);
      } else if (kind === 'slash' && k < 0.7) {
        const q = k / 0.7, h = (hi ? 52 : 44) * (0.75 + 0.35 * Math.min(1, q * 2));
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, (1 - q) * 1.6);
        ctx.translate(tx, ty); const w = imgM.width * h / imgM.height; ctx.drawImage(imgM, -w / 2, -h / 2, w, h);
      }
      if (k >= 0.5) {
        const q = (k - 0.5) / 0.5, h = (hi ? 50 : 38) * (0.6 + 0.6 * q);
        ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0); ctx.globalCompositeOperation = kind === 'arrow' ? 'source-over' : 'lighter'; ctx.globalAlpha = 1 - q;
        ctx.translate(tx, ty); const w = imgH.width * h / imgH.height; ctx.drawImage(imgH, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
    } else if (f.k === 'merge') {
      const p = slotPos(f.slot);
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#f3d98a'; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(p.x, p.y - 4, 12 + 44 * k, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (f.k === 'pop') {
      ctx.globalAlpha = 1 - k; ctx.fillStyle = '#e6c36e';
      for (let i = 0; i < 6; i++) { const an = i * 1.0472 + 0.4; ctx.fillRect(f.x + Math.cos(an) * 20 * k - 2, f.y - 14 + Math.sin(an) * 20 * k - 2, 4, 4); }
      ctx.globalAlpha = 1;
    } else if (f.k === 'heal') {
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#7ee081'; ctx.lineWidth = 3;
      const y = f.y - 20 - 14 * k; ctx.beginPath(); ctx.moveTo(f.x - 5, y); ctx.lineTo(f.x + 5, y); ctx.moveTo(f.x, y - 5); ctx.lineTo(f.x, y + 5); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (f.k === 'meteor') {
      const im = art['ui_flame.png'];
      if (k < 0.5) { const q = k / 0.5, x = f.x + 70 * (1 - q), y = f.y - 20 - 200 * (1 - q); ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(x, y, x + 70 * 0.3, y - 60); g.addColorStop(0, 'rgba(255,170,60,0.9)'); g.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 28, y - 80); ctx.stroke(); if (im) drawSprite(im, x, y, 26); ctx.restore(); }
      else { const q = (k - 0.5) / 0.5; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - q;
        if (im) drawSprite(im, f.x, f.y - 14, 30 + 50 * q); ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 3 * (1 - q) + 1; ctx.beginPath(); ctx.arc(f.x, f.y - 6, 10 + 44 * q, 0, 6.2832); ctx.stroke(); ctx.restore(); }
    }
  }
  if (game.leakT > 0) {
    const e = game.map.end, a = Math.min(1, game.leakT / 0.35), g = ctx.createRadialGradient(e[0], e[1], 4, e[0], e[1], 90);
    g.addColorStop(0, 'rgba(224,80,58,' + 0.6 * a + ')'); g.addColorStop(1, 'rgba(224,80,58,0)'); ctx.fillStyle = g; ctx.fillRect(e[0] - 100, e[1] - 100, 200, 200);
  }
}

/* ---------- HUD & boutons ---------- */
function curG() { return scene === 'classic' ? CL.game : game; }
function drawPauseBtn() {
  const b = R.pause; plate(b.x, b.y, b.w, b.h, 'rgba(40,30,56,0.8)');
  ctx.fillStyle = '#f3e6c8'; ctx.fillRect(b.x + b.w / 2 - 7, b.y + 7, 4.5, 14); ctx.fillRect(b.x + b.w / 2 + 2.5, b.y + 7, 4.5, 14);
  const o = R.bon, n = (curG().picked || []).length; plate(o.x, o.y, o.w, o.h, n ? 'rgba(70,52,20,0.85)' : 'rgba(40,30,56,0.8)');
  glyph('book', o.x + 14, o.y + 14, 17, true);
  text(String(n), o.x + 30, o.y + 15, 12, n ? '#ffd877' : '#8d8498', 'center', '800');
}
const BON_TXT = {
  dmg: n => '+' + Math.round((Math.pow(1.25, n) - 1) * 100) + ' % de dégâts', rate: n => '+' + Math.round((Math.pow(1.15, n) - 1) * 100) + ' % de vitesse d’attaque',
  range: n => '+' + Math.round((Math.pow(1.12, n) - 1) * 100) + ' % de portée', luck: n => '+' + 12 * n + ' % de fusion chanceuse',
  gold: n => '+' + Math.round((Math.pow(1.25, n) - 1) * 100) + ' % d’or', heal: n => '+' + 4 * n + ' PV max de la porte',
  slow: n => '−' + 10 * n + ' % de vitesse des ennemis', disc: n => '−' + 8 * n + ' % de coût d’invocation',
  spell: n => 'sort de feu +' + 25 * n + ' % plus rapide', free: n => n + ' champion' + (n > 1 ? 's' : '') + ' offert' + (n > 1 ? 's' : ''),
};
function drawBonusPanel() {
  dim(0.8); const g = curG(), list = (scene === 'classic' ? window.MT.BONUSES : TD.BONUSES), cnt = {};
  (g.picked || []).forEach(id => cnt[id] = (cnt[id] || 0) + 1);
  const ids = Object.keys(cnt), h = Math.min(470, 150 + Math.max(1, ids.length) * 52);
  const y0 = Math.round((H - h) / 2); panel(24, y0, 312, h);
  text('Bénédictions cumulées', W / 2, y0 + 42, 19, '#e6c36e', 'center', '800');
  if (!ids.length) text('Aucune pour l’instant', W / 2, y0 + 86, 14, '#b9aebd', 'center', '600');
  ids.forEach((id, i) => {
    const b = list.find(x => x.id === id), y = y0 + 70 + i * 52; if (!b) return;
    plate(36, y, 288, 46, 'rgba(40,30,56,0.75)');
    text(b.name + (cnt[id] > 1 ? '  ×' + cnt[id] : ''), 54, y + 15, 11.5, '#f3e6c8', 'left', '700');
    text((BON_TXT[id] ? BON_TXT[id](cnt[id]) : b.desc), 54, y + 34, 9.5, '#ffd877', 'left', '600');
  });
  text('Touche pour fermer', W / 2, y0 + h - 36, 11, '#8d8498', 'center', '600');
}
function drawPause() {
  if (bonView) { drawBonusPanel(); return; }
  dim(0.8); panel(40, 140, 280, 310);
  if (!paintTitle('Pause', W / 2, 184, 40)) text('Pause', W / 2, 184, 24, '#e6c36e', 'center', '800');
  button(PM.cont, 'Continuer', null, true, '#2b4a3a');
  [['sfx', 'Sons', save.set.sfx], ['mus', 'Musique', save.set.mus], ['vib', 'Vibr.', save.set.vib]].forEach(([k, n, on]) => {
    const r = PM[k]; plate(r.x, r.y, r.w, r.h, on ? 'rgba(32,110,70,0.7)' : 'rgba(80,30,30,0.7)');
    text(n, r.x + r.w / 2, r.y + 13, 11, '#f3e6c8', 'center', '600'); text(on ? 'OUI' : 'NON', r.x + r.w / 2, r.y + 28, 11, '#fff', 'center', '800');
  });
  button(PM.redo, 'Recommencer', null, true, '#7a5a2f');
  button(PM.quit, 'Quitter le niveau', null, true, '#5a2b2b');
}
function curGame() { return scene === 'classic' ? CL.game : game; }
function tapPause(p) {
  if (bonView) { bonView = false; paused = false; return; }
  if (inRect(p, PM.cont)) { paused = false; return; }
  const keys = { sfx: 'sfx', mus: 'mus', vib: 'vib' };
  for (const k in keys) if (inRect(p, PM[k])) { save.set[k] = !save.set[k]; persist(); AUDIO.setSfx(save.set.sfx); AUDIO.setMusic(save.set.mus); return; }
  const g = curGame(), lv = scene === 'classic' ? g.level : g.level;
  if (inRect(p, PM.redo)) { paused = false; if (scene === 'classic') startMerge(g.level); else newGame(g.level); return; }
  if (inRect(p, PM.quit)) {
    paused = false;
    const endless = scene === 'classic' ? !g.level : g.level.infinite;
    if (endless && g.wave > 1) { g.state = 'over'; settle(); }
    if (scene === 'classic') { if (g.level) { storyMode = 'merge'; selLevel = g.level.id - 1; scene = 'story'; } else scene = 'menu'; }
    else if (g.level.infinite) scene = 'menu'; else { storyMode = 'td'; selLevel = g.level.id - 1; scene = 'story'; }
  }
}
function drawHud() {
  if (art['ui_btn.png']) plate(-6, -8, W + 12, 56, 'rgba(14,9,20,0.62)');
  else { ctx.fillStyle = '#0a0710'; ctx.fillRect(0, 0, W, 48); }
  const L = game.level;
  text(L.infinite ? 'Vague ' + game.wave : 'Niv. ' + L.id + ' · Vague ' + game.wave + '/' + L.waves + (game.tier ? ' · ' + DIFFS[game.tier].n : ''), 14, 17, 13, '#f3e6c8', 'left', '700');
  text('🪙 ' + Math.floor(game.gold), W - 14, 17, 16, '#e6c36e', 'right', '700');
  const bw = 150, bx = 38;
  emoji('🏰', 24, 34, 14);
  ctx.fillStyle = '#2a1a1a'; rr(bx, 28, bw, 12, 6); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#c9a15a'; ctx.stroke();
  const frac = Math.max(0, game.wall / game.wallMax);
  ctx.fillStyle = frac > 0.4 ? '#b84a4a' : '#e0503a'; rr(bx, 28, Math.max(6, bw * frac), 12, 6); ctx.fill();
  text(game.wall + '/' + game.wallMax, bx + bw / 2, 34.5, 10, '#fff', 'center', '700');
  if (L.infinite) { const nb = 5 - (game.wave % 5); text(game.wave % 5 === 0 ? '🐉 Boss !' : 'Boss dans ' + nb, W - 62, 38, 9.5, '#cfc6dc', 'right', '500'); }
  drawPauseBtn();
}
function drawButtons() {
  const cost = game.summonCost(), full = game.emptySlots().length === 0;
  const ok = game.state === 'play' && game.gold >= cost && !full;
  button(BTN.summon, full ? 'Plateau plein' : 'Invoquer', full ? 'Fusionne !' : '🪙 ' + cost, ok, '#5a2b2b');
  const sp = game.spellT <= 0 && game.state === 'play';
  button(BTN.spell, '', null, sp, sp ? '#7a3a1a' : '#2f2a4a');
  const sb = BTN.spell, im = art['ui_flame.png'];
  if (im) { ctx.globalAlpha = sp ? 1 : 0.4; drawSprite(im, sb.x + sb.w / 2, sb.y + sb.h / 2 - (sp ? 0 : 5), 30); ctx.globalAlpha = 1; }
  if (!sp && game.state === 'play') text(Math.ceil(game.spellT) + 's', sb.x + sb.w / 2, sb.y + sb.h - 12, 12, '#e6c36e', 'center', '700');
  else if (sp) { ctx.save(); ctx.globalAlpha = 0.25 + 0.25 * Math.sin(performance.now() / 200); ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 2; rr(sb.x + 2, sb.y + 2, sb.w - 4, sb.h - 4, 10); ctx.stroke(); ctx.restore(); }
  button(BTN.ad, '📺', game.adLeft > 0 ? 'Offert' : 'Épuisé', game.adLeft > 0 && game.state === 'play', '#2b4a3a');
  button(BTN.speed, 'x' + speed, null, true, '#2f2a4a');
}

/* ---------- Écrans superposés ---------- */
function dim(a) { ctx.fillStyle = 'rgba(5,3,8,' + a + ')'; ctx.fillRect(0, 0, W, H); }
function wrapLines(s, maxW, size) {
  const lines = []; let cur = '';
  for (const w of s.split(' ')) { const t = cur ? cur + ' ' + w : w; if (tw(t, size) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur); return lines;
}
function wrap(s, x, y, maxW, size, lh, color, align, left) {
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (tw(t, size) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  lh = Math.max(lh, ksz(size) * 1.28); lines.forEach((l, i) => text(l, x, y + i * lh, size, color || '#d9ccb5', align || 'center', '500'));
  return lines.length;
}
function bg() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c0812'); g.addColorStop(1, '#1b1224');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (scene !== 'menu') { if (art['fond.jpg']) { coverImage(art['fond.jpg'], 0, 0, W, H); ctx.fillStyle = 'rgba(7,5,10,0.5)'; ctx.fillRect(0, 0, W, H); } else if (art['menu.jpg']) { coverImage(art['menu.jpg'], 0, 0, W, H); ctx.fillStyle = 'rgba(7,5,10,0.82)'; ctx.fillRect(0, 0, W, H); } }
}
function ashes(x, y, align) { if (!iconText('ui_flame.png', String(Math.floor(save.cendres)), x, y, 15, '#ff9a4a', align || 'right')) text('🔥 ' + Math.floor(save.cendres), x, y, 15, '#ff9a4a', align || 'right', '700'); }
const canBuyAny = () => M.UPGRADES.some(u => (save.ups[u.id] || 0) < u.max && save.cendres >= M.upCost(u, save.ups[u.id] || 0));
function drawUps() {
  bg();
  header('Améliorations'); ashes(W - 14, 28);
  text('Permanentes : elles s’appliquent à chaque partie', W / 2, 64, 11, '#d9ccb5', 'center', 500);
  M.UPGRADES.forEach((u, i) => {
    const r = upRow(i), lvl = save.ups[u.id] || 0, maxed = lvl >= u.max, cost = maxed ? 0 : M.upCost(u, lvl);
    cframe(r.x, r.y, r.w, r.h, maxed ? 'rgba(201,161,90,0.18)' : null);
    emoji(u.icon, r.x + 38, r.y + 27, 26);
    text('Niv. ' + lvl + '/' + u.max, r.x + 38, r.y + 49, 9, '#e6c36e', 'center', 700);
    text(u.name, r.x + 68, r.y + 22, 13, '#f6e7bd', 'left', 700);
    text(u.desc(maxed ? lvl : lvl + 1), r.x + 68, r.y + 43, 10.4, '#e8e2d4', 'left', 500);
    const b = upBuy(i), ok = !maxed && save.cendres >= cost;
    button(b, maxed ? 'MAX' : '🔥 ' + cost, null, ok || maxed, maxed ? '#3a3244' : '#5a2b2b');
  });
  button(R.back, 'Retour', null, true, '#2f2a4a');
}

function drawShop() {
  bg();
  header('Boutique'); ashes(W - 14, 28);
  text(((window.MTPlatform && window.MTPlatform.isNative) ? 'Paiement via le store' : 'Achats SIMULÉS : aucun vrai paiement') + '', W / 2, 62, 11, '#e0a94f', 'center', '500');
  M.PRODUCTS.forEach((p, i) => {
    const r = prodCard(i), owned = (p.vip && save.vip) || (p.once && save[p.id]);
    cframe(r.x, r.y, r.w, r.h, (p.vip || p.once) ? 'rgba(230,195,110,0.22)' : null);
    emoji(p.icon, r.x + 34, r.y + 44, 30);
    text(p.name, r.x + 62, r.y + 24, 13, '#f6e7bd', 'left', '700');
    wrap(p.desc, r.x + 62, r.y + 44, 170, 9, 14, '#e8e2d4', 'left');
    button(prodBuy(i), owned ? (p.once ? 'Acheté ✓' : 'Actif ✓') : (window.MTPlatform && window.MTPlatform.price(p.id)) || p.price, null, !owned, '#2b4a3a');
  });
  wrap('Pas de pub imposée : les pubs ne sont proposées que contre une récompense.', W / 2, 474, 290, 11, 14, '#8b8098', 'center');
  button(R.restore, 'Restaurer mes achats', null, true, '#2f2a4a');
  button(R.back, 'Retour', null, true, '#2f2a4a');
}
function drawPay() {
  dim(0.88);
  panel(36, 196, 288, 240);
  text('Achat simulé', W / 2, 252, 17, '#f3e6c8', 'center', '700');
  text(pay.name + ' · ' + pay.price, W / 2, 288, 14, '#e6c36e', 'center', '700');
  wrap('En vrai : fenêtre Google Play / App Store via RevenueCat.', W / 2, 322, 220, 11, 14, '#8b8098', 'center');
  button(R.payOk, 'Valider', null, true, '#2b4a3a'); button(R.payNo, 'Annuler', null, true, '#5a2b2b');
}

function drawChoose() {
  dim(0.78);
  text('Vague ' + game.wave + ' repoussée', W / 2, 82, 22, '#f3e6c8', 'center', '700');
  text('Choisis une bénédiction', W / 2, 112, 14, '#9a8fa8', 'center', '500');
  game.choices.forEach((b, i) => {
    const r = cardRect(i);
    if (art['ui_panel.png']) nine(art['ui_panel.png'], r.x, r.y, r.w, r.h, 80, 30);
    else { rr(r.x, r.y, r.w, r.h, 14); ctx.fillStyle = '#1d1626'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c9a15a'; ctx.stroke(); }
    const n = wrapLines(b.desc, r.w - 84, 13).length, blockH = 24 + 8 + n * 16, y0 = r.y + r.h / 2 - blockH / 2;
    text(b.name, r.x + r.w / 2, y0 + 12, 19, '#e6c36e', 'center', '700');
    wrap(b.desc, r.x + r.w / 2, y0 + 24 + 8 + 8, r.w - 84, 13, 16);
  });
  if (!game.rerolled) button(R.reroll, '📺 Autres bénédictions', null, true, '#2b4a3a');
}
function drawAd() {
  dim(0.9);
  panel(36, 190, 288, 224);
  text('📺 Pub récompensée (simulée)', W / 2, 250, 15, '#f3e6c8', 'center', '700');
  wrap('Dans la version finale : Google AdMob « rewarded ». Ici, une simple attente.', W / 2, 296, 220, 12, 16, '#9a8fa8');
  if (ad.pending) { text('Chargement de la pub…', W / 2, 370, 16, '#e6c36e', 'center', '700'); return; }
  text(save.vip ? 'Pass Seigneur : accès rapide' : Math.ceil(ad.t) + ' s', W / 2, 370, save.vip ? 14 : 30, '#e6c36e', 'center', '800');
}
function drawToasts(dt) {
  toasts.forEach((t, i) => {
    t.t -= dt; const a = Math.min(1, t.t * 2);
    ctx.globalAlpha = Math.max(0, a); plate(40, 42 + i * 38, 280, 32, 'rgba(8,5,12,0.8)');
    text(t.s, W / 2, 58 + i * 38, 13, '#f3e6c8', 'center', '600'); ctx.globalAlpha = 1;
  });
  while (toasts.length && toasts[0].t <= 0) toasts.shift();
}

/* ---------- Étoiles ---------- */
function starShape(x, y, r, fill, glow) {
  { const si = art[fill ? 'star_on.png' : 'star_off.png']; if (si) { const h = r * 2.5, w = si.width * h / si.height; ctx.save(); if (fill && glow) { ctx.shadowColor = '#ffd75a'; ctx.shadowBlur = 12; } ctx.drawImage(si, x - w / 2, y - h / 2, w, h); ctx.restore(); return; } }
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr0 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr0, y + Math.sin(a) * rr0); }
  ctx.closePath();
  if (fill) { ctx.save(); if (glow) { ctx.shadowColor = '#ffd75a'; ctx.shadowBlur = 8; } ctx.fillStyle = '#ffd75a'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#8a6a20'; ctx.stroke(); ctx.restore(); }
  else { ctx.fillStyle = 'rgba(20,16,28,0.7)'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#4a4252'; ctx.stroke(); }
}
function starsRow(cx, y, n, r, gap, glow) { for (let i = 0; i < 3; i++) starShape(cx + (i - 1) * gap, y - (i === 1 ? 3 : 0), r, i < n, glow); }

/* ---------- Menu ---------- */
function drawMenu() { drawMenu0(); if (offer) drawOffer(); }
function drawMenu0() {
  bg();
  if (art['menu.jpg']) {
    coverImage(art['menu.jpg'], 0, 0, W, H);
    const v = ctx.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, 'rgba(7,5,10,0.55)'); v.addColorStop(0.45, 'rgba(7,5,10,0.1)'); v.addColorStop(1, 'rgba(7,5,10,0.85)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }
  ashes(W - 14, 22);
  button(R.gear, '⚙', null, true, '#2f2a4a');
  button(R.quests, '📜', null, true, '#2f2a4a');
  if (M.questBadge(save, localDay())) { ctx.beginPath(); ctx.arc(R.quests.x + R.quests.w - 5, R.quests.y + 6, 6, 0, 6.2832); ctx.fillStyle = '#e0503a'; ctx.fill(); }
  button(R.ach, '🏆', null, true, '#2f2a4a');
  if (M.achBadge(save)) { ctx.beginPath(); ctx.arc(R.ach.x + R.ach.w - 5, R.ach.y + 6, 6, 0, 6.2832); ctx.fillStyle = '#e0503a'; ctx.fill(); }
  if (save.vip) text('👑 Pass Seigneur', 150, 22, 12, '#e6c36e', 'left', '700');
  if (art['logo.png']) { const lw = 270, lh = lw * art['logo.png'].height / art['logo.png'].width; ctx.drawImage(art['logo.png'], W / 2 - lw / 2, 150 - lh / 2 - 12, lw, lh); } else text('MELDKEEP', W / 2, 128, 44, '#e6c36e', 'center', '800');
  text('Fusionne · Défends · Survis', W / 2, 232, 15, '#f3e6c8', 'center', '600');
  if (artPending > 0) text('Chargement des illustrations…', W / 2, 622, 11, '#9a8fa8', 'center', '500');
  
  const total = LEVELS.reduce((s, l) => s + (save.prog[l.id] || 0), 0);
  const d = M.dailyStatus(save, localDay()), pulse = 0.5 + 0.5 * Math.sin(performance.now() / 300);
  if (d.can) {
    plate(R.daily.x, R.daily.y, R.daily.w, R.daily.h, 'rgba(32,86,58,' + (0.55 + 0.25 * pulse) + ')');
    text('🎁 Récompense du jour · Jour ' + d.streak + '/7', W / 2, R.daily.y + 17, 13, '#f3e6c8', 'center', '700');
    text('Touche pour recevoir +' + d.reward + ' 🔥', W / 2, R.daily.y + 35, 13, '#e6c36e', 'center', '600');
  } else text('Prochaine récompense quotidienne : demain', W / 2, R.daily.y + 24, 12, '#d8cbb2', 'center', '600');
  const sect = (label, y) => {
    const tww = tw(label, 14) + 26;
    ctx.strokeStyle = 'rgba(201,161,90,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(W / 2 - tww / 2, y); ctx.moveTo(W / 2 + tww / 2, y); ctx.lineTo(W - 24, y); ctx.stroke();
    text(label, W / 2, y, 14, '#e6c36e', 'center', '700');
  };
  sect('Mode Merge', 330);
  const mtot = MLEVELS.reduce((q, l) => q + (save.mprog[l.id] || 0), 0);
  button(R.mstory, 'Aventure', mtot + '/' + MLEVELS.length * 3 + ' étoiles', true, '#2b4a3a');
  const mOK = (save.mprog[1] || 0) > 0;
  button(R.play, mOK ? '∞  Merge infini' : 'Merge infini · finis le niveau 1', mOK && save.best ? 'Record : vague ' + save.best : null, mOK, '#2f4a4a');
  sect('Tower Defense', 442);
  button(R.story, 'Histoire', total + '/' + LEVELS.length * 3 + ' étoiles', true, '#7a2f2f');
  const infOK = !!save.infOpen || (save.prog[1] || 0) > 0;
  button(R.inf, infOK ? '∞  Abysse sans fin' : 'Abysse sans fin · finis le niveau 1', null, infOK, '#3a2f5a');
  button(R.ups, 'Améliorations', null, true, '#2f2a4a');
  button(R.shop, 'Boutique', null, true, '#2b3a4a');
  if (canBuyAny()) { ctx.beginPath(); ctx.arc(R.ups.x + R.ups.w - 8, R.ups.y + 8, 7, 0, 6.2832); ctx.fillStyle = '#e0503a'; ctx.fill(); }
  text('Version de test · données locales', W / 2, 618, 11, '#b3a8c0', 'center', '600');
}


/* ---------- Missions du jour ---------- */
function drawQuests() {
  bg(); header('Missions'); ashes(W - 14, 28);
  const today = localDay(), q = M.questsFor(save, today);
  text('De nouvelles missions chaque jour', W / 2, 66, 11, '#e0a94f', 'center', '500');
  q.list.forEach((it, i) => {
    const r = qCard(i), ready = M.questReady(it), pr = Math.min(1, it.p / it.n);
    cframe(r.x, r.y, r.w, r.h, ready ? 'rgba(32,86,58,0.35)' : null);
    wrap(M.questText(it), r.x + 18, r.y + 26, 205, 13, 16, '#f6e7bd', 'left');
    ctx.fillStyle = 'rgba(8,5,12,0.7)'; rr(r.x + 18, r.y + 54, 200, 10, 5); ctx.fill();
    if (pr > 0) { ctx.fillStyle = it.c ? '#4f8f5f' : '#e6a43a'; rr(r.x + 18, r.y + 54, Math.max(10, 200 * pr), 10, 5); ctx.fill(); }
    text(Math.min(it.p, it.n) + ' / ' + it.n + '  ·  +' + Math.round(M.QREWARD * (save.vip ? 1.5 : 1)) + ' 🔥', r.x + 18, r.y + 74, 10, '#c9bfa8', 'left', '600');
    button(qBtn(i), it.c ? 'Reçu ✓' : 'Réclamer', null, ready, '#2b4a3a');
  });
  const allDone = q.list.every(x => x.c), b = { x: 20, y: 384, w: 320, h: 76 };
  cframe(b.x, b.y, b.w, b.h, allDone && !q.bonus ? 'rgba(230,195,110,0.22)' : null);
  text('Bonus : les 3 missions', b.x + 18, b.y + 26, 13, '#f6e7bd', 'left', '700');
  text('+' + Math.round(M.QBONUS * (save.vip ? 1.5 : 1)) + ' 🔥', b.x + 18, b.y + 52, 13, '#e6c36e', 'left', '700');
  button(R.qBonus, q.bonus ? 'Reçu ✓' : 'Réclamer', null, allDone && !q.bonus, '#2b4a3a');
  if (q.bonus && !q.dbl) button(R.qDbl, '📺 Doubler les gains du jour', null, true, '#3a3a2b');
  else if (q.dbl) text('Gains du jour doublés !', W / 2, R.qDbl.y + 24, 13, '#e6c36e', 'center', '700');
  button(R.back, 'Retour', null, true, '#2f2a4a');
}
function tapQuests(p) {
  if (inRect(p, R.back)) { scene = 'menu'; return; }
  const today = localDay(), q = M.questsFor(save, today);
  for (let i = 0; i < 3; i++) if (inRect(p, qBtn(i))) { const r = M.claimQuest(save, today, i); if (r) { persist(); track('quest_claim', { k: q.list[i].k }); toast('+' + r + ' 🔥 Cendres !'); buzz(20); } return; }
  if (inRect(p, R.qBonus)) { const r = M.claimQuestBonus(save, today); if (r) { persist(); track('quest_bonus', {}); toast('Bonus : +' + r + ' 🔥 !'); buzz(30); } return; }
  if (q.bonus && !q.dbl && inRect(p, R.qDbl)) startAd('questx2');
}

/* ---------- Succès ---------- */
function drawAch() {
  bg(); header('Succès'); ashes(W - 14, 28);
  M.ACHS.forEach((a, i) => {
    const r = aCard(i), done = !!save.ach[a.id], ready = M.achReady(save, a), v = M.achVal(save, a), pr = v / a.goal;
    cframe(r.x, r.y, r.w, r.h, ready ? 'rgba(32,86,58,0.35)' : done ? 'rgba(230,195,110,0.12)' : null);
    text(a.name, r.x + 14, r.y + 18, 12, done ? '#e6c36e' : '#f6e7bd', 'left', '700');
    text(a.desc, r.x + 14, r.y + 33, 10, '#b9ad98', 'left', '500');
    ctx.fillStyle = 'rgba(8,5,12,0.7)'; rr(r.x + 14, r.y + 40, 170, 5, 2.5); ctx.fill();
    if (pr > 0) { ctx.fillStyle = done ? '#e6c36e' : '#4f8f5f'; rr(r.x + 14, r.y + 40, Math.max(5, 170 * pr), 5, 2.5); ctx.fill(); }
    text(v + '/' + a.goal, r.x + 192, r.y + 46, 9, '#9a8fa8', 'left', '600');
    if (done) text('✓ +' + a.reward, r.x + 296, r.y + 30, 11, '#e6c36e', 'center', '700');
    else button(aBtn(i), ready ? '+' + Math.round(a.reward * (save.vip ? 1.5 : 1)) + ' 🔥' : a.reward + ' 🔥', null, ready, '#2b4a3a');
  });
  button(R.back, 'Retour', null, true, '#2f2a4a');
}
function tapAch(p) {
  if (inRect(p, R.back)) { scene = 'menu'; return; }
  M.ACHS.forEach((a, i) => { if (inRect(p, aBtn(i))) { const r = M.claimAch(save, a.id); if (r) { persist(); track('ach_claim', { id: a.id }); toast('Succès : +' + r + ' 🔥 !'); buzz(30); } } });
}

/* ---------- Offre de bienvenue (une seule fois) ---------- */
function drawOffer() {
  dim(0.88);
  panel(30, 140, 300, 360);
  text('Offre de bienvenue', W / 2, 176, 18, '#f3e6c8', 'center', '700');
  emoji('⚔️', W / 2, 234, 46);
  text('Pack du Conquérant', W / 2, 282, 16, '#e6c36e', 'center', '700');
  wrap('500 Cendres pour renforcer ton armée + un champion niveau 2 au départ de chaque partie.', W / 2, 316, 230, 12, 16, '#d9ccb5');
  text('Achat unique', W / 2, 372, 11, '#9a8fa8', 'center', '500');
  const pr = (window.MTPlatform && window.MTPlatform.price('starter')) || '1,99 €';
  button(R.offerYes, 'Voir l’offre · ' + pr, null, true, '#2b4a3a');
  button(R.offerNo, 'Plus tard', null, true, '#2f2a4a');
}
function tapOffer(p) {
  if (inRect(p, R.offerYes)) { offer = false; track('offer_open', {}); scene = 'shop'; return; }
  if (inRect(p, R.offerNo)) { offer = false; track('offer_skip', {}); }
}

/* ---------- Carte de l'histoire ---------- */
const TIPS = { zombie: 'Lent et costaud : le lancier le perce.', imp: 'Ils arrivent par trois et courent vite.', dwolf: 'Rapide : ils arrivent par deux.', spider: 'Rapide et sournoise : vise-la tôt.', gargoyle: 'Elle vole : les archers la visent bien.', orc: 'Armure : les mages la brisent.', cultist: 'Insensible aux armes : la magie la touche.', vampire: 'Insensible aux armes : la magie la touche.', armor: 'Armure : appelle les mages.', golem: 'Une muraille de pierre : concentre les tirs.', lich: 'Le roi liche ! Garde ton sort de feu pour lui.', rat: 'Le lancier les perce par dizaines.', ghoul: 'Lente mais très résistante.', bat: 'Elle vole droit vers la porte : les archers la visent bien.', knight: 'Armure : les flèches rebondissent, les mages la brisent.', wraith: 'Insensible aux armes : la magie la touche.', shaman: 'Il soigne ses alliés : tue-le en premier !', necro: 'Il invoque des squelettes en continu.', boss: 'Un dragon ! Garde ton sort de feu pour lui.' };

/* ---------- Médaillons de niveau (cadre métal peint + numéro) ---------- */
function medal(x, y, r, open, st, on, pulse, kind, num, boss) {
  const im = art[!open ? 'lv_lock.png' : (st ? 'lv_bronze.png' : 'lv_gold.png')];
  if (!im) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = '#3b3320'; ctx.fill(); text(String(num), x, y + 1, 18, '#f3e6c8', 'center', '800'); return; }
  const hh = (on ? 1.18 : 1.05) * r * 2.2, ww = im.width * hh / im.height;
  if (open && !st) { ctx.save(); ctx.globalAlpha = 0.25 + 0.3 * pulse; ctx.shadowColor = '#ff9a2a'; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, 6.2832); ctx.fillStyle = '#ff9a2a'; ctx.fill(); ctx.restore(); }
  if (on) { ctx.save(); ctx.shadowColor = '#fff1b0'; ctx.shadowBlur = 16; ctx.drawImage(im, x - ww / 2, y - hh / 2, ww, hh); ctx.restore(); }
  ctx.drawImage(im, x - ww / 2, y - hh / 2, ww, hh);
  if (open) {
    text(String(num), x, y + 1, Math.round(r * 1.05), '#f3e6c8', 'center', '800');
  }
  if (boss && art['boss_icon.png']) { const bi = art['boss_icon.png'], bh = r * 1.0, bw = bi.width * bh / bi.height; ctx.drawImage(bi, x + r * 0.55, y - r * 1.12, bw, bh); }
}

function drawStory() {
  bg(); { const im = art[storyMode === 'merge' ? 'battle.jpg' : 'map1.jpg']; if (im) { ctx.save(); ctx.globalAlpha = 0.5; coverImage(im, 0, 0, W, 340); ctx.restore(); const gg = ctx.createLinearGradient(0, 240, 0, 340); gg.addColorStop(0, 'rgba(10,7,16,0)'); gg.addColorStop(1, 'rgba(10,7,16,0.95)'); ctx.fillStyle = gg; ctx.fillRect(0, 240, W, 100); } }
  header(storyMode === 'merge' ? 'Aventure' : 'Histoire'); ashes(W - 14, 28);
  text(storyMode === 'merge' ? 'Remparts de Cendre' : 'Cimetière de Brume', W / 2, 66, 13, '#e6c36e', 'center', '600');
  ctx.save(); ctx.strokeStyle = 'rgba(201,161,90,0.35)'; ctx.lineWidth = 3; ctx.setLineDash([6, 7]); ctx.beginPath();
  SL().forEach((l, i) => { const p = nodePos(i); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.stroke(); ctx.restore();
  SL().forEach((l, i) => {
    const p = nodePos(i), open = unlocked(l.id), st = SP()[l.id] || 0, on = selLevel === i, pulse = 0.5 + 0.5 * Math.sin(performance.now() / 300);
    medal(p.x, p.y, 19, open, st, on, pulse, null, l.id, l.boss);
    starsRow(p.x, p.y + 27, st, 5, 11);
  });
  // fiche du niveau choisi
  const L = SL()[selLevel], open = unlocked(L.id), st = SP()[L.id] || 0;
  panel(16, 340, 328, 232);
  text('Niveau ' + L.id + ' · ' + L.name, W / 2, 380, 15, '#e6c36e', 'center', '700');
  wrap(open ? L.story : 'Termine le niveau précédent pour débloquer celui-ci.', W / 2, 408, 250, 12, 16, '#d9ccb5');
  const nk = storyMode === 'td' ? (u => Array.isArray(u) ? u[0] : u)(L.unlock[L.unlock.length - 1]) : null;
  if (storyMode === 'merge') { if (open) wrap('Objectif : survivre à ' + L.waves + ' vagues' + (L.boss ? ' et vaincre le boss' : '') + '.', W / 2, 492, 270, 12, 16, '#9a8fa8'); }
  else if (open) {
    const K = TCFG.KINDS[L.boss ? (L.bossKind && TCFG.KINDS[L.bossKind] ? L.bossKind : 'boss') : nk], im = tinted(K.sprite + '.png', K.tint);
    if (im) { const h = 44, w = im.width * h / im.height; ctx.drawImage(im, 52 - w / 2, 508 - h, w, h); }
    text((L.id === 1 ? 'Ennemi : ' : 'Nouveau : ') + K.name, 84, 476, 12, '#e6c36e', 'left', '700');
    wrap(TIPS[L.boss ? (L.bossKind && TCFG.KINDS[L.bossKind] ? L.bossKind : 'boss') : nk] || 'Tiens bon jusqu’à l’aube.', 84, 494, 240, 9, 11.5, '#9a8fa8', 'left');
  }
  if (!tierOK(L, selTier)) selTier = 0;
  text(L.waves + ' vagues · ' + ((selTier === 0 ? (SP()[L.id] || 0) > 0 : dtOf(L) > selTier) ? 'récompense déjà obtenue' : 'récompense : ' + Math.round(L.reward * DIFFS[selTier].rw) + ' 🔥') + (selTier ? ' · ' + DIFFS[selTier].n : ''), W / 2, 526, 11, '#e6c36e', 'center', '500');
  DIFFS.forEach((d, i) => {
    const r = tierRect(i), ok = tierOK(L, i), on = selTier === i;
    plate(r.x, r.y, r.w, r.h, on ? 'rgba(122,47,47,0.85)' : 'rgba(18,12,26,0.6)');
    if (on) { ctx.save(); ctx.strokeStyle = '#e6c36e'; ctx.lineWidth = 1.5; rr(r.x, r.y, r.w, r.h, 6); ctx.stroke(); ctx.restore(); }
    if (ok) text(d.tag, r.x + r.w / 2, r.y + r.h / 2 + 0.5, 9, on ? '#fff' : '#d9ccb5', 'center', '700');
    else if (art['lv_lock.png']) { ctx.save(); ctx.globalAlpha = 0.8; ctx.drawImage(art['lv_lock.png'], r.x + r.w / 2 - 9, r.y + r.h / 2 - 9, 18, 18); ctx.restore(); }
  });
  button(R.lvBack, 'Retour', null, true, '#2f2a4a');
  button(R.lvPlay, open ? (st ? 'Rejouer' : 'Jouer') : 'Verrouillé', null, open, '#7a2f2f');
}

/* ---------- Réglages ---------- */
function drawSettings() {
  bg(); header('Réglages');
  const rows = [['Effets sonores', save.set.sfx], ['Musique', save.set.mus], ['Vibrations', save.set.vib]], gl = ['sound', 'note', 'vib'];
  rows.forEach(([name, on], i) => {
    const r = setRow(i); plate(r.x, r.y, r.w, r.h, 'rgba(18,12,26,0.55)');
    glyph(gl[i], r.x + 32, r.y + r.h / 2, 24, on);
    text(name, r.x + 58, r.y + r.h / 2, 15, '#f3e6c8', 'left', '600');
    plate(r.x + r.w - 92, r.y + 9, 76, 34, on ? 'rgba(32,110,70,0.7)' : 'rgba(80,30,30,0.7)');
    text(on ? 'OUI' : 'NON', r.x + r.w - 54, r.y + 26, 14, '#fff', 'center', '800');
  });
  const r3 = setRow(3); plate(r3.x, r3.y, r3.w, r3.h, 'rgba(18,12,26,0.55)'); glyph('book', r3.x + 32, r3.y + r3.h / 2, 24); text('Revoir le tutoriel', r3.x + 58, r3.y + r3.h / 2, 15, '#f3e6c8', 'left', '600');
  const r4 = setRow(4); plate(r4.x, r4.y, r4.w, r4.h, resetArm ? 'rgba(140,30,30,0.7)' : 'rgba(18,12,26,0.55)');
  glyph('trash', r4.x + 32, r4.y + r4.h / 2, 24); text(resetArm ? 'Touche encore pour tout effacer' : 'Effacer la sauvegarde', r4.x + 58, r4.y + r4.h / 2, 15, resetArm ? '#fff' : '#e0a0a0', 'left', '600');
  text('Version de test · jeu hors ligne', W / 2, 460, 11, '#5f566b', 'center', '500');
  button(R.back, 'Retour', null, true, '#2f2a4a');
}
let resetArm = false;

/* ---------- Fin de partie ---------- */
function drawOver() {
  const win = game.state === 'win', L = game.level;
  dim(0.84); panel(22, 60, 316, 524);
  if (win) {
    if (!paintTitle('Victoire !', W / 2, 104, 54)) text('Victoire !', W / 2, 104, 28, '#ffe27a', 'center', '800');
    starsRow(W / 2, 156, game.stars, 18, 46, true);
    text(L.name + (game.tier ? ' · ' + DIFFS[game.tier].n : ''), W / 2, 200, 13, '#d9ccb5', 'center', '500');
  } else {
    emoji('💀', W / 2, 108, 54);
    text('La porte est tombée', W / 2, 168, 22, '#f3e6c8', 'center', '700');
    text(L.infinite ? 'Vague atteinte : ' + game.wave : 'Vague ' + game.wave + ' sur ' + L.waves, W / 2, 204, 16, '#e6c36e', 'center', '700');
  }
  text(game.kills + ' ennemis vaincus · ' + game.merges + ' fusions', W / 2, 232, 12, '#9a8fa8', 'center', '500');
  const gain = game._paid || 0;
  plate(60, 256, 240, 76, 'rgba(120,50,20,0.55)');
  if (gain > 0 || !game._cleared) text('+' + gain + ' 🔥 Cendres', W / 2, 284, 22, '#ff9a4a', 'center', '800'); else text('Niveau déjà terminé', W / 2, 284, 18, '#d9ccb5', 'center', '700');
  text(game._doubled ? 'Doublé grâce à la pub !' : (gain === 0 && game._cleared ? 'Aucune récompense · essaie un palier plus dur' : (save.vip ? 'Bonus Pass Seigneur +50 % inclus' : 'Total : ' + Math.floor(save.cendres) + ' 🔥')), W / 2, 312, 12, '#d9ccb5', 'center', '500');
  const hasNext = win && !L.infinite && LEVELS.find(l => l.id === L.id + 1);
  if (hasNext) button(R.next, 'Niveau suivant ▶', null, true, '#2b4a3a');
  else if (!win && !game.revived && !game._doubled) button(R.revive, '📺 Continuer', 'Porte réparée · ennemis balayés', true, '#2b4a3a');
  if (!game._doubled && gain > 0) button(R.dbl, '📺 Doubler les Cendres', '+' + gain + ' 🔥', true, '#3a3a2b');
  button(R.retry, 'Rejouer', null, true, '#7a2f2f'); button(R.home, L.infinite ? 'Menu' : 'Carte', null, true, '#2f2a4a');
}

/* ---------- Aide en jeu (tutoriel niveau 1) ---------- */
function tutoStep() {
  if (save.tut || game.level.id !== 1) return 0;
  if (game.summons < 2) return 1;
  if (game.merges < 1) return game.units.filter(Boolean).length >= 2 ? 2 : 1;
  if (!save.spellUsed && game.wave >= 2 && game.spellT <= 0) return 3;
  return 0;
}
function drawHint() {
  const st = tutoStep(); if (!st) return;
  const msg = ['', 'Appuie sur « Invoquer » pour placer un défenseur près de la route', 'Glisse deux défenseurs identiques l’un sur l’autre pour les fusionner', 'Ton sort de feu est prêt : touche la flamme pour frapper tous les ennemis !'][st];
  const y = 524;
  plate(30, y, 300, 48, 'rgba(8,5,12,0.82)'); wrap(msg, W / 2, y + 24 - (wrapLines(msg, 260, 12).length - 1) * 7.5, 260, 12, 15);
  if (st === 1 || st === 3) { const b = st === 1 ? BTN.summon : BTN.spell; ctx.save(); ctx.globalAlpha = 0.4 + 0.5 * Math.sin(performance.now() / 180); ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3; rr(b.x - 3, b.y - 3, b.w + 6, b.h + 6, 12); ctx.stroke(); ctx.restore(); }
}
function drawBanner() {
  if (!banner) return;
  const a = Math.min(1, banner.t * 1.5, (2.2 - banner.t) * 4 + 0.001);
  ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, banner.t)); plate(60, 196, 240, 46, 'rgba(8,5,12,0.8)');
  text(banner.s, W / 2, banner.sub ? 211 : 219, 16, '#ffe27a', 'center', '800'); if (banner.sub) text(banner.sub, W / 2, 229, 10.5, '#d9ccb5', 'center', '500'); ctx.restore();
}



/* ============================================================
   MODE MERGE (classique) : plateau 5x3, ennemis en 5 colonnes.
   Isolé dans sa propre portée : il ne partage que le rendu et la sauvegarde.
   ============================================================ */
const CL = (function () {
const { CFG, Game } = window.MT;
const CW = CFG.CELL_W, CH = 62;
const LANE_Y = 48, LANE_H = CFG.LANE_H, WALL_Y = 306, BOARD_Y = 382;
const K = (WALL_Y - LANE_Y) / LANE_H;
const BTN = {
  summon: { x: 12,  y: 578, w: 196, h: 52 },
  ad:     { x: 214, y: 578, w: 84,  h: 52 },
  speed:  { x: 304, y: 578, w: 44,  h: 52 },
};
let game = new Game(), drag = null, speed = 1;
const cellCenter = (r, c) => ({ x: c * CW + CW / 2, y: BOARD_Y + r * CH + CH / 2 });
function cellAt(p) {
  const c = Math.floor(p.x / CW), r = Math.floor((p.y - BOARD_Y) / CH);
  return (c >= 0 && c < CFG.COLS && r >= 0 && r < CFG.ROWS && p.y >= BOARD_Y) ? { r, c } : null;
}
/* ---------- Décor ---------- */
function drawLanes() {
  if (art['battle.jpg']) {                      // décor peint plein écran
    coverImage(art['battle.jpg'], 0, 0, W, H);
    ctx.strokeStyle = 'rgba(230,195,110,0.07)'; ctx.lineWidth = 1;
    for (let c = 1; c < CFG.COLS; c++) { ctx.beginPath(); ctx.moveTo(c * CW, LANE_Y); ctx.lineTo(c * CW, WALL_Y); ctx.stroke(); }
    return;
  }
  const g = ctx.createLinearGradient(0, LANE_Y, 0, WALL_Y);
  g.addColorStop(0, '#0b0810'); g.addColorStop(1, '#17111d');
  ctx.fillStyle = g; ctx.fillRect(0, LANE_Y, W, LANE_H);
  for (let c = 0; c < CFG.COLS; c++) {
    if (c % 2) { ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(c * CW, LANE_Y, CW, LANE_H); }
  }
  ctx.strokeStyle = 'rgba(201,161,90,0.08)'; ctx.lineWidth = 1;
  for (let c = 1; c < CFG.COLS; c++) { ctx.beginPath(); ctx.moveTo(c * CW, LANE_Y); ctx.lineTo(c * CW, WALL_Y); ctx.stroke(); }
  // brume en haut
  const f = ctx.createLinearGradient(0, LANE_Y, 0, LANE_Y + 90);
  f.addColorStop(0, 'rgba(120,100,150,0.20)'); f.addColorStop(1, 'rgba(120,100,150,0)');
  ctx.fillStyle = f; ctx.fillRect(0, LANE_Y, W, 90);
}
function drawWall() {
  const flash = game.leakT > 0 ? Math.min(1, game.leakT / 0.3) : 0;
  if (art['battle.jpg']) {                      // le mur est déjà peint : on ne montre que l'impact
    if (flash) { const g = ctx.createLinearGradient(0, WALL_Y - 30, 0, WALL_Y + 70); g.addColorStop(0, 'rgba(224,80,58,0)'); g.addColorStop(0.4, 'rgba(224,80,58,' + 0.55 * flash + ')'); g.addColorStop(1, 'rgba(224,80,58,0)'); ctx.fillStyle = g; ctx.fillRect(0, WALL_Y - 30, W, 100); }
    return;
  }
  [40, 320].forEach(tx => {
    const gl = ctx.createRadialGradient(tx, WALL_Y, 2, tx, WALL_Y, 80);
    gl.addColorStop(0, 'rgba(255,150,50,0.45)'); gl.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = gl; ctx.fillRect(tx - 80, WALL_Y - 80, 160, 100);
  });
  ctx.fillStyle = flash ? 'rgb(' + (90 + 150 * flash) + ',45,45)' : '#3b3342';
  ctx.fillRect(0, WALL_Y, W, 14);
  ctx.strokeStyle = '#1b1620'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, WALL_Y); ctx.lineTo(x, WALL_Y + 14); ctx.stroke(); }
  ctx.fillStyle = '#6b5f78'; ctx.fillRect(0, WALL_Y, W, 2);
  emoji('🔥', 40, WALL_Y - 8, 16); emoji('🔥', 320, WALL_Y - 8, 16);
}

/* ---------- Ennemis ---------- */
const ENEMY_H = { skeleton: 46, ghoul: 46, wraith: 52, boss: 88, warlord: 80, zombie: 50, imp: 40, dwolf: 40, spider: 40, gargoyle: 50, orc: 56, cultist: 50, vampire: 54, armor: 58, golem: 62, lich: 100, rat: 32, bat: 40, knight: 54 };
function drawEnemies() {
  const t = performance.now() / 1000;
  for (const e of game.enemies) {
    if (e.y < 0) continue;
    const x = e.col * CW + CW / 2, K0 = CFG.KINDS[e.kind], im = art[e.kind + '.png'];
    const y = LANE_Y + e.y * K, an = ANIM[e.kind], A = an && art[an.img];
    const size = e.boss ? 54 : 30;
    if (A) {            // vraie animation : image de la marche choisie selon la distance parcourue
      const h = (ENEMY_H[e.kind] || 46) * 1.15, fw = A.width / an.n, fi = Math.floor((e.y * K / an.step + e.id) % an.n + an.n) % an.n, w = fw * h / A.height;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
      ctx.drawImage(A, fi * fw, 0, fw, A.height, x - w / 2, y - h * 0.62, w, h);
      if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; ctx.drawImage(A, fi * fw, 0, fw, A.height, x - w / 2, y - h * 0.62, w, h); }
      ctx.restore();
    } else if (im) {
      const h = ENEMY_H[e.kind] || 46;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
      drawSprite(im, x, y, h);
      if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; drawSprite(im, x, y, h); }
      ctx.restore();
    } else { if (e.flash > 0) ctx.globalAlpha = 0.6; emoji(K0.glyph, x, y, size); ctx.globalAlpha = 1; }
    if (e.hp < e.maxhp) {
      const bw = e.boss ? 54 : 32, by = y - (A || im ? (ENEMY_H[e.kind] || 46) / 2 : size / 2) - 5;
      ctx.fillStyle = '#000a'; ctx.fillRect(x - bw / 2, by, bw, 4);
      ctx.fillStyle = e.boss ? '#d9534f' : '#7fc97f'; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxhp), 4);
    }
  }
}

/* ---------- Plateau ---------- */
function hasPair(u) {
  for (let r = 0; r < CFG.ROWS; r++) for (let c = 0; c < CFG.COLS; c++) {
    const o = game.board[r][c]; if (o && o !== u && game.canMerge(u, o)) return true;
  }
  return false;
}
/* ---------- Évolution : chaque fusion fait monter le rang ----------
   1-2 Recrue · 3-4 Vétéran (argent) · 5-6 Élite (or) · 7 Héros (flammes) · 8 Légende (runes + couronne) */
const TIERS = [null, { n: 0 }, { n: 0 }, { n: 1, c: '#cfd8e6' }, { n: 1, c: '#cfd8e6' }, { n: 2, c: '#f0c35a' }, { n: 2, c: '#f0c35a' }, { n: 3, c: '#ff8a3d' }, { n: 4, c: '#ffe27a' }];
function groundAura(T, lvl, t) {
  const k = 0.9 + Math.min(lvl, 8) * 0.075, pul = 0.72 + 0.28 * Math.sin(t * 3 + lvl);
  ctx.save(); ctx.translate(0, 13); ctx.scale(1, 0.42);
  const R = 40 * k, g = ctx.createRadialGradient(0, 0, 3, 0, 0, R);
  g.addColorStop(0, T.color + 'dd'); g.addColorStop(0.55, T.color + '66'); g.addColorStop(1, T.color + '00');
  ctx.globalAlpha = pul; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = 0.9; ctx.shadowColor = T.color; ctx.shadowBlur = 10 + lvl; ctx.strokeStyle = T.color; ctx.lineWidth = 3.2 + lvl * 0.2;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.68, 0, 6.2832); ctx.stroke(); ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.65; ctx.lineWidth = 2; ctx.setLineDash([10, 9]); ctx.rotate(t * 0.9);
  ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawAura(tier, T, t, lvl) {
  if (!tier.n) return;
  const r = 24 + tier.n * 4 + (lvl % 2) * 2, pul = 0.75 + 0.25 * Math.sin(t * 3);
  const g = ctx.createRadialGradient(0, 2, 4, 0, 2, r + 10);
  g.addColorStop(0, T.color + (['', '66', '99', 'cc', 'ee'][tier.n])); g.addColorStop(0.6, T.color + (['', '22', '33', '55', '66'][tier.n])); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = pul; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 2, r + 10, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1;
  if (tier.n >= 2) {                                   // braises qui montent
    const n = tier.n >= 3 ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const ph = (t * 0.55 + i / n) % 1, px = Math.sin(i * 12.9 + t) * 20, py = 26 - ph * 54;
      ctx.globalAlpha = (1 - ph) * 0.9; ctx.fillStyle = T.color; ctx.fillRect(px - 1, py, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  if (tier.n === 4) {                                  // halo de runes qui tourne
    ctx.save(); ctx.rotate(t * 0.8); ctx.strokeStyle = T.color; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(0, 2, r + 3, 0, 6.2832); ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
  }
}
function drawUnit(u, cx, cy, lift) {
  const T = CFG.TYPES[u.type], s = 1 + u.kick * 1.6 + (lift ? 0.12 : 0), t = performance.now() / 1000;
  const tier = TIERS[u.lvl] || TIERS[1];
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  rr(-CW / 2 + 6, -CH / 2 + 5, CW - 12, CH - 10, 10);
  const rank = Math.ceil(u.lvl / 2), spr = art[u.type + rank + '.png'] || art[u.type + '1.png'];
  const now = performance.now();
  if (u._rk !== undefined && u._rk !== rank) u._ft = now;     // changement de rang : transformation
  u._rk = rank;
  const ev = u._ft ? Math.max(0, 1 - (now - u._ft) / 700) : 0;
  ctx.fillStyle = spr ? 'rgba(20,14,28,0.55)' : '#211a2b'; ctx.fill();
  if (u.lvl >= 5) { ctx.shadowColor = T.color; ctx.shadowBlur = 8 + u.lvl; }
  ctx.lineWidth = 1.5 + u.lvl * 0.35; ctx.strokeStyle = T.color; ctx.stroke();
  ctx.shadowBlur = 0;
  if (spr) {
    ctx.save(); rr(-CW / 2 + 6, -CH / 2 + 5, CW - 12, CH - 10, 10); ctx.clip();
    drawAura(tier, T, t, u.lvl);
    ctx.restore();
    ctx.save(); ctx.shadowColor = T.color; ctx.shadowBlur = u.lvl >= 3 ? 5 + u.lvl * 2 : 0;
    const bob = tier.n >= 3 ? Math.sin(t * 2.4) * 1.2 : 0;
    drawSprite(spr, 0, -3 + bob, 52 + u.lvl * 1.3);                 // le héros grandit à chaque niveau
    if (ev > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ev * 0.9; drawSprite(spr, 0, -3 + bob, 52 + u.lvl * 1.3); }
    ctx.restore();
    if (ev > 0) {                                         // onde de choc dorée
      ctx.save(); ctx.globalAlpha = ev; ctx.strokeStyle = T.color; ctx.lineWidth = 3 * ev + 1;
      ctx.beginPath(); ctx.arc(0, 0, 10 + (1 - ev) * 34, 0, 6.2832); ctx.stroke(); ctx.restore();
    }
  } else emoji(T.glyph, 0, -2, 24 + u.lvl * 0.8);
  // étoiles de rang (une par fusion au-delà du niveau 1)
  const stars = Math.min(u.lvl - 1, 7);
  for (let i = 0; i < stars; i++) { const sx = -CW / 2 + 12 + i * 5.2, sy = -CH / 2 + 12; ctx.fillStyle = T.color; ctx.beginPath(); ctx.arc(sx, sy, 1.9, 0, 6.2832); ctx.fill(); }
  if (u.lvl === 8) emoji('👑', 0, -CH / 2 + 7, 15, true);
  ctx.beginPath(); ctx.arc(CW / 2 - 14, CH / 2 - 13, 9, 0, 6.2832); ctx.fillStyle = '#0d0a12'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = T.color; ctx.stroke();
  text(String(u.lvl), CW / 2 - 14, CH / 2 - 12.5, 12, '#fff', 'center', '700');
  ctx.restore();
}
function drawBoard() {
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 260);
  const target = drag ? cellAt(drag) : null;
  const src = drag ? game.board[drag.r][drag.c] : null;
  for (let r = 0; r < CFG.ROWS; r++) for (let c = 0; c < CFG.COLS; c++) {
    const { x, y } = cellCenter(r, c);
    if (art['ui_square.png']) { ctx.globalAlpha = 0.92; nine(art['ui_square.png'], c * CW + 2, BOARD_Y + r * CH + 2, CW - 4, CH - 4, 34, 9); ctx.globalAlpha = 1; }
    else { rr(c * CW + 3, BOARD_Y + r * CH + 3, CW - 6, CH - 6, 10); ctx.fillStyle = '#15101c'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#2a2236'; ctx.stroke(); }
    const u = game.board[r][c];
    if (drag && drag.r === r && drag.c === c) continue;
    if (u) {
      if (!drag && hasPair(u)) { rr(c * CW + 3, BOARD_Y + r * CH + 3, CW - 6, CH - 6, 10); ctx.strokeStyle = 'rgba(230,195,110,' + (0.25 + 0.5 * pulse) + ')'; ctx.lineWidth = 2; ctx.stroke(); }
      drawUnit(u, x, y, false);
    }
    if (target && target.r === r && target.c === c && !(drag.r === r && drag.c === c)) {
      rr(c * CW + 3, BOARD_Y + r * CH + 3, CW - 6, CH - 6, 10);
      ctx.strokeStyle = game.canMerge(src, u) ? '#7ee081' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
  if (drag && src) drawUnit(src, drag.x, drag.y - 14, true);
}

/* ---------- Effets ---------- */
function drawFx() {
  for (const f of game.fx) {
    const k = f.t / f.life;
    if (f.k === 'shot') {
      const a = cellCenter(f.r, f.c), sx0 = a.x, sy0 = a.y - 14, tx = f.tc * CW + CW / 2, ty = LANE_Y + f.y * K;
      const hi = f.lvl >= 5, kind = fxKind(f.type);
      const imgM = art['fx_' + kind + (hi ? 2 : 1) + '.png'], imgH = art['fx_' + kind + 'hit.png'];
      if (!imgM || !imgH) {                                   // repli : trait simple
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = CFG.TYPES[f.type].color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0 + (tx - sx0) * Math.min(1, k * 2.2), sy0 + (ty - sy0) * Math.min(1, k * 2.2)); ctx.stroke(); ctx.globalAlpha = 1; continue;
      }
      const fly = Math.min(1, k / 0.55), ang = Math.atan2(ty - sy0, tx - sx0) + Math.PI / 2;
      ctx.save();
      if (kind !== 'slash' && k < 0.55) {                     // projectile en vol
        const px = sx0 + (tx - sx0) * fly, py = sy0 + (ty - sy0) * fly;
        const h = kind === 'arrow' ? (hi ? 42 : 36) : (kind === 'fire' || kind === 'ice') ? (hi ? 58 : 46) : (hi ? 38 : 48);
        ctx.translate(px, py); if (kind === 'arrow' || kind === 'fire' || kind === 'ice' || !hi) ctx.rotate(ang);
        if (kind === 'orb' || kind === 'fire' || kind === 'ice') ctx.globalCompositeOperation = 'lighter';
        const w = imgM.width * h / imgM.height; ctx.drawImage(imgM, -w / 2, -h / 2, w, h);
      } else if (kind === 'slash' && k < 0.7) {               // entaille sur l'ennemi
        const q = k / 0.7, h = (hi ? 52 : 44) * (0.75 + 0.35 * Math.min(1, q * 2));
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, (1 - q) * 1.6);
        ctx.translate(tx, ty); const w = imgM.width * h / imgM.height; ctx.drawImage(imgM, -w / 2, -h / 2, w, h);
      }
      if (k >= 0.5) {                                         // impact
        const q = (k - 0.5) / 0.5, h = (hi ? 50 : 38) * (0.6 + 0.6 * q);
        ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0); ctx.globalCompositeOperation = kind === 'arrow' ? 'source-over' : 'lighter'; ctx.globalAlpha = 1 - q;
        ctx.translate(tx, ty); const w = imgH.width * h / imgH.height; ctx.drawImage(imgH, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
    } else if (f.k === 'merge') {
      const p = cellCenter(f.r, f.c);
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#f3d98a'; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12 + 40 * k, 0, 6.2832); ctx.stroke();
      ctx.fillStyle = '#ffe9a0'; for (let i = 0; i < 8; i++) { const an = i * 0.7854 + 0.3, d = 14 + 34 * k; ctx.fillRect(p.x + Math.cos(an) * d - 2, p.y + Math.sin(an) * d - 2, 4, 4); }
      const mu = game.board[f.r] && game.board[f.r][f.c];
      if (mu) text('Niv. ' + mu.lvl, p.x, p.y - 26 - 22 * k, 13, '#fff1b0', 'center', '800');
      ctx.globalAlpha = 1;
    } else if (f.k === 'combo') {
      const p = cellCenter(f.r, f.c); ctx.globalAlpha = Math.max(0, 1 - k * k);
      text('Combo x' + f.n + '  +' + f.b + ' 🪙', p.x, p.y - 52 - 26 * k, 14, '#ffd75a', 'center', '800'); ctx.globalAlpha = 1;
    } else if (f.k === 'pop') {
      const x = f.c * CW + CW / 2, y = LANE_Y + f.y * K;
      ctx.globalAlpha = 1 - k; ctx.fillStyle = '#e6c36e';
      for (let i = 0; i < 5; i++) { const an = i * 1.2566 + 0.4; ctx.fillRect(x + Math.cos(an) * 18 * k - 2, y + Math.sin(an) * 18 * k - 2, 4, 4); }
      ctx.globalAlpha = 1;
    }
  }
}

/* ---------- HUD & boutons ---------- */
function drawHud() {
  if (art['ui_btn.png']) plate(-6, -8, W + 12, LANE_Y + 8, 'rgba(14,9,20,0.6)');
  else { ctx.fillStyle = '#0a0710'; ctx.fillRect(0, 0, W, LANE_Y); ctx.fillStyle = '#2a2236'; ctx.fillRect(0, LANE_Y - 1, W, 1); }
  const nb0 = 5 - (game.wave % 5);
  text(game.level ? 'Niv. ' + game.level.id + ' · Vague ' + game.wave + '/' + game.level.waves + (game.tier ? ' · ' + DIFFS[game.tier].n : '') : 'Vague ' + game.wave, 14, 17, 13, '#f3e6c8', 'left', '700');
  if (!iconText('ui_coin.png', String(Math.floor(game.gold)), W - 14, 17, 16, '#e6c36e', 'right')) text('🪙 ' + Math.floor(game.gold), W - 14, 17, 16, '#e6c36e', 'right', '700');
  const bw = 150, bx = W / 2 - bw / 2 + 4;
  emoji('🏰', bx - 14, 34, 14);
  ctx.fillStyle = '#2a1a1a'; rr(bx, 28, bw, 12, 6); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#c9a15a'; ctx.stroke();
  const frac = Math.max(0, game.wall / game.wallMax);
  ctx.fillStyle = frac > 0.4 ? '#b84a4a' : '#e0503a'; rr(bx, 28, Math.max(6, bw * frac), 12, 6); ctx.fill();
  text(game.wall + '/' + game.wallMax, bx + bw / 2, 34.5, 10, '#fff', 'center', '700');
  // petit rappel de la prochaine vague spéciale
  const nb = 5 - (game.wave % 5);
  text(game.wave % 5 === 0 ? '🐉 Boss !' : 'Boss dans ' + nb, W - 66, 17, 9.5, '#cfc6dc', 'right', '500');
  drawPauseBtn();
}
function drawButtons() {
  const cost = game.summonCost(), full = game.emptyCells().length === 0;
  const ok = game.state === 'play' && game.gold >= cost && !full;
  button(BTN.summon, full ? 'Plateau plein' : 'Invoquer', full ? 'Fusionne !' : '🪙 ' + cost, ok, '#5a2b2b');
  button(BTN.ad, '📺 Offert', game.adLeft > 0 ? 'Champion' : 'Épuisé', game.adLeft > 0 && game.state === 'play', '#2b4a3a');
  button(BTN.speed, 'x' + speed, null, true, '#2f2a4a');
}
function drawChoose() {
  dim(0.78);
  text('Vague ' + game.wave + ' repoussée', W / 2, 82, 22, '#f3e6c8', 'center', '700');
  text('Choisis une bénédiction', W / 2, 112, 14, '#9a8fa8', 'center', '500');
  game.choices.forEach((b, i) => {
    const r = cardRect(i);
    if (art['ui_panel.png']) nine(art['ui_panel.png'], r.x, r.y, r.w, r.h, 80, 30);
    else { rr(r.x, r.y, r.w, r.h, 14); ctx.fillStyle = '#1d1626'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c9a15a'; ctx.stroke(); }
    const n = wrapLines(b.desc, r.w - 84, 13).length, blockH = 24 + 8 + n * 16, y0 = r.y + r.h / 2 - blockH / 2;
    text(b.name, r.x + r.w / 2, y0 + 12, 19, '#e6c36e', 'center', '700');
    wrap(b.desc, r.x + r.w / 2, y0 + 24 + 8 + 8, r.w - 84, 13, 16);
  });
  if (!game.rerolled) button(R.reroll, '📺 Autres bénédictions', null, true, '#2b4a3a');
}
function drawOver() {
  dim(0.84);
  panel(22, 70, 316, 506);
  if (game.won) { if (!paintTitle('Victoire !', W / 2, 108, 54)) text('Victoire !', W / 2, 110, 28, '#ffe27a', 'center', '800'); starsRow(W / 2, 168, game.stars, 18, 46, true); text(game.level.name + (game.tier ? ' · ' + DIFFS[game.tier].n : ''), W / 2, 214, 14, '#d9ccb5', 'center', '500'); }
  else { emoji('💀', W / 2, 120, 56); text('Le mur est tombé', W / 2, 180, 24, '#f3e6c8', 'center', '700'); text(game.level ? 'Vague ' + game.wave + ' sur ' + game.level.waves : 'Vague atteinte : ' + game.wave, W / 2, 222, 18, '#e6c36e', 'center', '700'); }
  text(game.kills + ' ennemis vaincus · ' + game.merges + ' fusions', W / 2, 252, 12, '#9a8fa8', 'center', '500');
  const gain = game._paid || 0;
  plate(60, 282, 240, 76, 'rgba(120,50,20,0.55)');
  if (gain > 0 || !game._cleared) text('+' + gain + ' 🔥 Cendres', W / 2, 310, 22, '#ff9a4a', 'center', '800'); else text('Niveau déjà terminé', W / 2, 310, 18, '#d9ccb5', 'center', '700');
  text(game._doubled ? 'Doublé grâce à la pub !' : (gain === 0 && game._cleared ? 'Aucune récompense · essaie un palier plus dur' : (save.vip ? 'Bonus Pass Seigneur +50 % inclus' : 'Total : ' + Math.floor(save.cendres) + ' 🔥')), W / 2, 338, 12, '#d9ccb5', 'center', '500');
  if (game.won && game.level && MLEVELS.find(l => l.id === game.level.id + 1)) button(R.next, 'Niveau suivant ▶', null, true, '#2b4a3a');
  else if (!game.won && !game.revived && !game._doubled) button(R.revive, '📺 Continuer', 'Mur réparé · ennemis balayés', true, '#2b4a3a');
  if (!game._doubled && gain > 0) button(R.dbl, '📺 Doubler les Cendres', '+' + gain + ' 🔥', true, '#3a3a2b');
  button(R.retry, 'Rejouer', null, true, '#7a2f2f'); button(R.home, game.level ? 'Carte' : 'Menu', null, true, '#2f2a4a');
}
/* Trouve une paire d'unités fusionnables sur le plateau (pour guider le premier joueur). */
function mergePair() {
  const cells = [];
  for (let r = 0; r < CFG.ROWS; r++) for (let c = 0; c < CFG.COLS; c++) if (game.board[r][c]) cells.push({ r, c, u: game.board[r][c] });
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) if (game.canMerge(cells[i].u, cells[j].u)) return [cells[i], cells[j]];
  return null;
}
function pulseRing(x, y, rx, ry, t) {
  ctx.save(); ctx.globalAlpha = 0.45 + 0.45 * Math.sin(t / 170); ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3;
  rr(x - rx, y - ry, rx * 2, ry * 2, 12); ctx.stroke(); ctx.restore();
}
/* Aide du premier joueur : disparaît définitivement après la toute première fusion (save.seen.mergetut). */
function drawHint() {
  if (game.state !== 'play' || save.seen.mergetut) return;
  const t = performance.now(), pair = mergePair();
  let msg = null, btn = false;
  if (game.summons === 0 && game.wave === 1) { msg = 'Appuie sur « Invoquer » pour placer tes premiers défenseurs'; btn = true; }
  else if (game.merges === 0 && pair) {
    msg = 'Glisse un défenseur sur son jumeau pour les fusionner';
    const a = cellCenter(pair[0].r, pair[0].c), b = cellCenter(pair[1].r, pair[1].c);
    pulseRing(a.x, a.y, CW / 2 - 3, CH / 2 - 3, t); pulseRing(b.x, b.y, CW / 2 - 3, CH / 2 - 3, t);
    const k = (t % 1700) / 1700, e = k < 0.15 ? 0 : k > 0.85 ? 1 : (k - 0.15) / 0.7;
    ctx.save(); ctx.globalAlpha = 0.9; ctx.setLineDash([5, 7]); ctx.strokeStyle = 'rgba(255,226,122,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
    emoji('👆', a.x + (b.x - a.x) * e + 6, a.y + (b.y - a.y) * e + 12, 26);
  } else if (game.merges === 0 && game.summons >= 2 && game.wave <= 3) {
    msg = 'Pas encore de jumeaux : invoque encore, il faut deux défenseurs identiques'; btn = game.gold >= game.summonCost();
  }
  if (!msg) return;
  plate(40, 312, 280, 56, 'rgba(8,5,12,0.82)'); wrap(msg, W / 2, 331, 250, 13, 17);
  if (btn) pulseRing(BTN.summon.x + BTN.summon.w / 2, BTN.summon.y + BTN.summon.h / 2, BTN.summon.w / 2 + 3, BTN.summon.h / 2 + 3, t);
}
function start(L) { game = new Game(); M.applyMeta(game, save); game.level = L || null; game.tier = L ? selTier : 0; game.hpMul = DIFFS[game.tier].hp; game.won = false; game.stars = 0; drag = null; speed = 1; return game; }
function drawScene() {
  drawLanes(); drawEnemies(); drawWall(); drawFx(); drawHud(); drawBoard(); drawButtons(); drawHint();
  if (game.state === 'choose') drawChoose();
  if (game.state === 'over') drawOver();
}
function update(dt) {
  if (ad) return;
  for (let i = 0; i < speed; i++) {
    game.update(dt);
    if (!save.seen.mergetut && game.merges >= 1) { save.seen.mergetut = 1; persist(); }
    const L = game.level;
    if (L && !game.won && game.state !== 'over' && (game.wave > L.waves || (game.state === 'choose' && game.wave >= L.waves))) {
      const r = game.wall / game.wallMax; game.won = true; game.stars = r >= 0.8 ? 3 : r >= 0.4 ? 2 : 1; game.state = 'over'; break;
    }
  }
}
function down(p, e) {
  if (game.state === 'over') {
    if (!game.won && !game.revived && !game._doubled && inRect(p, R.revive)) startAd('revive');
    else if (!game._doubled && (game._paid || 0) > 0 && inRect(p, R.dbl)) startAd('double');
    else if (game.won && game.level && MLEVELS.find(l => l.id === game.level.id + 1) && inRect(p, R.next)) { const nx = MLEVELS.find(l => l.id === game.level.id + 1); selLevel = nx.id - 1; selTier = 0; startMerge(nx); }
    else if (inRect(p, R.retry)) startMerge(game.level);
    else if (inRect(p, R.home)) { if (game.level) { storyMode = 'merge'; selLevel = game.level.id - 1; scene = 'story'; } else scene = 'menu'; }
    return;
  }
  if (game.state === 'choose') { if (!game.rerolled && inRect(p, R.reroll)) { startAd('reroll'); return; } game.choices.forEach((b, i) => { if (inRect(p, cardRect(i))) { game.choose(i); buzz(15); } }); return; }
  if (inRect(p, BTN.summon)) { if (game.summon()) buzz(10); return; }
  if (inRect(p, BTN.ad)) { if (game.adLeft > 0) startAd('champion'); return; }
  if (inRect(p, BTN.speed)) { speed = speed === 1 ? 2 : 1; return; }
  const cell = cellAt(p);
  if (cell && game.board[cell.r][cell.c]) {
    drag = { r: cell.r, c: cell.c, x: p.x, y: p.y };
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  }
}
function move(p) { if (drag) { drag.x = p.x; drag.y = p.y; } }
function up() {
  if (!drag) return;
  const t = cellAt(drag);
  if (t && game.move(drag.r, drag.c, t.r, t.c) === 'merge') buzz(25);
  drag = null;
}
return { start, drawScene, update, down, move, up, cancel() { drag = null; }, get game() { return game; } };
})();

/* ---------- Boucle principale ---------- */
let logoImg = null; try { if (window.__LOGO) { logoImg = new Image(); logoImg.src = window.__LOGO; } } catch (e) {}
let splashImg = null; try { if (window.__SPLASH) { splashImg = new Image(); splashImg.src = window.__SPLASH; } } catch (e) {}
function drawLoading() { drawLoading0(); }
function drawLoading0() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120c1a'); g.addColorStop(1, '#07050a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (splashImg && splashImg.complete && splashImg.naturalWidth) { coverImage(splashImg, 0, 0, W, H); const sg = ctx.createLinearGradient(0, 0, 0, H); sg.addColorStop(0, 'rgba(7,5,10,0.55)'); sg.addColorStop(0.5, 'rgba(7,5,10,0.25)'); sg.addColorStop(1, 'rgba(7,5,10,0.8)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H); }
  const k = artTotal ? (artTotal - artPending) / artTotal : 0, shown = Math.min(1, Math.max(k * 0.92 + (mapDone ? 0.04 : 0) + (fontsDone ? 0.04 : 0), 0));
  const LG = art['logo.png'] || (logoImg && logoImg.complete && logoImg.naturalWidth ? logoImg : null); if (LG) { const lw = 300, lh = lw * LG.height / LG.width; ctx.drawImage(LG, W / 2 - lw / 2, 262 - lh / 2, lw, lh); } else { ctx.save(); ctx.shadowColor = 'rgba(230,195,110,0.55)'; ctx.shadowBlur = 24; text('MELDKEEP', W / 2, 250, 44, '#e6c36e', 'center', '800'); ctx.restore(); }
  text('Fusionne · Défends · Survis', W / 2, 352, 15, '#f3e6c8', 'center', '600');
  const bx = 50, by = 400, bw = W - 100, bh = 14;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(bx, by, bw, bh, 7); ctx.fill();
  if (shown > 0.01) { const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#a8742a'); gr.addColorStop(1, '#f0d27a'); ctx.fillStyle = gr; rr(bx + 1.5, by + 1.5, Math.max(10, (bw - 3) * shown), bh - 3, 5.5); ctx.fill(); }
  ctx.strokeStyle = 'rgba(230,195,110,0.7)'; ctx.lineWidth = 1.5; rr(bx, by, bw, bh, 7); ctx.stroke();
  text('Chargement des illustrations… ' + Math.round(shown * 100) + ' %', W / 2, by + 36, 12, '#9a8fa8', 'center', '500');
}
/* ---------- Secousses d'écran (désactivées avec « Vibrations ») : mur touché, fusion ---------- */
let shakeA = 0, pv = { g: null, wall: 0, merges: 0 };
function juice(dt) {
  const G = scene === 'classic' ? CL.game : scene === 'game' ? game : null;
  if (!G || paused) { pv.g = null; shakeA = 0; return; }
  if (pv.g !== G) { pv = { g: G, wall: G.wall, merges: G.merges }; return; }
  if (G.wall < pv.wall) shakeA = Math.max(shakeA, Math.min(8, 3 + (pv.wall - G.wall) * 0.8));
  if (G.merges > pv.merges) shakeA = Math.max(shakeA, 2.4);
  pv.wall = G.wall; pv.merges = G.merges;
  shakeA = Math.max(0, shakeA - dt * 24);
}
function draw(dt) {
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  ctx.fillStyle = '#07050a'; ctx.fillRect(-30, -30, W + 60, H + 60);
  if (shakeA > 0.05 && save.set.vib) ctx.translate((Math.random() - 0.5) * 2 * shakeA, (Math.random() - 0.5) * 2 * shakeA);
  if (scene === 'loading') drawLoading();
  else if (scene === 'menu') drawMenu();
  else if (scene === 'story') drawStory();
  else if (scene === 'settings') drawSettings();
  else if (scene === 'quests') { drawQuests(); if (ad) drawAd(); }
  else if (scene === 'ach') drawAch();
  else if (scene === 'ups') drawUps();
  else if (scene === 'shop') { drawShop(); if (pay) drawPay(); }
  else if (scene === 'classic') { CL.drawScene(); if (ad) drawAd(); if (paused) drawPause(); }
  else {
    drawDecor(); drawSlots(); drawEnemies(); drawUnits(); drawFx(); drawHud(); drawButtons(); if (game.state === 'play') { drawHint(); drawBanner(); }
    if (game.state === 'choose') drawChoose();
    if (game.state === 'over' || game.state === 'win') drawOver();
    if (ad) drawAd();
    if (paused) drawPause();
  }
  drawToasts(dt);
}
function handleEvents() {
  for (const e of game.events) {
    if (save.set.sfx) AUDIO.event(e);
    if (e.t === 'leak' && save.set.vib) buzz(40);
    if (e.t === 'wave') {
      const L = game.level, boss = game.spawnQ.some(q => q.k === 'boss' || q.k === 'warlord' || q.k === 'lich' || q === 'boss' || q === 'warlord' || q === 'lich');
      banner = { s: (boss ? '⚠ ' : '') + (L.infinite ? 'Vague ' + game.wave : 'Vague ' + game.wave + '/' + L.waves), sub: boss ? 'Un boss approche !' : null, t: 2.2 };
      const fresh = [...new Set(game.spawnQ.map(q => q.k))].filter(k => !save.seen[k] && TIPS[k]);
      if (fresh.length) { const k = fresh[0]; save.seen[k] = 1; persist(); banner.s = '⚠ ' + TCFG.KINDS[k].name; banner.sub = TIPS[k]; banner.t = 3.6; }
    }
  }
  game.events.length = 0;
}
let last = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts;
  if (!paused) bonView = false;
  if (scene === 'quests' && ad && !ad.pending) { ad.t -= dt; if (ad.t <= 0) finishAd(); }
  if (scene === 'menu' && offerPending) { offerPending = false; offer = true; save.seen.offer = 1; persist(); }
  if (scene === 'loading') { loadT += dt; if ((artPending <= 0 && mapDone && fontsDone && loadT > 0.6) || loadT > 15) scene = 'menu'; }
  if (scene === 'classic') {
    if (!paused) CL.update(dt);
    noteRare(CL.game.board.flat(), window.MT.CFG.TYPES);
    if (ad && !ad.pending) { ad.t -= dt; if (ad.t <= 0) finishAd(); }
    if (CL.game.state === 'over' && !settled) { settled = true; settle(); buzz(60); }
  }
  if (scene === 'game') {
    if (ad) { if (!ad.pending) { ad.t -= dt; if (ad.t <= 0) finishAd(); } }
    else if (!paused) for (let i = 0; i < speed; i++) game.update(dt);
    handleEvents(); noteRare(game.units, TCFG.TYPES);
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    if (sel) { sel.t -= dt; if (sel.t <= 0) sel = null; }
    if ((game.state === 'over' || game.state === 'win') && !settled) { settled = true; settle(); if (save.set.vib) buzz(60); }
    if (!save.tut && game.level.id === 1 && game.merges >= 1 && (save.spellUsed || game.wave >= 4)) { save.tut = true; persist(); }
  }
  juice(dt);
  draw(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__mtDebug = () => ({ game: scene === "classic" ? CL.game : game, save, scene, MAPDATA, load: [artPending, artTotal, mapDone, fontsDone, loadT] });   // poignée de test uniquement
AUDIO.setSfx(save.set.sfx); AUDIO.setMusic(save.set.mus);

/* ---------- Entrées tactiles / souris ---------- */
function pos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
function tapMenu(p) {
  if (offer) { tapOffer(p); return; }
  if (inRect(p, R.quests)) { scene = 'quests'; return; }
  if (inRect(p, R.ach)) { scene = 'ach'; return; }
  if (inRect(p, R.daily)) { const d = M.dailyStatus(save, localDay()); if (d.can) { const g = M.claimDaily(save, localDay()); persist(); track('daily_claim', { reward: g }); toast('+' + g + ' 🔥 Cendres reçues !'); if (save.set.vib) buzz(20); } return; }
  if (inRect(p, R.gear)) { scene = 'settings'; resetArm = false; return; }
  if (inRect(p, R.story) || inRect(p, R.mstory)) { storyMode = inRect(p, R.mstory) ? 'merge' : 'td'; selLevel = Math.max(0, SL().findIndex(l => unlocked(l.id) && !(SP()[l.id] > 0))); if (selLevel < 0) selLevel = 0; scene = 'story'; return; }
  if (inRect(p, R.inf)) { if (save.infOpen || (save.prog[1] || 0) > 0) newGame(INFINITE); else toast('Termine le niveau 1 pour débloquer l’Abysse'); return; }
  if (inRect(p, R.play)) { if ((save.mprog[1] || 0) > 0) startMerge(null); else toast('Termine le niveau 1 du mode Merge'); return; }
  if (inRect(p, R.ups)) scene = 'ups';
  else if (inRect(p, R.shop)) scene = 'shop';
}
function tapStory(p) {
  if (inRect(p, R.lvBack)) { scene = 'menu'; return; }
  const go = L => storyMode === 'merge' ? startMerge(L) : newGame(L);
  const L = SL()[selLevel];
  for (let i = 0; i < DIFFS.length; i++) if (inRect(p, tierRect(i))) { if (tierOK(L, i)) selTier = i; else toast(i && (SP()[L.id] || 0) > 0 ? 'Termine ce niveau en ' + DIFFS[i - 1].n : 'Termine d’abord ce niveau en Normal'); return; }
  if (inRect(p, R.lvPlay)) { if (unlocked(L.id)) go(L); else toast('Termine le niveau précédent'); return; }
  SL().forEach((l, i) => { const n = nodePos(i); if (Math.hypot(p.x - n.x, p.y - n.y) < 26) { if (selLevel === i && unlocked(l.id)) go(l); else { selLevel = i; selTier = 0; } } });
}
function tapSettings(p) {
  if (inRect(p, R.back)) { scene = 'menu'; resetArm = false; return; }
  const keys = ['sfx', 'mus', 'vib'];
  for (let i = 0; i < 3; i++) if (inRect(p, setRow(i))) {
    save.set[keys[i]] = !save.set[keys[i]]; persist(); AUDIO.setSfx(save.set.sfx); AUDIO.setMusic(save.set.mus); if (save.set.sfx) AUDIO.play('click'); return;
  }
  if (inRect(p, setRow(3))) { save.tut = false; save.spellUsed = false; persist(); toast('Le tutoriel reviendra au niveau 1'); return; }
  if (inRect(p, setRow(4))) {
    if (!resetArm) { resetArm = true; return; }
    save = M.sanitize(null); persist(); resetArm = false; AUDIO.setSfx(true); AUDIO.setMusic(true); toast('Sauvegarde effacée');
  }
}

function tapUps(p) {
  if (inRect(p, R.back)) { scene = 'menu'; return; }
  M.UPGRADES.forEach((u, i) => {
    if (!inRect(p, upBuy(i))) return;
    if (M.buyUpgrade(save, u.id)) { persist(); track('upgrade_buy', { id: u.id, lvl: save.ups[u.id] }); toast(u.name + ' → niveau ' + save.ups[u.id]); buzz(15); }
    else if ((save.ups[u.id] || 0) < u.max) toast('Pas assez de Cendres');
  });
}
function tapShop(p) {
  const P = window.MTPlatform, native = !!(P && P.isNative);
  if (pay) {
    if (inRect(p, R.payOk)) { if (M.buyProduct(save, pay.id)) { persist(); track('purchase_sim', { id: pay.id }); toast(pay.name + ' : reçu !'); buzz(30); } pay = null; }
    else if (inRect(p, R.payNo)) pay = null;
    return;
  }
  if (inRect(p, R.back)) { scene = 'menu'; return; }
  if (inRect(p, R.restore)) {
    if (!native) { toast('Rien à restaurer dans la version web'); return; }
    P.restore().then(r => {
      let n = 0;
      if (r.vip && !save.vip) { save.vip = true; n++; }
      if (r.starter && !save.starter) { save.starter = true; n++; }       // le pack se restaure sans re-créditer les Cendres
      if (n) { persist(); toast('Achats restaurés !'); }
      else toast((r.vip || r.starter) ? 'Déjà à jour' : 'Aucun achat à restaurer');
    }).catch(() => toast('Restauration impossible'));
    return;
  }
  M.PRODUCTS.forEach(pr => {
    const i = M.PRODUCTS.indexOf(pr);
    if (!inRect(p, prodBuy(i)) || (pr.vip && save.vip) || (pr.once && save[pr.id])) return;
    if (!native) { pay = pr; return; }                       // web : modale d'achat simulé
    track('purchase_start', { id: pr.id });
    P.purchase(pr.id).then(r => {                            // natif : vrai achat via RevenueCat
      if (r.ok) { M.buyProduct(save, pr.id); persist(); track('purchase', { id: pr.id }); toast(pr.name + ' : reçu !'); buzz(30); }
      else if (!r.cancelled) toast('Achat impossible pour le moment');
    });
  });
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  AUDIO.unlock();
  const p = pos(e);
  if (scene === 'loading') return;
  if (scene === 'menu') { tapMenu(p); return; }
  if (scene === 'story') { tapStory(p); return; }
  if (scene === 'settings') { tapSettings(p); return; }
  if (scene === 'ups') { tapUps(p); return; }
  if (scene === 'shop') { tapShop(p); return; }
  if (scene === 'quests') { tapQuests(p); return; }
  if (scene === 'ach') { tapAch(p); return; }
  if (ad) return;
  if (paused) { tapPause(p); return; }
  if ((scene === 'classic' ? CL.game.state : game.state) !== 'over' && (scene === 'classic' || (game.state !== 'win')) && inRect(p, R.pause)) { paused = true; return; }
  if ((scene === 'classic' ? CL.game.state : game.state) === 'play' && inRect(p, R.bon)) { paused = true; bonView = true; return; }
  if (scene === 'classic') { CL.down(p, e); return; }
  if (game.state === 'over' || game.state === 'win') {
    const L = game.level, nx = game.state === 'win' && !L.infinite && LEVELS.find(l => l.id === L.id + 1);
    if (nx && inRect(p, R.next)) { selLevel = nx.id - 1; selTier = 0; newGame(nx); }
    else if (game.state === 'over' && !game.revived && !game._doubled && inRect(p, R.revive)) startAd('revive');
    else if (!game._doubled && (game._paid || 0) > 0 && inRect(p, R.dbl)) startAd('double');
    else if (inRect(p, R.retry)) newGame(L);
    else if (inRect(p, R.home)) scene = L.infinite ? 'menu' : 'story';
    return;
  }
  if (game.state === 'choose') { if (!game.rerolled && inRect(p, R.reroll)) { startAd('reroll'); return; } game.choices.forEach((b, i) => { if (inRect(p, cardRect(i))) { game.choose(i); if (save.set.vib) buzz(15); } }); return; }
  if (inRect(p, BTN.summon)) { if (game.summon()) { if (save.set.vib) buzz(10); } else if (game.gold < game.summonCost()) toast('Pas assez d’or'); return; }
  if (inRect(p, BTN.spell)) {
    if (game.castSpell()) { save.spellUsed = true; if (save.set.vib) buzz(40); } else if (game.spellT > 0) toast('Sort en recharge : ' + Math.ceil(game.spellT) + ' s');
    return;
  }
  if (inRect(p, BTN.ad)) { if (game.adLeft > 0) startAd('champion'); return; }
  if (inRect(p, BTN.speed)) { speed = speed === 1 ? 2 : 1; return; }
  const i = slotAt(p, 30);
  if (i >= 0 && game.units[i]) {
    drag = { i, x: p.x, y: p.y, x0: p.x, y0: p.y };
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  } else sel = null;
});
cv.addEventListener('pointermove', e => { if (scene === 'classic') { CL.move(pos(e)); return; } if (drag) { const p = pos(e); drag.x = p.x; drag.y = p.y; } });
cv.addEventListener('pointerup', () => {
  if (scene === 'classic') { CL.up(); return; }
  if (!drag) return;
  const d = drag; drag = null;
  if (Math.hypot(d.x - d.x0, d.y - d.y0) < 8) { sel = { i: d.i, t: 3 }; return; }
  const t = slotAt(d, 34);
  if (t >= 0 && t !== d.i && game.move(d.i, t) === 'merge' && save.set.vib) buzz(25);
});
cv.addEventListener('pointercancel', () => { drag = null; CL.cancel(); });
cv.addEventListener('contextmenu', e => e.preventDefault());
})();
