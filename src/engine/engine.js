import { YEARS, SOLI_SATZ, SOLI_MILDERUNG } from "./years.js";

function params(year) {
  const p = YEARS[year];
  if (!p) throw new Error(`Desteklenmeyen vergi yılı: ${year}`);
  return p;
}
function need(p, key, year) {
  if (p[key] === null || p[key] === undefined) throw new Error(`${year} için '${key}' henüz doğrulanmadı`);
  return p[key];
}
const cents = (x) => Math.round(x * 100) / 100;
const floorCents = (x) => Math.floor(x * 100 + 1e-6) / 100; // Soli wird auf volle Cent abgerundet (laut Bescheid)

// § 32a EStG – Grundtarif. zvE ve sonuç tam euroya aşağı yuvarlanır.
export function einkommensteuer(year, zvE) {
  const p = params(year);
  const x = Math.floor(zvE);
  let t;
  if (x <= p.grundfreibetrag) t = 0;
  else if (x <= p.zone2End) { const y = (x - p.grundfreibetrag) / 10000; t = (p.a2 * y + 1400) * y; }
  else if (x <= p.zone3End) { const z = (x - p.zone2End) / 10000; t = (p.a3 * z + 2397) * z + p.c3; }
  else if (x <= p.zone4End) t = 0.42 * x - p.k4;
  else t = 0.45 * x - p.k5;
  return Math.floor(t);
}

export function soli(year, est, zusammen = false) {
  const p = params(year);
  const grenze = p.soliFreigrenze * (zusammen ? 2 : 1);
  if (est <= grenze) return 0;
  return floorCents(Math.min(SOLI_SATZ * est, SOLI_MILDERUNG * (est - grenze)));
}

export function werbungskosten(year, i) {
  const p = params(year);
  const km = Math.floor(i.commuteKm || 0);
  const proTag = Math.min(km, 20) * p.entfernungBis20km + Math.max(km - 20, 0) * p.entfernungAb21km;
  let pendler = i.pendlerOverride ?? proTag * (i.commuteDays || 0);
  if (i.commuteByCar === false) pendler = Math.min(pendler, p.entfernungMaxOhneAuto);
  const homeoffice = Math.min(i.homeofficeDays || 0, p.homeofficeMaxTage) * p.homeofficeProTag;
  const einzeln = pendler + homeoffice + (i.arbeitsmittel || 0) + (i.fortbildung || 0) + (i.sonstigeWerbungskosten || 0);
  return { pendler, homeoffice, einzeln, angesetzt: Math.max(p.arbeitnehmerPauschbetrag, einzeln) };
}

// Vorsorgeaufwendungen aus der Lohnsteuerbescheinigung (Zeilen 22a, 23a, 24a, 24c, 25, 26, 27).
// Rundung wie im Bescheid: eigene Beiträge aufrunden, steuerfreie AG-Anteile abrunden.
export function vorsorge(year, i) {
  const p = params(year);
  const rvAN = Math.ceil(i.rvAN || 0);
  const rvAG = Math.floor(i.rvAG || 0);
  const basisRV = Math.min(rvAN + rvAG, need(p, "altersvorsorgeHoechstbetrag", year));
  const altersvorsorge = Math.ceil(basisRV * p.altersvorsorgeProzent - 1e-9) - rvAG; // aufrunden (Bescheid 2021/2022)

  const kv = Math.ceil(i.kv || 0);
  const kuerzung = Math.floor(Math.max(0, (i.kv || 0) - (i.kvAGZuschuss || 0)) * (i.krankengeldKuerzung ?? 0.04));
  const pv = Math.ceil(i.pv || 0);
  const agErstattung = Math.floor(i.kvAGZuschuss || 0) + Math.floor(i.pvAGZuschuss || 0);
  const basisNetto = Math.max(0, kv - kuerzung + pv - agErstattung);

  const alv = Math.ceil(i.av || 0);
  const mitZuschuss = (i.kvAGZuschuss || 0) > 0 || (i.pvAGZuschuss || 0) > 0;
  const cap = mitZuschuss ? p.sonstigeHoechstbetragMitZuschuss : p.sonstigeHoechstbetragOhneZuschuss;
  // Basis-KV/PV sind immer voll abziehbar; ALV u. a. füllen nur bis zum Höchstbetrag auf
  const sonstige = Math.max(Math.min(basisNetto + alv, cap), basisNetto);
  return { altersvorsorge, kuerzung, basisNetto, sonstige, summe: altersvorsorge + sonstige };
}

// Steuerklasse I / Grundtarif, kinderlos. kirchensteuerSatz: 0 | 0.08 | 0.09
export function estimate(i) {
  const p = params(i.year);
  const wk = werbungskosten(i.year, i);
  const v = vorsorge(i.year, i);
  const vorsorgeAnsatz = i.vorsorgeOverride ?? v.summe;

  const satz = i.kirchensteuerSatz || 0;
  let kist = 0, est = 0, zvE = 0, pausch = p.sonderausgabenPauschbetrag, satzProg = null;
  for (let n = 0; n < 25; n++) {
    pausch = Math.max(p.sonderausgabenPauschbetrag, kist + (i.spenden || 0));
    zvE = Math.max(0, Math.floor(i.brutto - wk.angesetzt - vorsorgeAnsatz - pausch));
    const prog = steuerMitProgression(i.year, zvE, i.lohnersatz || 0, false);
    est = prog.steuer; satzProg = prog.satz;
    const neu = cents(est * satz);
    if (Math.abs(neu - kist) < 0.005) { kist = neu; break; }
    kist = neu;
  }

  const soliSchuld = soli(i.year, est);
  const geschuldet = cents(est + soliSchuld + kist);
  const gezahlt = cents(Math.round(i.lohnsteuer || 0) + (i.soli || 0) + (i.kirchensteuer || 0));

  const warnings = [];
  if (p.unverified?.includes("soliFreigrenze") && est < p.soliFreigrenze * 1.87) {
    warnings.push("Soli-Freigrenze dieses Jahres ist noch nicht verifiziert");
  }
  return {
    werbungskosten: wk, vorsorge: v, vorsorgeAnsatz, sonderausgabenPauschale: pausch,
    zvE, einkommensteuer: est, progressionsSatz: satzProg, soli: soliSchuld, kirchensteuer: kist,
    geschuldet, gezahlt, erstattung: cents(gezahlt - geschuldet), warnings,
  };
}

// Splittingtarif (Zusammenveranlagung): doppelte Steuer auf das halbe Einkommen
export function einkommensteuerSplitting(year, zvE) {
  return 2 * einkommensteuer(year, Math.floor(zvE / 2));
}

// Progressionsvorbehalt (§ 32b EStG): Steuersatz aus zvE + Lohnersatz, angewandt auf zvE
export function steuerMitProgression(year, zvE, lohnersatz, splitting = false) {
  const f = (z) => (splitting ? einkommensteuerSplitting(year, z) : einkommensteuer(year, z));
  if (!lohnersatz) return { steuer: f(zvE), satz: null };
  const gesamt = Math.floor(zvE + lohnersatz);
  const satz = Math.floor((f(gesamt) / gesamt) * 1e6) / 1e6;
  return { steuer: Math.floor(zvE * satz), satz };
}
