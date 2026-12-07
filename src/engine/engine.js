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


// Selbständige Einkünfte (Anlage S / G) nach EÜR: Betriebseinnahmen - Betriebsausgaben
// Betriebsfahrten mit eigenem Pkw 0,30 €/km; Homeoffice-Tagespauschale gemeinsam mit der Arbeitnehmer-Pauschale gedeckelt.
export function selbstaendig(year, i) {
  const p = params(year);
  const einnahmen = i.einnahmen || 0, ausgaben = i.ausgaben || 0;
  const fahrten = cents((i.betriebKm || 0) * 0.3);
  const frei = Math.max(0, p.homeofficeMaxTage - Math.min(i.homeofficeDays || 0, p.homeofficeMaxTage));
  const homeoffice = Math.min(i.selbstHomeofficeDays || 0, frei) * p.homeofficeProTag;
  const gewinn = cents(einnahmen - ausgaben - fahrten - homeoffice);
  const aktiv = einnahmen > 0 || ausgaben > 0;
  return { einnahmen, ausgaben, fahrten, homeoffice, gewinn, aktiv, gewerbeUeberFreibetrag: !!i.gewerbe && gewinn > 24500 };
}
const wkAnsatz = (i, wk) => ((i.brutto || 0) > 0 ? wk.angesetzt : 0); // ohne Arbeitslohn kein Arbeitnehmer-Pauschbetrag

// --- Weitere Einkünfte und Abzüge ----------------------------------------------------
// Besteuerungsanteil der gesetzlichen Rente (§ 22 Nr. 1 S. 3 a aa EStG) nach Jahr des Rentenbeginns, Stand Wachstumschancengesetz
export function besteuerungsanteil(beginn) {
  const y = Math.floor(beginn || 0);
  if (y <= 2005) return 50;
  if (y <= 2020) return 50 + 2 * (y - 2005);
  if (y <= 2022) return 80 + (y - 2020);
  return Math.min(100, 82 + 0.5 * (y - 2022));
}
export const RENTNER_PAUSCHBETRAG = 102; // Werbungskosten-Pauschbetrag für Renten (§ 9a Nr. 3 EStG)

// Anlage R: Rentenfreibetrag wird aufgerundet, der Rest ist steuerpflichtig (vereinfacht: ohne spätere Rentenanpassungen).
// Türkische gesetzliche Rente (SGK/Bağ-Kur), DBA Türkei Art. 18: bis 10.000 € brutto pro Jahr in Deutschland steuerpflichtig, der übersteigende Teil
// ist in Deutschland frei (Progressionsvorbehalt). Quelle: IWW 2015 nach BMF 11.12.2014, nicht an aktueller Quelle geprüft.
export const DBA_TR_GRENZE = 10000;
export function rentenEinkuenfte(i) {
  const rente = i.rente || 0;
  const anteil = rente > 0 ? besteuerungsanteil(i.renteBeginn) : 0;
  const freibetrag = rente > 0 ? Math.ceil((rente * (100 - anteil)) / 100 - 1e-9) : 0;
  const steuerpflichtig = Math.max(0, rente - freibetrag);
  const ar = i.auslandRente || 0;
  let ausland = { rente: 0, anteil: 0, deutsch: 0, progression: 0 };
  if (ar > 0) {
    const an = besteuerungsanteil(i.auslandRenteBeginn);
    const gesamt = Math.max(0, ar - Math.ceil((ar * (100 - an)) / 100 - 1e-9));
    const anteilDE = Math.min(1, DBA_TR_GRENZE / ar);
    ausland = { rente: ar, anteil: an, deutsch: cents(gesamt * anteilDE), progression: cents(gesamt * (1 - anteilDE)) };
  }
  const summe = steuerpflichtig + ausland.deutsch;
  return { rente, anteil, freibetrag, steuerpflichtig, ausland, einkuenfte: summe > 0 ? Math.max(0, summe - RENTNER_PAUSCHBETRAG) : 0 };
}
// Beträge für den Progressionsvorbehalt aus Auslandseinkünften (steuerfrei) und dem DBA-freien Teil türkischer Renten
export const progZusatz = (x) => (x.auslandFrei || 0) + rentenEinkuenfte(x).ausland.progression;

// Anlage V: Überschuss der Mieteinnahmen über die Werbungskosten (inkl. AfA, Zinsen); Verlust möglich
export function vermietung(i) {
  const einnahmen = i.mieteEinnahmen || 0, ausgaben = i.mieteAusgaben || 0;
  return { einnahmen, ausgaben, einkuenfte: cents(einnahmen - ausgaben), aktiv: einnahmen > 0 || ausgaben > 0 };
}

// Pauschbetrag für Menschen mit Behinderungen (§ 33b EStG ab 2021). hilflos = Merkzeichen H, Bl oder TBl.
const BEHINDERTEN_PB = { 20: 384, 30: 620, 40: 860, 50: 1140, 60: 1440, 70: 1780, 80: 2120, 90: 2460, 100: 2840 };
export function behindertenPauschbetrag(gdb, hilflos = false) {
  if (hilflos) return 7400;
  const g = Math.min(100, Math.floor((gdb || 0) / 10) * 10);
  return BEHINDERTEN_PB[g] || 0;
}

// Sparer-Pauschbetrag (§ 20 Abs. 9 EStG): 801 € bis 2022, 1.000 € ab 2023 (Zusammenveranlagung das Doppelte)
export function sparerPauschbetrag(year, zusammen = false) {
  return (year >= 2023 ? 1000 : 801) * (zusammen ? 2 : 1);
}

// Abgeltungsteuer 25 % (mit Kirchensteuer: 25 / (1 + 0,25 × Satz)), Soli 5,5 % darauf
export function abgeltungsteuer(base, kirchensteuerSatz = 0) {
  const st = floorCents(Math.max(0, base) * 0.25 / (1 + 0.25 * kirchensteuerSatz));
  const kist = floorCents(st * kirchensteuerSatz);
  const so = floorCents(st * SOLI_SATZ);
  return { base: Math.max(0, base), st, soli: so, kist, summe: cents(st + so + kist) };
}

// Günstigerprüfung (§ 32d Abs. 6 EStG): Kapitalerträge entweder pauschal mit 25 % oder im normalen Tarif besteuern, je nachdem was weniger ist.
// calc(extraZvE) rechnet das Ergebnis mit zusätzlichem zu versteuerndem Einkommen.
function mitKapital(kap, kirchensteuerSatz, calc) {
  if (!(kap.summe > 0) && !(kap.gezahlt > 0)) return calc(0);
  const base = Math.max(0, cents(kap.summe - kap.pausch));
  const abg = abgeltungsteuer(base, kirchensteuerSatz);
  const fin = (R, zusatz, modus) => {
    const geschuldet = cents(R.geschuldet + zusatz);
    const gezahlt = cents(R.gezahlt + (kap.gezahlt || 0));
    return { ...R, geschuldet, gezahlt, erstattung: cents(gezahlt - geschuldet), kapital: { summe: kap.summe, pauschbetrag: Math.min(kap.summe, kap.pausch), base, modus, abgeltung: modus === "abgeltung" ? abg : null, gezahlt: kap.gezahlt || 0 } };
  };
  const A = fin(calc(0), abg.summe, "abgeltung");
  if (!(base > 0)) return A;
  const B = fin(calc(base), 0, "tarif");
  return B.geschuldet < A.geschuldet ? { ...B, kapital: { ...B.kapital, ersparnis: cents(A.geschuldet - B.geschuldet) } } : A;
}

// Vorsorgeaufwendungen aus der Lohnsteuerbescheinigung (Zeilen 22a, 23a, 24a, 24c, 25, 26, 27).
// Rundung wie im Bescheid: eigene Beiträge aufrunden, steuerfreie AG-Anteile abrunden.
export function vorsorge(year, i) {
  const p = params(year);
  const rvAN = Math.ceil(i.rvAN || 0);
  const rvAG = Math.floor(i.rvAG || 0);
  const basisrente = Math.ceil(i.basisrente || 0);
  const basisRV = Math.min(rvAN + rvAG + basisrente, need(p, "altersvorsorgeHoechstbetrag", year));
  const altersvorsorge = Math.ceil(basisRV * p.altersvorsorgeProzent - 1e-9) - rvAG; // aufrunden (Bescheid 2021/2022)

  const kv = Math.ceil(i.kv || 0);
  const nurRente = ((i.rente || 0) > 0 || (i.auslandRente || 0) > 0) && !((i.brutto || 0) > 0) && !((i.einnahmen || 0) > 0); // Rentner haben keinen Krankengeldanspruch: keine 4 %-Kürzung
  const kuerzung = Math.floor(Math.max(0, (i.kv || 0) - (i.kvAGZuschuss || 0)) * (i.krankengeldKuerzung ?? (nurRente ? 0 : 0.04)));
  const pv = Math.ceil(i.pv || 0);
  const agErstattung = Math.floor(i.kvAGZuschuss || 0) + Math.floor(i.pvAGZuschuss || 0);
  const kvEigen = Math.ceil((i.kvEigen || 0) + (i.renteKvPv || 0)); // selbst gezahlte Basis-KV/PV (Selbständige, Rentner), voll abziehbar
  const basisNetto = Math.max(0, kv - kuerzung + pv - agErstattung) + kvEigen;

  const alv = Math.ceil(i.av || 0);
  const mitZuschuss = (i.kvAGZuschuss || 0) > 0 || (i.pvAGZuschuss || 0) > 0;
  const cap = mitZuschuss ? p.sonstigeHoechstbetragMitZuschuss : p.sonstigeHoechstbetragOhneZuschuss;
  // Basis-KV/PV sind immer voll abziehbar; ALV u. a. füllen nur bis zum Höchstbetrag auf
  const sonstige = Math.max(Math.min(basisNetto + alv, cap), basisNetto);
  return { altersvorsorge, kuerzung, basisNetto, sonstige, summe: altersvorsorge + sonstige };
}


// --- Kinder -------------------------------------------------------------
// monate: Zahl (für alle Kinder gleich) oder Liste je Kind. faktor: Zahl oder Liste je Kind: 1 (voller Freibetrag) oder 0.5 (halber Freibetrag)
export function kinderRechnung(year, { kinder = 0, kinderMonate = 12, faktor = 1, betreuungskosten = 0 } = {}) {
  const p = params(year);
  const n = Math.max(0, Math.floor(kinder));
  const cl = (m) => Math.min(12, Math.max(0, Math.floor(m ?? 12)));
  const arr = Array.from({ length: n }, (_, k) => cl(Array.isArray(kinderMonate) ? (kinderMonate[k] ?? 12) : kinderMonate));
  const kfb = n ? need(p, "kinderfreibetrag", year) : 0;
  const fk = (k) => (Array.isArray(faktor) ? faktor[k] ?? 1 : faktor);
  const freibetrag = Math.floor(arr.reduce((x, m, k) => x + ((m * kfb) / 12) * fk(k), 0));
  const kindergeldGesamt = arr.reduce((x, m, k) => x + p.kindergeld[Math.min(k, 3)] * m, 0);
  const kindergeldAnteil = arr.reduce((x, m, k) => x + p.kindergeld[Math.min(k, 3)] * m * fk(k), 0);
  const betreuung = n ? Math.floor(Math.min(betreuungskosten * p.betreuungSatz, p.betreuungMax * n)) : 0;
  return { anzahl: n, monate: arr, freibetrag, kindergeld: kindergeldAnteil, kindergeldGesamt, betreuung };
}

// Entlastungsbetrag für Alleinerziehende (§ 24b EStG), Steuerklasse II
export function entlastungsbetrag(year, anzahl, monate = 12) {
  if (!anzahl) return 0;
  const p = params(year);
  return Math.floor(((need(p, "entlastungsbetrag", year) + 240 * (anzahl - 1)) * Math.min(12, monate)) / 12);
}

// Steuerklasse I oder II (Alleinerziehende) / Grundtarif; splitting: true = Witwensplitting (§ 32a Abs. 6 Nr. 1 EStG). kirchensteuerSatz: 0 | 0.08 | 0.09
function estimateCore(i, kapExtra = 0) {
  const p = params(i.year);
  const wk = werbungskosten(i.year, i);
  const v = vorsorge(i.year, i);
  const vorsorgeAnsatz = i.vorsorgeOverride ?? v.summe;
  const sb = selbstaendig(i.year, i);
  const kd = kinderRechnung(i.year, { kinder: i.kinder, kinderMonate: i.kinderMonate, faktor: i.kinderFreibetragAllein ? 1 : 0.5, betreuungskosten: i.betreuungskosten });
  const entl = i.alleinerziehend ? entlastungsbetrag(i.year, kd.anzahl, Math.max(0, ...kd.monate)) : 0;
  const re = rentenEinkuenfte(i), vv = vermietung(i), beh = behindertenPauschbetrag(i.gdb, i.hilflos);
  const prog = (i.lohnersatz || 0) + progZusatz(i);

  const satz = i.kirchensteuerSatz || 0;
  let kist = 0, estOhne = 0, estMit = 0, zvE = 0, pausch = p.sonderausgabenPauschbetrag, satzProg = null;
  for (let n = 0; n < 25; n++) {
    pausch = Math.max(p.sonderausgabenPauschbetrag, kist + (i.spenden || 0));
    zvE = Math.max(0, Math.floor((i.brutto || 0) - wkAnsatz(i, wk) + sb.gewinn + vv.einkuenfte + re.einkuenfte - entl - vorsorgeAnsatz - pausch - kd.betreuung - beh + kapExtra));
    const ohne = steuerMitProgression(i.year, zvE, prog, !!i.splitting);
    const mit = kd.freibetrag ? steuerMitProgression(i.year, Math.max(0, zvE - kd.freibetrag), prog, !!i.splitting) : ohne;
    const erm = ermaessigung35a(i.haushaltsnahe || 0, i.handwerker || 0, i.capFaktor35a ?? 1);
    estOhne = Math.max(0, ohne.steuer - Math.floor(Math.min(erm, ohne.steuer))); estMit = Math.max(0, mit.steuer - Math.floor(Math.min(erm, mit.steuer))); satzProg = mit.satz;
    const neu = cents(estMit * satz); // Kirchensteuer/Soli immer auf ESt mit Kinderfreibetrag
    if (Math.abs(neu - kist) < 0.005) { kist = neu; break; }
    kist = neu;
  }
  const freibetragGuenstiger = kd.freibetrag > 0 && estOhne - estMit > kd.kindergeld;
  const est = freibetragGuenstiger ? estMit + Math.floor(kd.kindergeld) : estOhne;
  const soliSchuld = soli(i.year, estMit, !!i.splitting);
  const geschuldet = cents(est + soliSchuld + kist);
  const gezahlt = cents(Math.round(i.lohnsteuer || 0) + (i.soli || 0) + (i.kirchensteuer || 0) + (i.vorauszahlungen || 0));

  const warnings = [];
  if (p.unverified?.includes("soliFreigrenze") && est < p.soliFreigrenze * 1.87) {
    warnings.push("Soli-Freigrenze dieses Jahres ist noch nicht verifiziert");
  }
  return {
    werbungskosten: wk, wkAngesetzt: wkAnsatz(i, wk), selbst: sb, vorsorge: v, vorsorgeAnsatz, sonderausgabenPauschale: pausch, entlastungsbetrag: entl,
    miete: vv, rente: re, behinderung: beh, auslandFrei: i.auslandFrei || 0,
    zvE, einkommensteuer: est, progressionsSatz: satzProg, soli: soliSchuld, kirchensteuer: kist,
    kinder: { ...kd, ersparnis: estOhne - estMit, freibetragGuenstiger },
    geschuldet, gezahlt, erstattung: cents(gezahlt - geschuldet), warnings,
  };
}

export function estimate(i) {
  return mitKapital({ summe: i.kapital || 0, gezahlt: i.kapitalSteuer || 0, pausch: sparerPauschbetrag(i.year, false) }, i.kirchensteuerSatz || 0, (extra) => estimateCore(i, extra));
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
export function ermaessigung35a(haushaltsnah = 0, handwerker = 0, capFaktor = 1) {
  return cents(Math.min(0.2 * haushaltsnah, 4000 * capFaktor) + Math.min(0.2 * handwerker, 1200 * capFaktor));
}

// Zusammenveranlagung (Splittingtarif), kinderlos. kirchensteuerSatz: 0 | 0.08 | 0.09. Gemeinsame Kinder (Günstigerprüfung Kindergeld/Kinderfreibetrag).
// a / b: je Person Lohnsteuerbescheinigung-Felder + Werbungskosten-Felder (siehe estimate).
function estimateJointCore({ year, a, b, lohnersatz = 0, haushaltsnahe = 0, handwerker = 0, spenden = 0, kirchensteuerSatz = 0, kinder = 0, kinderMonate = 12, betreuungskosten = 0, kinderFaktor = 1 }, kapExtra = 0) {
  const p = params(year);
  const persons = [a, b];
  const wk = persons.map((x) => werbungskosten(year, x));
  const v = persons.map((x) => vorsorge(year, x));
  // Einkünfte je Person auf volle Euro abgerundet (wie im Bescheid)
  const sbs = persons.map((x) => selbstaendig(year, x));
  const vvs = persons.map(vermietung), res = persons.map(rentenEinkuenfte);
  const beh = persons.reduce((sum, x) => sum + behindertenPauschbetrag(x.gdb, x.hilflos), 0);
  const einkuenfte = persons.map((x, k) => Math.floor((x.brutto || 0) - wkAnsatz(x, wk[k]) + sbs[k].gewinn + vvs[k].einkuenfte + res[k].einkuenfte));
  const altersvorsorge = v[0].altersvorsorge + v[1].altersvorsorge;
  const basisNetto = v[0].basisNetto + v[1].basisNetto;
  const alv = persons.reduce((sum, x) => sum + Math.ceil(x.av || 0), 0);
  const cap = persons.reduce((sum, x) => sum + (((x.kvAGZuschuss || 0) > 0 || (x.pvAGZuschuss || 0) > 0) ? p.sonstigeHoechstbetragMitZuschuss : p.sonstigeHoechstbetragOhneZuschuss), 0);
  const sonstige = Math.max(Math.min(basisNetto + alv, cap), basisNetto);
  const vorsorgeSumme = altersvorsorge + sonstige;
  const einkSumme = einkuenfte[0] + einkuenfte[1];
  const kd = kinderRechnung(year, { kinder, kinderMonate, faktor: kinderFaktor, betreuungskosten });
  const { freibetrag, kindergeld, betreuung } = kd;
  let kist = 0, pausch = 0, zvE = 0, estOhne = 0, estMit = 0, progMit, erm;
  for (let it = 0; it < 25; it++) {
    pausch = Math.max(2 * p.sonderausgabenPauschbetrag, kist + spenden);
    zvE = Math.max(0, einkSumme - vorsorgeSumme - pausch - betreuung - beh + kapExtra);
    const progOhne = steuerMitProgression(year, zvE, lohnersatz, true);
    progMit = freibetrag ? steuerMitProgression(year, Math.max(0, zvE - freibetrag), lohnersatz, true) : progOhne;
    erm = Math.min(ermaessigung35a(haushaltsnahe, handwerker), progMit.steuer);
    estOhne = Math.max(0, progOhne.steuer - Math.floor(Math.min(erm, progOhne.steuer)));
    estMit = Math.max(0, progMit.steuer - Math.floor(erm));
    const neu = cents(estMit * kirchensteuerSatz); // Soli/KiSt immer auf ESt mit Kinderfreibetrag (§ 51a EStG)
    if (Math.abs(neu - kist) < 0.005) { kist = neu; break; }
    kist = neu;
  }
  const prog = progMit;
  const ersparnis = estOhne - estMit;
  const freibetragGuenstiger = freibetrag > 0 && ersparnis > kindergeld;
  const est = freibetragGuenstiger ? estMit + Math.floor(kindergeld) : estOhne;
  const soliSchuld = soli(year, estMit, true);
  const geschuldet = cents(est + soliSchuld + kist);
  const gezahlt = cents(persons.reduce((sum, x) => sum + Math.round(x.lohnsteuer || 0) + (x.soli || 0) + (x.kirchensteuer || 0) + (x.vorauszahlungen || 0), 0));
  return {
    werbungskosten: wk, wkAngesetzt: persons.map((x, k) => wkAnsatz(x, wk[k])), selbst: sbs, miete: vvs, rente: res, behinderung: beh, auslandFrei: persons.reduce((sum, x) => sum + (x.auslandFrei || 0), 0), vorsorge: { altersvorsorge, sonstige, basisNetto, summe: vorsorgeSumme }, einkuenfte,
    sonderausgabenPauschale: pausch, zvE, tarifSteuer: prog.steuer, progressionsSatz: prog.satz, ermaessigung: erm,
    kinder: { ...kd, ersparnis, freibetragGuenstiger },
    einkommensteuer: est, soli: soliSchuld, kirchensteuer: kist, geschuldet, gezahlt, erstattung: cents(gezahlt - geschuldet), warnings: [],
  };
}

export function estimateJoint(input) {
  const ps = [input.a, input.b];
  const kap = { summe: ps.reduce((x, y) => x + (y.kapital || 0), 0), gezahlt: ps.reduce((x, y) => x + (y.kapitalSteuer || 0), 0), pausch: sparerPauschbetrag(input.year, true) };
  return mitKapital(kap, input.kirchensteuerSatz || 0, (extra) => estimateJointCore(input, extra));
}

// Einzelveranlagung (§ 26a EStG): jede Person einzeln, Grundtarif. Gemeinsame Posten werden hälftig verteilt.
export function estimateSeparate({ year, a, b, haushaltsnahe = 0, handwerker = 0, spenden = 0, kirchensteuerSatz = 0, kinder = 0, kinderMonate = 12, betreuungskosten = 0 }) {
  const teil = (x) => ({
    ...x, year, kirchensteuerSatz, spenden: spenden / 2, haushaltsnahe: haushaltsnahe / 2, handwerker: handwerker / 2, capFaktor35a: 0.5,
    kinder, kinderMonate, betreuungskosten: betreuungskosten / 2, kinderFreibetragAllein: false, alleinerziehend: false,
  });
  const ra = estimate(teil(a)), rb = estimate(teil(b));
  return { a: ra, b: rb, einkommensteuer: ra.einkommensteuer + rb.einkommensteuer, soli: cents(ra.soli + rb.soli), kirchensteuer: cents(ra.kirchensteuer + rb.kirchensteuer),
    geschuldet: cents(ra.geschuldet + rb.geschuldet), gezahlt: cents(ra.gezahlt + rb.gezahlt), erstattung: cents(ra.erstattung + rb.erstattung) };
}

// Ortak vs. ayrı: positive vorteil = Zusammenveranlagung besser
export function vergleich(input) {
  const joint = estimateJoint({ ...input, lohnersatz: (input.a.lohnersatz || 0) + (input.b.lohnersatz || 0) + progZusatz(input.a) + progZusatz(input.b) });
  if (Array.isArray(input.kinderFaktor) && input.kinderFaktor.some((f) => f !== 1)) return { joint, separate: null, vorteil: 0, besser: null }; // Stiefkinder: Einzelveranlagung nicht vergleichbar
  const separate = estimateSeparate(input);
  const vorteil = cents(joint.erstattung - separate.erstattung);
  return { joint, separate, vorteil, besser: vorteil > 0 ? "zusammen" : vorteil < 0 ? "einzeln" : "gleich" };
}
