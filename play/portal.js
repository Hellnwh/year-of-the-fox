/* The one place the game talks to the site that hosts it. On CrazyGames this is their SDK (v3); anywhere else nothing is loaded and every call here quietly does nothing.
   This module finishes starting up before any other part of the game runs, so saves and settings can be read from it straight away. */
const sdk = window.CrazyGames?.SDK || null;
let on = false, live = false, hooks = { sound: () => {} };
const state = { muted: false, ad: false };

if (sdk) {
  try { await sdk.init(); on = sdk.environment === 'crazygames' || sdk.environment === 'local'; } catch (e) { on = false; }
  if (on) {
    try { sdk.game.loadingStart(); } catch (e) { /* loading is still reported by size */ }
    try { state.muted = !!sdk.game.settings.muteAudio; sdk.game.addSettingsChangeListener(v => { state.muted = !!v.muteAudio; hooks.sound(); }); } catch (e) { /* the site has no mute switch here */ }
  }
}

/* saves go to the player's account on the site when there is one, and to this browser otherwise */
const cloud = (name, ...args) => { if (on) try { return [sdk.data[name](...args)]; } catch (e) { /* progress save is not switched on for this game: fall back */ } return null; };
const store = {
  getItem: k => { const r = cloud('getItem', k); return r ? r[0] : localStorage.getItem(k); },
  setItem: (k, v) => { if (!cloud('setItem', k, v)) localStorage.setItem(k, v); },
  removeItem: k => { if (!cloud('removeItem', k)) localStorage.removeItem(k); } };

export const portal = {
  store,
  get on() { return on; },
  /* true while the site wants silence: its own mute switch, or an advert playing */
  get quiet() { return state.muted || state.ad; },
  /* the game hands over the one thing the site needs to reach: its volume */
  hook(h) { hooks = h; hooks.sound(); },
  /* the title screen is up: loading is over */
  loaded() { if (on) try { sdk.game.loadingStop(); } catch (e) { /* not fatal */ } },
  /* called every frame with whether the player is actually playing; the site is only told when that changes */
  play(now) { if (!on || now === live) return; live = now; try { if (now) sdk.game.gameplayStart(); else sdk.game.gameplayStop(); } catch (e) { /* not fatal */ } },
  /* something worth celebrating: used sparingly */
  cheer() { if (on) try { sdk.game.happytime(); } catch (e) { /* not fatal */ } },
  /* a natural break (a season ends, a life ends): the site may show an advert, then the game carries on whatever happened */
  pause(done) {
    if (!on) { done(); return; }
    let over = false; const end = () => { if (over) return; over = true; state.ad = false; hooks.sound(); done(); };
    try { sdk.ad.requestAd('midgame', { adStarted: () => { state.ad = true; hooks.sound(); }, adError: end, adFinished: end }); } catch (e) { end(); }
  } };
