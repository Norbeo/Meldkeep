/* ============================================================
   MERGE & TOWER — pont avec le natif (Android / iOS via Capacitor)
   - Consentement RGPD (UMP) puis pubs récompensées AdMob
   - Achats intégrés via RevenueCat
   Sur le web, ce fichier ne fait rien : le jeu garde ses pubs/achats simulés.
   Le jeu l'utilise via window.MTPlatform (voir public/game/render.js).
   ============================================================ */
/* Police embarquée : le jeu fonctionne hors ligne et aucune requête n'est envoyée à Google Fonts (RGPD). */
import '@fontsource/fira-sans/latin-500.css';
import '@fontsource/fira-sans/latin-600.css';
import '@fontsource/fira-sans/latin-700.css';
import { Capacitor } from '@capacitor/core';
import { AdMob, AdmobConsentStatus, RewardAdPluginEvents } from '@capacitor-community/admob';
import { Purchases } from '@revenuecat/purchases-capacitor';
import { LocalNotifications } from '@capacitor/local-notifications';

/* ----- À REMPLIR AVANT LA SORTIE ----- */
const CONFIG = {
  // true = pubs de TEST de Google (obligatoire pendant le développement : cliquer sur de vraies pubs
  // avec son propre compte peut faire suspendre le compte AdMob). Passer à false pour la production.
  testing: true,
  adUnits: {
    // Identifiants de TEST publiés par Google (à remplacer par les vôtres dans AdMob)
    android: 'ca-app-pub-3940256099942544/5224354917',
    ios: 'ca-app-pub-3940256099942544/1712485313',
  },
  // Clés publiques du SDK RevenueCat (tableau de bord RevenueCat > Projet > Clés API)
  revenuecat: { android: '', ios: '' },
  vipEntitlement: 'vip',                 // nom de l'« entitlement » du Pass Seigneur dans RevenueCat
  // Correspondance : id interne du jeu -> identifiant du produit dans Google Play / App Store
  products: { starter: 'pack_conquerant', pack_s: 'cendres_150', pack_l: 'cendres_600', vip: 'pass_seigneur' },
};

const platform = Capacitor.getPlatform();           // 'android' | 'ios' | 'web'
const isNative = Capacitor.isNativePlatform();
const packages = {};                                // id produit store -> package RevenueCat
const prices = {};                                  // id produit store -> prix localisé (ex. « 0,99 € »)
let adsReady = false;

async function init() {
  if (!isNative) return;
  try {   // 1) consentement RGPD : doit précéder toute demande de pub
    const info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm();
  } catch (e) { console.warn('[consent]', e); }
  try {   // 2) AdMob (sur iOS, la demande ATT est faite par initialize par défaut)
    await AdMob.initialize({ initializeForTesting: CONFIG.testing });
    adsReady = true;
  } catch (e) { console.warn('[admob]', e); }
  try {   // 3) RevenueCat + prix localisés
    const apiKey = CONFIG.revenuecat[platform];
    if (!apiKey) return;
    await Purchases.configure({ apiKey });
    const offerings = await Purchases.getOfferings();
    const list = (offerings.current && offerings.current.availablePackages) || [];
    for (const p of list) { packages[p.product.identifier] = p; prices[p.product.identifier] = p.product.priceString; }
  } catch (e) { console.warn('[revenuecat]', e); }
}

/* Affiche une pub récompensée. Résout true UNIQUEMENT si la récompense a été gagnée
   (l'événement « Dismissed » seul ne prouve rien). */
async function showRewarded() {
  if (!isNative || !adsReady) return false;
  const handles = [];
  let rewarded = false, done;
  const finished = new Promise(r => { done = r; });
  try {
    const on = async (ev, fn) => handles.push(await AdMob.addListener(ev, fn));
    await on(RewardAdPluginEvents.Rewarded, () => { rewarded = true; });
    await on(RewardAdPluginEvents.Dismissed, () => done(rewarded));
    await on(RewardAdPluginEvents.FailedToLoad, () => done(false));
    await on(RewardAdPluginEvents.FailedToShow, () => done(false));
    await AdMob.prepareRewardVideoAd({ adId: CONFIG.adUnits[platform], isTesting: CONFIG.testing });
    await AdMob.showRewardVideoAd();
    return await finished;
  } catch (e) {
    console.warn('[rewarded]', e); return false;
  } finally {
    handles.forEach(h => { try { h.remove(); } catch (e) {} });
  }
}

async function purchase(id) {
  const pkg = packages[CONFIG.products[id]];
  if (!pkg) return { ok: false, error: 'produit indisponible' };
  try { await Purchases.purchasePackage({ aPackage: pkg }); return { ok: true }; }
  catch (e) { return { ok: false, cancelled: !!(e && e.userCancelled), error: String((e && e.message) || e) }; }
}

async function restore() {
  if (!isNative || !CONFIG.revenuecat[platform]) return { vip: false, starter: false };
  const { customerInfo } = await Purchases.restorePurchases();
  const bought = customerInfo.allPurchasedProductIdentifiers || [];
  return { vip: !!customerInfo.entitlements.active[CONFIG.vipEntitlement], starter: bought.includes(CONFIG.products.starter) };
}

/* Rappel quotidien : une notification locale le lendemain à 18 h 30 (replanifiée à chaque partie, donc jamais
   envoyée à un joueur actif). La permission n'est demandée qu'après une 1re partie terminée. */
async function scheduleReminder() {
  if (!isNative) return false;
  try {
    let st = await LocalNotifications.checkPermissions();
    if (st.display === 'prompt' || st.display === 'prompt-with-rationale') st = await LocalNotifications.requestPermissions();
    if (st.display !== 'granted') return false;
    await LocalNotifications.cancel({ notifications: [{ id: 1 }] });
    const at = new Date(); at.setDate(at.getDate() + 1); at.setHours(18, 30, 0, 0);
    await LocalNotifications.schedule({ notifications: [{ id: 1, title: 'Meldkeep', body: 'Ta récompense du jour et tes missions t\u2019attendent, seigneur ! ⚔️', schedule: { at, allowWhileIdle: true } }] });
    return true;
  } catch (e) { return false; }
}
window.MTPlatform = { isNative, scheduleReminder, init, showRewarded, purchase, restore, price: id => prices[CONFIG.products[id]] || null };
init();
