/* Menus, settings, first steps and the fox's field notes. Everything here is ordinary page furniture; the game hands in what it needs. */
import { portal } from './portal.js';
const $ = id => document.getElementById(id), KEY = 'emberwick-prefs-v1';
export const DEFAULTS = { graphics: 'auto', bright: 1, fov: 55, fps: false, volume: 0.8, sens: 1, invert: false, follow: true, creep: 'hold', calm: true, steps: true };
export const prefs = { ...DEFAULTS, done: {}, notes: {}, foxes: {}, tally: { voles: 0, leaps: 0, meals: 0, dens: 0, stores: 0, days: 0, seasons: 0 } };
try { const d = JSON.parse(portal.store.getItem(KEY)); if (d && typeof d === 'object') { for (const k in DEFAULTS) if (typeof d[k] === typeof DEFAULTS[k]) prefs[k] = d[k]; for (const k of ['done', 'notes', 'tally', 'foxes']) if (d[k] && typeof d[k] === 'object') Object.assign(prefs[k], d[k]); } } catch (e) { /* storage unavailable: settings last for this visit */ }
let keepT = 0; export function keep() { clearTimeout(keepT); keepT = setTimeout(() => { try { portal.store.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* storage unavailable */ } }, 250); }

/* ---------- what the fox has met ---------- */
export const NOTES = [
  ['fox', 'Red fox', 'Buries spare food in shallow holes and comes back for it days later.', 'Other dens are marked on your map.'],
  ['rabbit', 'Rabbit', 'Thumps a hind foot on the ground to warn the rest of the warren.', 'Open grass, most of all at dawn and dusk.'],
  ['vole', 'Vole', 'Keeps runways through the grass and tunnels under the snow, out of sight all winter.', 'Creep with C and listen.'],
  ['fish', 'Fish', 'Red foxes have been filmed fishing, snatching fish out of the shallows.', 'Shallow water by the shore.'],
  ['deer', 'Red deer', 'A stag sheds his antlers every year and grows a new pair, in velvet, within months.', 'Meadows early and late, shade at noon.'],
  ['wolf', 'Wolf', 'A pack is a family: two parents and their grown young, hunting together.', 'They wake at night.'],
  ['bison', 'Bison', 'Swings its great head from side to side to plough snow off the grass.', 'Open plains.'],
  ['bear', 'Brown bear', 'In most places it eats far more roots, berries and grass than meat.', 'Deep woods.'],
  ['boar', 'Wild boar', 'Piglets are born striped, and lose the stripes after a few months.', 'Thick woodland.'],
  ['mammoth', 'Woolly mammoth', 'The last of them lived on an Arctic island until about four thousand years ago.', 'The far north, in winter.'],
  ['eagle', 'Eagle', 'Folds its wings and falls on its prey at well over 150 km an hour.', 'Circling the highest peaks by day.'],
  ['swallow', 'Swallow', 'Drinks without landing, skimming the water with an open beak.', 'Over lakes in spring and summer.'],
  ['geese', 'Wild geese', 'Fly in a V so that each bird rides the lift from the one ahead.', 'High overhead in spring and autumn.'],
  ['butterfly', 'Butterfly', 'Tastes with its feet: landing on a leaf tells it what the leaf is.', 'Wherever flowers grow thickly.'],
  ['snake', 'Grass snake', 'Foxes eat snakes and lizards when they come across them basking.', 'Open sunny ground, in summer.'],
  ['rain', 'Rain', 'Earthworms come to the surface when the ground is soaked, which makes a wet day a good day for a fox. Butterflies and most small birds sit it out.', 'Spring, summer and autumn; short storms on the plains.'],
  ['frog', 'Frog', 'Foxes take frogs, lizards and anything else small that moves at the water’s edge.', 'Wet ground by the water, spring and summer.'],
  ['crabs', 'Shore crab', 'Coastal foxes work the tideline for crabs, shellfish and whatever washes up.', 'Wet sand on the Summer Coast.'],
  ['bird', 'Small birds', 'Usually taken on the ground: creep into a feeding flock and spring as it lifts.', 'Flocks feeding on open ground.'],
  ['worms', 'Earthworms', 'A staple, not a snack: on wet nights a fox may eat little else.', 'Short open grass, spring to autumn.'],
  ['beetles', 'Beetles and grasshoppers', 'The first prey a cub catches for itself, from about four weeks old.', 'In the grass, summer and autumn.'],
  ['eggs', 'Eggs', 'Spare eggs are buried one by one and dug up weeks later.', 'Ground nests near water, in spring.'],
  ['fruit', 'Windfall fruit', 'In autumn fruit and berries can make up most of what a fox eats.', 'Under the trees, in autumn.'],
  ['duck', 'Duck', 'A duckling follows the first moving thing it sees after hatching.', 'Quiet water.'],
  ['zebra', 'Plains zebra', 'No two have the same stripes.', 'Serengeti.'],
  ['elephant', 'African elephant', 'Talks in rumbles too low for people to hear, which carry for kilometres.', 'Serengeti.'],
  ['swan', 'Swan', 'Swans keep in pairs and hold their water. A swan will not run from a fox: it hisses and turns its back.', 'The larger lakes.'],
  ['songbirds', 'Songbirds', 'Cardinals, jays and chickadees keep to the crowns of the fruit trees, where no fox can reach. They are what you hear at first light.', 'Fruit trees, spring to autumn.'],
  ['crane', 'Crane', 'A crane stands in the shallows for minutes without moving, then takes a frog or a small fish with one stab. Come too close and it lifts off and settles further along the shore.', 'Lake and pond margins, spring to autumn.'],
  ['owl', 'Owl', 'An owl hunts by ear from a perch, and takes voles from the same grass the fox works. Its hoot carries a long way on a still night.', 'The northern woods, after dark.'],
  ['falcon', 'Kestrel', 'The kestrel hovers head to wind over open grass, holding still in the air while it watches for voles.', 'Open ground, by day.'],
  ['jackal', 'Black-backed jackal', 'Jackals live in pairs. They course hares for themselves, and when lions kill they wait at a distance until the pride has finished, then clean up.', 'Serengeti.'],
  ['lion', 'Lion', 'The lionesses do most of the hunting, and they hunt together.', 'Serengeti.'],
  ['aurora', 'Northern lights', 'Particles from the sun, striking the air a hundred kilometres up.', 'Winter nights.'],
];
let G = null, stack = [], home = null, asking = null;
export const openScreen = () => stack[stack.length - 1] || null;
export function note(key) { if (prefs.notes[key]) return false; const n = NOTES.find(q => q[0] === key); if (!n) return false; prefs.notes[key] = true; keep(); G?.say(`New in your field notes: ${n[1]}. ${n[2]}`, 9); count(); return true; }
/* what you have watched each animal do */
const SEEN = { hunt: 'hunting', kill: 'making a kill', miss: 'a hunt that failed', spot: 'spotting a hunter in time', mob: 'turning on a hunter', ring: 'a ring of horns', steal: 'stealing a kill', scavenge: 'scavenging', hoist: 'hauling a kill into a tree', drink: 'drinking at dawn or dusk', wallow: 'spending the day in the water', shelter: 'sheltering from rain', rest: 'sleeping', play: 'young at play' };
export function saw(key, what) { const s = (prefs.seen ||= {})[key] ||= []; if (s.includes(what)) return; if (!prefs.notes[key]) note(key); s.push(what); keep(); }
export function tally(key, by = 1) { prefs.tally[key] = (prefs.tally[key] || 0) + by; keep(); }
const count = () => { const n = NOTES.filter(q => prefs.notes[q[0]]).length; $('notesCount').textContent = `${n} of ${NOTES.length}`; };
function drawNotes() {
  const t = prefs.tally, s = G.stats(), cell = (v, l) => `<div><b>${v}</b>${l}</div>`; $('tally').innerHTML = cell(s.season, 'furthest season') + cell(Object.values(prefs.seen || {}).reduce((n, s) => n + s.length, 0), 'behaviours watched') + cell(t.days, 'dawns seen') + cell(t.meals, 'meals for the cubs') + cell(`${t.voles} / ${t.leaps}`, 'voles caught / leaps') + cell(t.dens, 'dens dug') + cell(t.stores, 'stores buried');
  const list = $('noteList'); list.textContent = ''; for (const [key, name, fact, where] of NOTES) { const met = !!prefs.notes[key], d = document.createElement('div'), b = document.createElement('b'), sp = document.createElement('span'); d.className = 'note' + (met ? '' : ' unmet'); b.textContent = met ? name : 'Not met yet'; sp.textContent = met ? fact : where; d.append(b, sp); const seen = prefs.seen?.[key]; if (seen?.length) { const em = document.createElement('em'); em.textContent = 'Watched: ' + seen.map(k => SEEN[k]).join(' · '); d.append(em); } list.append(d); }
}

/* ---------- the foxes: who you can be, where each one lives, and how each is earned ---------- */
const FOXES = [
  { key: 'red', name: 'Red fox', land: 'The northern woods', about: 'The fox this story starts with. Four seasons in woods, meadow and coast: spring young, summer shallows, the autumn rush, and a winter among mammoth and bison.' },
  { key: 'arctic fox', name: 'Arctic fox', mission: 'Live through your first winter as a red fox', best: 4, points: 400 },
  { key: 'bat-eared fox', name: 'Bat-eared fox', mission: 'Raise a litter through a whole year', best: 8, points: 900 }];
/* survival is the only score: every dawn you live to see, every meal, every season completed */
export const points = () => { const t = prefs.tally; return (t.days || 0) * 10 + (t.meals || 0) * 2 + (t.seasons || 0) * 40; };
const foxOf = W => FOXES.find(f => f.key === (W.far ? W.fox.name : 'red'));
const open1 = (f, s) => !f.mission || !!prefs.foxes[f.key] || s.best >= f.best || points() >= f.points || (s.at >= s.biome0 && foxOf(G.lands()[1 + (s.at - s.biome0) % s.biomes]) === f);
/* called when something has been survived: returns the names of any fox that has just been earned */
export function unlocks() { const s = G.stats(), got = []; for (const f of FOXES) if (f.mission && !prefs.foxes[f.key] && open1(f, s)) { prefs.foxes[f.key] = true; got.push(f.name); } if (got.length) keep(); return got; }
function drawAtlas() {
  unlocks(); const list = $('landList'), here = G.here(), s = G.stats(), pts = points(), el = (t, text, cls) => { const e = document.createElement(t); if (text) e.textContent = text; if (cls) e.className = cls; return e; }; list.textContent = '';
  list.append(el('p', `Survival points: ${pts}. Ten for every dawn you live to see, two for every meal, forty for every season completed.`, 'dim'));
  for (const W of G.lands().sort((a, b) => FOXES.indexOf(foxOf(a)) - FOXES.indexOf(foxOf(b)))) { const f = foxOf(W); if (!f) continue; const mine = here >= 0 && (W.far ? here >= s.biome0 && (here - s.biome0) % s.biomes === W.index - s.biome0 : here < s.biome0), ok = open1(f, s), d = el('div', '', 'land' + (mine ? ' here' : '')), top = el('div'), go = el('button', mine ? 'You are this fox' : ok ? 'Live as this fox' : 'Locked'); go.type = 'button'; go.disabled = mine || !ok; if (!ok) d.style.opacity = '0.72';
    top.append(el('b', f.name), el('small', W.far ? `${W.name}, ${W.base.where}` : f.land)); d.append(top, el('span', W.far ? W.base.about : f.about), el('em', 'Neighbours: ' + [...new Set(W.fauna.map(q => G.kindName(q[0]).split(',')[0]))].join(', ') + (W.far && !W.base.deer && W.base.deer !== undefined ? '' : ', ' + (W.base.deerName || 'red deer')) + '.'));
    if (f.mission) d.append(el('em', ok ? `Earned: ${f.mission.toLowerCase()}, or ${f.points} survival points.` : `To unlock: ${f.mission.toLowerCase()}, or reach ${f.points} survival points. You have ${pts}.`));
    go.addEventListener('click', async () => { if (G.playing() && !await ask(`Live as the ${f.name.toLowerCase()} in ${W.far ? W.name : 'the northern woods'}? Your dens, stores and meals in this land stay behind. Field notes and survival points come with you.`, 'Go')) return; G.travel(W.far ? W.index : s.best); }); d.append(go); list.append(d); }
}


/* ---------- first steps ---------- */
/* one at a time: a new player is shown the next thing to try and nothing else */
const STEPS = [['move', 'Click the game, then walk with W\u00a0A\u00a0S\u00a0D. The mouse looks around'], ['scent', 'Press Q to sniff. It shows where food is'], ['feed', 'Walk up to the food and press E to eat'], ['creep', 'Hold C to creep up on something alive'], ['catch', 'Click to pounce and bite']];
export function step(key) { if (prefs.done[key]) return; prefs.done[key] = true; keep(); drawSteps(); if (STEPS.every(s => prefs.done[s[0]])) { G?.say('You know the basics now. Everything else is in How to play, under Esc.', 8); setTimeout(drawSteps, 6000); } }
export function drawSteps() { const left = STEPS.filter(s => !prefs.done[s[0]]), all = !left.length, el = $('steps'); el.hidden = !prefs.steps || all && !el.dataset.fresh || !G?.inLife(); el.dataset.fresh = all ? '' : '1'; const ol = $('stepList'), li = document.createElement('li'); ol.textContent = ''; li.textContent = all ? 'You know the basics' : left[0][1]; if (all) li.className = 'done'; ol.append(li); el.querySelector('b').textContent = all ? 'First steps' : `First steps · ${STEPS.length - left.length + 1} of ${STEPS.length}`; }

/* ---------- settings ---------- */
const fields = { pGraphics: 'graphics', pBright: 'bright', pFov: 'fov', pFps: 'fps', pVolume: 'volume', pSens: 'sens', pInvert: 'invert', pFollow: 'follow', pCreep: 'creep', pCalm: 'calm', pSteps: 'steps' }, show = { bright: v => Math.round(v * 100) + '%', fov: v => v + '°', volume: v => Math.round(v * 100) + '%', sens: v => v.toFixed(2) + '×' };
function fill() { for (const id in fields) { const el = $(id), k = fields[id]; if (el.type === 'checkbox') el.checked = prefs[k]; else el.value = prefs[k]; const o = el.parentElement.querySelector('output'); if (o) o.textContent = show[k](+prefs[k]); } $('bFull').textContent = document.fullscreenElement ? 'Turn off' : 'Turn on'; }
function wire() {
  for (const id in fields) { const el = $(id), k = fields[id]; el.addEventListener('input', () => { prefs[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value; fill(); keep(); G.apply(k); if (k === 'steps') drawSteps(); }); }
  $('bFull').addEventListener('click', async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch (e) { $('bFull').textContent = 'Not allowed here'; return; } fill(); }); document.addEventListener('fullscreenchange', fill);
  $('bDefaults').addEventListener('click', () => { Object.assign(prefs, DEFAULTS); fill(); keep(); for (const k in DEFAULTS) G.apply(k); drawSteps(); });
  $('bSpeed').addEventListener('click', () => { $('fps').textContent = 'Testing… this takes about fifteen seconds.'; setTimeout(async () => { $('fps').textContent = await G.speedTest(); }, 60); });
  $('bStepsOff').addEventListener('click', () => { prefs.steps = false; keep(); drawSteps(); G.say('First steps hidden. You can bring them back in Settings.', 5); });
}

/* ---------- moving between screens ---------- */
function open(id) { if (id === 'notes') drawNotes(); if (id === 'atlas') drawAtlas(); if (id === 'settings') fill(); if (!stack.length) { home = !$('title').hidden ? 'title' : !$('pause').hidden ? 'pause' : null; if (home) $(home).hidden = true; } else $(stack[stack.length - 1]).hidden = true; stack.push(id); $(id).hidden = false; $(id).querySelector('[data-back]').focus(); }
export function back() { if (asking) { asking(false); return true; } const id = stack.pop(); if (!id) return false; $(id).hidden = true; const to = stack[stack.length - 1] || home; if (to) { $(to).hidden = false; (to === 'pause' ? $('bResume') : $(to).querySelector('.item:not(:disabled):not([hidden])'))?.focus(); } return true; }
export function closeAll() { while (stack.length) $(stack.pop()).hidden = true; home = null; }
export function ask(text, yes = 'Yes') { return new Promise(res => { $('askText').textContent = text; $('askYes').textContent = yes; $('ask').hidden = false; $('askNo').focus(); asking = v => { asking = null; $('ask').hidden = true; res(v); }; }); }
$('askYes').addEventListener('click', () => asking?.(true)); $('askNo').addEventListener('click', () => asking?.(false));
/* arrow keys walk the menus */
addEventListener('keydown', e => { if (e.code !== 'ArrowDown' && e.code !== 'ArrowUp') return; const scr = [...document.querySelectorAll('.menu')].find(s => !s.hidden); if (!scr || stack.length || asking) return; const items = [...scr.querySelectorAll('.item:not(:disabled):not([hidden])')]; if (!items.length) return; e.preventDefault(); const i = items.indexOf(document.activeElement); items[(i + (e.code === 'ArrowDown' ? 1 : items.length - 1) + (i < 0 && e.code === 'ArrowUp' ? 1 : 0)) % items.length].focus(); });

export function init(ctx) { G = ctx; wire(); fill(); count(); document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open))); document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', back)); document.querySelectorAll('.panel').forEach(p => p.addEventListener('pointerdown', e => { if (e.target === p) back(); })); }
export const ready = () => document.querySelectorAll('#title .item').forEach(b => { b.disabled = false; });
