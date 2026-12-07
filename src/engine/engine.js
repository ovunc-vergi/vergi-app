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
  let pendler = i.pendlerOverride ?? Math.ceil(proTag * (i.commuteDays || 0) - 1e-9); // Bescheid rundet auf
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

// § 35a EStG: 20 % der Aufwendungen, haushaltsnahe Dienstleistungen max. 4.000 €, Handwerker max. 1.200 €
export function ermaessigung35a(haushaltsnah = 0, handwerker = 0) {
  return cents(Math.min(0.2 * haushaltsnah, 4000) + Math.min(0.2 * handwerker, 1200));
}

// Zusammenveranlagung (Splittingtarif), kinderlos. kirchensteuerSatz: 0 | 0.08 | 0.09.
// a / b: je Person Lohnsteuerbescheinigung-Felder + Werbungskosten-Felder (siehe estimate).
export function estimateJoint({ year, a, b, lohnersatz = 0, haushaltsnahe = 0, handwerker = 0, spenden = 0, kirchensteuerSatz = 0 }) {
  const p = params(year);
  const persons = [a, b];
  const wk = persons.map((x) => werbungskosten(year, x));
  const v = persons.map((x) => vorsorge(year, x));
  // Einkünfte je Person auf volle Euro abgerundet (wie im Bescheid)
  const einkuenfte = persons.map((x, k) => Math.floor((x.brutto || 0) - wk[k].angesetzt));
  const altersvorsorge = v[0].altersvorsorge + v[1].altersvorsorge;
  const basisNetto = v[0].basisNetto + v[1].basisNetto;
  const alv = persons.reduce((sum, x) => sum + Math.ceil(x.av || 0), 0);
  const cap = persons.reduce((sum, x) => sum + (((x.kvAGZuschuss || 0) > 0 || (x.pvAGZuschuss || 0) > 0) ? p.sonstigeHoechstbetragMitZuschuss : p.sonstigeHoechstbetragOhneZuschuss), 0);
  const sonstige = Math.max(Math.min(basisNetto + alv, cap), basisNetto);
  const vorsorgeSumme = altersvorsorge + sonstige;
  const einkSumme = einkuenfte[0] + einkuenfte[1];
  let kist = 0, pausch = 0, zvE = 0, prog, erm, est;
  for (let n = 0; n < 25; n++) {
    pausch = Math.max(2 * p.sonderausgabenPauschbetrag, kist + spenden);
    zvE = Math.max(0, einkSumme - vorsorgeSumme - pausch);
    prog = steuerMitProgression(year, zvE, lohnersatz, true);
    erm = Math.min(ermaessigung35a(haushaltsnahe, handwerker), prog.steuer);
    est = Math.max(0, prog.steuer - Math.floor(erm));
    const neu = cents(est * kirchensteuerSatz);
    if (Math.abs(neu - kist) < 0.005) { kist = neu; break; }
    kist = neu;
  }
  const soliSchuld = soli(year, est, true);
  const geschuldet = cents(est + soliSchuld + kist);
  const gezahlt = cents(persons.reduce((sum, x) => sum + Math.round(x.lohnsteuer || 0) + (x.soli || 0) + (x.kirchensteuer || 0), 0));
  return {
    werbungskosten: wk, vorsorge: { altersvorsorge, sonstige, basisNetto, summe: vorsorgeSumme }, einkuenfte,
    sonderausgabenPauschale: pausch, zvE, tarifSteuer: prog.steuer, progressionsSatz: prog.satz, ermaessigung: erm,
    einkommensteuer: est, soli: soliSchuld, kirchensteuer: kist, geschuldet, gezahlt, erstattung: cents(gezahlt - geschuldet), warnings: [],
  };
}
