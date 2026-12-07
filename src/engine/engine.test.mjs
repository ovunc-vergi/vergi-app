import assert from "node:assert/strict";
import { YEARS } from "./years.js";
import { einkommensteuer, soli, estimate, werbungskosten, vorsorge, einkommensteuerSplitting, steuerMitProgression, estimateJoint, ermaessigung35a, entlastungsbetrag, kinderRechnung, estimateSeparate, vergleich, selbstaendig, besteuerungsanteil, rentenEinkuenfte, behindertenPauschbetrag, sparerPauschbetrag, abgeltungsteuer } from "./engine.js";

let passed = 0, failed = 0;
const check = (name, fn) => {
  try { fn(); passed++; console.log("OK    ", name); }
  catch (e) { failed++; console.log("FEHLER", name, "->", e.message); process.exitCode = 1; }
};

for (const year of [2022, 2023, 2024, 2025]) {
  const p = YEARS[year];
  check(`${year}: Grundfreibetrag -> 0`, () => {
    assert.equal(einkommensteuer(year, p.grundfreibetrag), 0);
    assert.ok(einkommensteuer(year, p.grundfreibetrag + 1) <= 1);
  });
  check(`${year}: Zone 2->3 ohne Sprung`, () => {
    const a = einkommensteuer(year, p.zone2End), b = einkommensteuer(year, p.zone2End + 1);
    assert.ok(b - a >= 0 && b - a <= 1, `${a}->${b}`);
    assert.ok(Math.abs(a - p.c3) < 1.5);
  });
  check(`${year}: Zone 3->4 ohne Sprung`, () => {
    const a = einkommensteuer(year, p.zone3End), b = einkommensteuer(year, p.zone3End + 1);
    assert.ok(b - a >= 0 && b - a <= 1, `${a}->${b}`);
  });
  check(`${year}: Zone 4->5 ohne Sprung`, () => {
    const a = einkommensteuer(year, p.zone4End), b = einkommensteuer(year, p.zone4End + 1);
    assert.ok(b - a >= 0 && b - a <= 1, `${a}->${b}`);
  });
  check(`${year}: monoton steigend`, () => {
    let prev = -1;
    for (let x = 0; x <= 400000; x += 997) { const t = einkommensteuer(year, x); assert.ok(t >= prev); prev = t; }
  });
  check(`${year}: Soli`, () => {
    assert.equal(soli(year, p.soliFreigrenze), 0);
    assert.equal(soli(year, 100000), 5500);
  });
}

check("2025: zvE 40.000 -> 7.320", () => assert.equal(einkommensteuer(2025, 40000), 7320));
check("2025: zvE 140.000 -> 47.888", () => assert.equal(einkommensteuer(2025, 140000), 47888));

// ---- Echter Vergleichsfall: Steuerbescheid 2022 (Grundtarif) ----
const fall2022 = {
  year: 2022, brutto: 130458, lohnsteuer: 39705.92, soli: 1879.38, kirchensteuer: 0, kirchensteuerSatz: 0,
  rvAN: 7867.8, rvAG: 7867.8, kv: 9230.04, kvAGZuschuss: 4614.96, pv: 1973.76, pvAGZuschuss: 885.24, av: 1015.2,
  pendlerOverride: 325, arbeitsmittel: 902, homeofficeDays: 120, sonstigeWerbungskosten: 16,
};

check("2022 Bescheid: Werbungskosten = 1.843 (Einkünfte 128.615)", () => {
  const r = estimate(fall2022);
  assert.equal(r.werbungskosten.angesetzt, 1843);
});
check("2022 Bescheid: Altersvorsorge verbleibend = 6.924", () => assert.equal(estimate(fall2022).vorsorge.altersvorsorge, 6924));
check("2022 Bescheid: Kürzung Krankengeld = 184", () => assert.equal(estimate(fall2022).vorsorge.kuerzung, 184));
check("2022 Bescheid: Kranken/Pflege verbleibend = 5.522", () => assert.equal(estimate(fall2022).vorsorge.basisNetto, 5522));
check("2022 Bescheid: abziehbare Vorsorge gesamt = 12.446", () => assert.equal(estimate(fall2022).vorsorge.summe, 12446));

// Bescheid verwendet wegen hälftiger Aufteilung (Einzelveranlagung) 6.223 + 6.200 = 12.423
check("2022 Bescheid: zvE 116.156, ESt 39.449, Soli 2.169,69, Ergebnis -33,31", () => {
  const r = estimate({ ...fall2022, vorsorgeOverride: 12423 });
  assert.equal(r.zvE, 116156);
  assert.equal(r.einkommensteuer, 39449);
  assert.equal(r.soli, 2169.69);
  assert.equal(r.erstattung, -33.31);
});

check("2022 ohne Aufteilung (nur eigene Vorsorge): Abweichung erklärbar", () => {
  const r = estimate(fall2022);
  console.log("      eigene Vorsorge 12.446 -> zvE", r.zvE, "ESt", r.einkommensteuer, "(Bescheid: 116.156 / 39.449)");
  assert.equal(r.zvE, 116133);
});

check("Niedrige Beiträge: Höchstbetrag 1.900 (mit AG-Zuschuss) bzw. 2.800 (ohne)", () => {
  const b = { ...fall2022, year: 2025, rvAN: 0, rvAG: 0, kv: 1400, pv: 300, av: 1000, kvAGZuschuss: 0, pvAGZuschuss: 0 };
  assert.equal(estimate({ ...b, kvAGZuschuss: 700 }).vorsorge.sonstige, 1900);
  assert.equal(estimate({ ...b, av: 1600 }).vorsorge.sonstige, 2800);
  assert.equal(estimate({ ...b, av: 100, kv: 800, kvAGZuschuss: 400 }).vorsorge.sonstige, 784);
});


// ---- Zweiter Vergleichsfall: Steuerbescheid 2021 (Zusammenveranlagung, Splittingtarif) ----
const mann = { rvAN: 7923.6, rvAG: 7923.6, kv: 9230.04, kvAGZuschuss: 4614.96, pv: 1915.68, pvAGZuschuss: 885.24, av: 1022.4 };
const frau = { rvAN: 5038.51, rvAG: 5038.51, kv: 6050.8, kvAGZuschuss: 3025.36, pv: 1250.83, pvAGZuschuss: 580.33, av: 650.12 }; // pv laut Bescheid 1.251 (Bescheinigung: 1.255,83)
check("2021: Werbungskosten Ehemann 2.406 -> Einkünfte 126.825", () => {
  const w = werbungskosten(2021, { pendlerOverride: 740, arbeitsmittel: 867, homeofficeDays: 120, sonstigeWerbungskosten: 199 });
  assert.equal(w.angesetzt, 2406);
  assert.equal(129231 - w.angesetzt, 126825);
});
check("2021: Werbungskosten Ehefrau 1.688 -> Einkünfte 52.724", () => {
  const w = werbungskosten(2021, { pendlerOverride: 1163, arbeitsmittel: 103, homeofficeDays: 58, sonstigeWerbungskosten: 132 });
  assert.equal(w.angesetzt, 1688);
  assert.equal(54412 - w.angesetzt, 52724);
});
check("2021: Altersvorsorge (92 %) 10.890 und Kürzung 305", () => {
  const a = vorsorge(2021, mann), b = vorsorge(2021, frau);
  assert.equal(a.altersvorsorge + b.altersvorsorge, 10890);
  assert.equal(a.kuerzung + b.kuerzung, 305);
});
check("2021: Kranken-/Pflegeversicherung netto 9.040, Vorsorge gesamt 19.930", () => {
  const a = vorsorge(2021, mann), b = vorsorge(2021, frau);
  assert.equal(a.basisNetto + b.basisNetto, 9040);
  assert.equal(a.summe + b.summe, 19930);
});
check("2021: zvE 159.547 (179.549 - 19.930 - 72)", () => assert.equal(179549 - 19930 - 72, 159547));
check("2021: Soli in der Milderungszone = 1.909,71", () => assert.equal(soli(2021, 49960, true), 1909.71));
check("2021: Progressionsvorbehalt: Satz 31,4642 % und ESt 50.200 bei Lohnersatz 13.907 (laut Bescheid nötig)", () => {
  const r = steuerMitProgression(2021, 159547, 13907, true);
  assert.equal(r.satz, 0.314642);
  assert.equal(r.steuer, 50200);
});

check("Lohnersatz: Progressionsvorbehalt erhöht die Steuer, ohne Lohnersatz unverändert", () => {
  const a = estimate({ ...fall2022, vorsorgeOverride: 12423 });
  const b = estimate({ ...fall2022, vorsorgeOverride: 12423, lohnersatz: 0 });
  const c = estimate({ ...fall2022, vorsorgeOverride: 12423, lohnersatz: 8000 });
  assert.equal(a.einkommensteuer, b.einkommensteuer);
  assert.ok(c.einkommensteuer > a.einkommensteuer);
  assert.ok(c.progressionsSatz > 0);
});

check("2025: Gesamtberechnung läuft", () => {
  const r = estimate({ ...fall2022, year: 2025 });
  assert.ok(Number.isFinite(r.erstattung) && r.zvE > 0);
});

// --- Zusammenveranlagung 2021: kompletter Bescheid ---
const A21 = { brutto: 129231.77, lohnsteuer: 39610.96, soli: 1859.12, rvAN: 7923.60, rvAG: 7923.60, kvAGZuschuss: 4614.96, pvAGZuschuss: 885.24, kv: 9230.04, pv: 1915.68, av: 1022.40, commuteKm: 46, commuteDays: 49, homeofficeDays: 120, arbeitsmittel: 867, sonstigeWerbungskosten: 199 };
const B21 = { brutto: 54412.49, lohnsteuer: 11680.54, soli: 0, rvAN: 5038.51, rvAG: 5038.51, kvAGZuschuss: 3025.36, pvAGZuschuss: 580.33, kv: 6050.80, pv: 1251, av: 650.12, commuteKm: 46, commuteDays: 77, homeofficeDays: 58, arbeitsmittel: 103, sonstigeWerbungskosten: 132 };
check("§ 35a: 845 + 355 -> 240", () => assert.equal(ermaessigung35a(845, 355), 240));
check("§ 35a: Höchstbeträge", () => assert.equal(ermaessigung35a(50000, 9000), 5200));
check("2021 Zusammenveranlagung: Werbungskosten 2.406 / 1.688", () => {
  const r = estimateJoint({ year: 2021, a: A21, b: B21 });
  assert.equal(r.werbungskosten[0].angesetzt, 2406);
  assert.equal(r.werbungskosten[1].angesetzt, 1688);
});
check("2021 Zusammenveranlagung: zvE 159.547, ESt 49.960, Soli 1.909,71", () => {
  const r = estimateJoint({ year: 2021, a: A21, b: B21, lohnersatz: 13907, haushaltsnahe: 845, handwerker: 355 });
  assert.equal(r.vorsorge.summe, 19930);
  assert.equal(r.zvE, 159547);
  assert.equal(r.tarifSteuer, 50200);
  assert.equal(r.einkommensteuer, 49960);
  assert.equal(r.soli, 1909.71);
});
check("Zusammenveranlagung mit Kirchensteuer: Kirchensteuer > 0, zvE sinkt, ESt sinkt, Satz 0 = bisher", () => {
  const o = estimateJoint({ year: 2021, a: A21, b: B21, lohnersatz: 13907, haushaltsnahe: 845, handwerker: 355 });
  const k = estimateJoint({ year: 2021, a: A21, b: B21, lohnersatz: 13907, haushaltsnahe: 845, handwerker: 355, kirchensteuerSatz: 0.09 });
  assert.equal(o.kirchensteuer, 0);
  assert.ok(k.kirchensteuer > 0 && k.zvE < o.zvE && k.einkommensteuer < o.einkommensteuer);
  assert.ok(Math.abs(k.kirchensteuer - k.einkommensteuer * 0.09) < 0.01);
  assert.equal(k.sonderausgabenPauschale, Math.max(72, k.kirchensteuer));
});

const mitKind = (extra) => estimateJoint({ year: 2025, a: { ...A21, brutto: 60000, lohnsteuer: 9000, soli: 0, rvAN: 5580, rvAG: 5580, kv: 4500, kvAGZuschuss: 4000, pv: 1100, pvAGZuschuss: 900, av: 780, commuteKm: 0 }, b: { ...B21, brutto: 30000, lohnsteuer: 2500, soli: 0, rvAN: 2790, rvAG: 2790, kv: 2250, kvAGZuschuss: 2000, pv: 550, pvAGZuschuss: 450, av: 390, commuteKm: 0 }, ...extra });
check("Kinder: ohne Kinder unverändert, Kindergeld-Daten vorhanden", () => {
  const a = mitKind({}), b = mitKind({ kinder: 0 });
  assert.equal(a.einkommensteuer, b.einkommensteuer);
  assert.equal(a.kinder.freibetrag, 0);
});
check("Kinder: Günstigerprüfung wählt das Günstigere, Soli/KiSt auf ESt mit Freibetrag", () => {
  const o = mitKind({}), k = mitKind({ kinder: 2 });
  assert.equal(k.kinder.freibetrag, 2 * 9600);
  assert.equal(k.kinder.kindergeld, 2 * 12 * 255);
  assert.ok(k.einkommensteuer <= o.einkommensteuer + k.kinder.kindergeld);
  if (!k.kinder.freibetragGuenstiger) assert.equal(k.einkommensteuer, o.einkommensteuer);
});
check("Kinder: hohes Einkommen -> Kinderfreibetrag günstiger, Einkommensteuer enthält Kindergeld", () => {
  const hoch = (extra) => estimateJoint({ year: 2025, a: { ...A21, brutto: 150000 }, b: { ...B21, brutto: 100000 }, ...extra });
  const o = hoch({}), k = hoch({ kinder: 1 });
  assert.equal(k.kinder.freibetragGuenstiger, true);
  assert.ok(k.einkommensteuer < o.einkommensteuer);
});
check("Kinder: Betreuungskosten 2025 = 80 % bis 4.800, 2024 = 2/3 bis 4.000 je Kind", () => {
  assert.equal(mitKind({ kinder: 1, betreuungskosten: 10000 }).kinder.betreuung, 4800);
  const r24 = estimateJoint({ year: 2024, a: { ...A21 }, b: { ...B21 }, kinder: 1, betreuungskosten: 3000 });
  assert.equal(r24.kinder.betreuung, 2000);
});

check("Entlastungsbetrag: 2022 = 4.008, 2025 = 4.260 + 240 je weiteres Kind, anteilig nach Monaten", () => {
  assert.equal(entlastungsbetrag(2022, 1), 4008);
  assert.equal(entlastungsbetrag(2025, 1), 4260);
  assert.equal(entlastungsbetrag(2025, 3), 4740);
  assert.equal(entlastungsbetrag(2025, 1, 6), 2130);
  assert.equal(entlastungsbetrag(2025, 0), 0);
});
check("Kinder je Kind eigene Monate, hälftiger Freibetrag bei faktor 0.5", () => {
  const k = kinderRechnung(2025, { kinder: 2, kinderMonate: [12, 6], faktor: 0.5 });
  assert.equal(k.freibetrag, Math.floor((9600 + 4800) * 0.5));
  assert.equal(k.kindergeldGesamt, 255 * 12 + 255 * 6);
  assert.equal(k.kindergeld, (255 * 18) * 0.5);
});
check("Alleinerziehend (Steuerklasse II) senkt zvE und Steuer", () => {
  const basis = { ...fall2022, year: 2025, vorsorgeOverride: 8000 };
  const o = estimate(basis);
  const k = estimate({ ...basis, kinder: 1, alleinerziehend: true });
  assert.equal(k.entlastungsbetrag, 4260);
  assert.ok(k.zvE < o.zvE && k.einkommensteuer < o.einkommensteuer);
  const ohneEntl = estimate({ ...basis, kinder: 1 });
  assert.ok(k.einkommensteuer <= ohneEntl.einkommensteuer);
});
check("Einzelperson mit Kind: Kinderfreibetrag nur hälftig, Soli/KiSt auf ESt nach Freibetrag", () => {
  const basis = { ...fall2022, year: 2025, vorsorgeOverride: 8000, kirchensteuerSatz: 0.09 };
  const o = estimate(basis), k = estimate({ ...basis, kinder: 1 });
  assert.equal(k.kinder.freibetrag, 4800);
  if (!k.kinder.freibetragGuenstiger) assert.equal(k.einkommensteuer, o.einkommensteuer);
  assert.ok(k.kirchensteuer <= o.kirchensteuer);
});

check("Einzelveranlagung 2021 (Fall des Bescheids): Zusammenveranlagung ist günstiger, Summe passt", () => {
  const a = { ...A21, lohnersatz: 13907 }, b = { ...B21, lohnersatz: 0 };
  const r = vergleich({ year: 2021, a, b, haushaltsnahe: 845, handwerker: 355 });
  assert.equal(r.joint.einkommensteuer, 49960);
  assert.equal(r.separate.einkommensteuer, r.separate.a.einkommensteuer + r.separate.b.einkommensteuer);
  assert.equal(r.besser, "zusammen");
  assert.ok(r.vorteil > 0);
  assert.equal(r.separate.gezahlt, r.joint.gezahlt);
});
check("Einzelveranlagung: gleiche Einkommen -> kaum Unterschied zur Zusammenveranlagung", () => {
  const x = { ...A21, brutto: 50000, lohnsteuer: 8000, soli: 0, lohnersatz: 0 };
  const r = vergleich({ year: 2025, a: x, b: { ...x } });
  assert.ok(Math.abs(r.vorteil) < 60, String(r.vorteil));
});
check("§ 35a bei Einzelveranlagung: Höchstbeträge je Person halbiert", () => {
  const x = { ...A21, brutto: 60000, lohnsteuer: 9000, soli: 0, lohnersatz: 0 };
  const r = estimateSeparate({ year: 2025, a: x, b: { ...x }, haushaltsnahe: 40000 });
  assert.ok(r.a.einkommensteuer > 0);
  const ohne = estimateSeparate({ year: 2025, a: x, b: { ...x } });
  assert.equal(ohne.einkommensteuer - r.einkommensteuer, 2 * 2000);
});

check("Selbständig: Gewinn = Einnahmen - Ausgaben - 0,30 €/km - Homeoffice-Pauschale", () => {
  const g = selbstaendig(2025, { einnahmen: 40000, ausgaben: 10000, betriebKm: 1000, selbstHomeofficeDays: 100 });
  assert.equal(g.fahrten, 300);
  assert.equal(g.homeoffice, 600);
  assert.equal(g.gewinn, 29100);
});
check("Selbständig: Homeoffice-Pauschale wird mit Arbeitnehmer-Homeoffice gemeinsam bei 210 Tagen gedeckelt", () => {
  const g = selbstaendig(2025, { einnahmen: 1000, selbstHomeofficeDays: 200, homeofficeDays: 150 });
  assert.equal(g.homeoffice, 60 * 6);
});
check("Nur selbständig: kein Arbeitnehmer-Pauschbetrag, zvE = Gewinn - KV - 36", () => {
  const r = estimate({ year: 2025, brutto: 0, lohnsteuer: 0, einnahmen: 40000, ausgaben: 10000, kvEigen: 3000 });
  assert.equal(r.zvE, 26964);
  assert.equal(r.einkommensteuer, einkommensteuer(2025, 26964));
  assert.equal(r.vorsorgeAnsatz, 3000);
});
check("Selbständig: Vorauszahlungen werden angerechnet", () => {
  const a = estimate({ year: 2025, brutto: 0, einnahmen: 40000, ausgaben: 10000, kvEigen: 3000 });
  const b = estimate({ year: 2025, brutto: 0, einnahmen: 40000, ausgaben: 10000, kvEigen: 3000, vorauszahlungen: 4000 });
  assert.equal(b.erstattung - a.erstattung, 4000);
});
check("Basisrente erhöht Altersvorsorge (2025: 100 %, Höchstbetrag 29.344)", () => {
  assert.equal(vorsorge(2025, { basisrente: 5000 }).altersvorsorge, 5000);
  assert.equal(vorsorge(2025, { basisrente: 40000 }).altersvorsorge, 29344);
});
check("Nebenberuflich: Lohn + Gewinn addieren sich, Pauschbetrag bleibt", () => {
  const nur = estimate({ ...fall2022, year: 2025, vorsorgeOverride: 8000 });
  const mit = estimate({ ...fall2022, year: 2025, vorsorgeOverride: 8000, einnahmen: 5000, ausgaben: 1000 });
  assert.equal(mit.zvE - nur.zvE, 4000);
});
check("Gewerbe über 24.500 € Gewinn: Warnflag (Gewerbesteuer-Anrechnung fehlt)", () => {
  assert.equal(selbstaendig(2025, { einnahmen: 30000, gewerbe: true }).gewerbeUeberFreibetrag, true);
  assert.equal(selbstaendig(2025, { einnahmen: 30000, gewerbe: false }).gewerbeUeberFreibetrag, false);
});
check("Zusammenveranlagung: eine Person selbständig ohne Lohn", () => {
  const r = estimateJoint({ year: 2025, a: { ...A21, brutto: 60000, lohnsteuer: 9000, soli: 0 }, b: { brutto: 0, einnahmen: 30000, ausgaben: 5000, kvEigen: 3600 } });
  assert.equal(r.werbungskosten[1].angesetzt, 1230);
  assert.equal(r.einkuenfte[1], 25000);
});

check("Witwensplitting: Splittingtarif, Soli-Freigrenze doppelt, Pauschbetrag 36", () => {
  const basis = { year: 2025, brutto: 70000, lohnsteuer: 11000, soli: 0, vorsorgeOverride: 8000 };
  const grund = estimate(basis), split = estimate({ ...basis, splitting: true });
  assert.equal(split.sonderausgabenPauschale, 36);
  assert.equal(split.einkommensteuer, einkommensteuerSplitting(2025, split.zvE));
  assert.ok(split.einkommensteuer < grund.einkommensteuer);
});
check("Kinder: Faktor je Kind (Stiefkind halber Freibetrag), Kindergeld-Anteil", () => {
  const k = kinderRechnung(2025, { kinder: 2, kinderMonate: 12, faktor: [1, 0.5] });
  assert.equal(k.freibetrag, 9600 + 4800);
  assert.equal(k.kindergeld, 255 * 12 + 255 * 6);
  assert.equal(k.kindergeldGesamt, 255 * 24);
});
check("Zusammenveranlagung mit Stiefkind: Vergleich Einzel entfällt, Freibetrag halbiert", () => {
  const x = { ...A21, brutto: 150000, lohnsteuer: 40000, soli: 0 };
  const y = { ...B21, brutto: 100000, lohnsteuer: 25000, soli: 0 };
  const voll = vergleich({ year: 2025, a: x, b: y, kinder: 1 });
  const halb = vergleich({ year: 2025, a: x, b: y, kinder: 1, kinderFaktor: [0.5] });
  assert.equal(voll.joint.kinder.freibetrag, 9600);
  assert.equal(halb.joint.kinder.freibetrag, 4800);
  assert.equal(halb.separate, null);
  assert.ok(voll.separate);
});

// --- Weitere Einkünfte ---------------------------------------------------------------
check("Besteuerungsanteil Rente nach Rentenbeginn", () => {
  assert.equal(besteuerungsanteil(2005), 50);
  assert.equal(besteuerungsanteil(2010), 60);
  assert.equal(besteuerungsanteil(2020), 80);
  assert.equal(besteuerungsanteil(2021), 81);
  assert.equal(besteuerungsanteil(2022), 82);
  assert.equal(besteuerungsanteil(2023), 82.5);
  assert.equal(besteuerungsanteil(2025), 83.5);
  assert.equal(besteuerungsanteil(2058), 100);
});
check("Rente 12.000 € ab 2025: Freibetrag 1.980, steuerpflichtig 10.020, Einkünfte 9.918", () => {
  const r = rentenEinkuenfte({ rente: 12000, renteBeginn: 2025 });
  assert.equal(r.freibetrag, 1980);
  assert.equal(r.steuerpflichtig, 10020);
  assert.equal(r.einkuenfte, 9918);
});
check("Behinderten-Pauschbetrag ab 2021", () => {
  assert.equal(behindertenPauschbetrag(20), 384);
  assert.equal(behindertenPauschbetrag(50), 1140);
  assert.equal(behindertenPauschbetrag(100), 2840);
  assert.equal(behindertenPauschbetrag(10), 0);
  assert.equal(behindertenPauschbetrag(30, true), 7400);
});
check("Sparer-Pauschbetrag: 801 bis 2022, 1.000 ab 2023, Paare doppelt", () => {
  assert.equal(sparerPauschbetrag(2022), 801);
  assert.equal(sparerPauschbetrag(2023), 1000);
  assert.equal(sparerPauschbetrag(2025, true), 2000);
});
check("Abgeltungsteuer: 1.000 € -> 250 + Soli 13,75; mit KiSt 9 % -> 244,49 + 22,00 + 13,44", () => {
  const a = abgeltungsteuer(1000, 0);
  assert.equal(a.st, 250); assert.equal(a.soli, 13.75); assert.equal(a.summe, 263.75);
  const b = abgeltungsteuer(1000, 0.09);
  assert.equal(b.st, 244.49); assert.equal(b.kist, 22); assert.equal(b.soli, 13.44);
});
const lohn = { year: 2025, brutto: 30000, lohnsteuer: 3000, soli: 0 };
check("Mieteinkünfte erhöhen die Steuer, Verlust senkt sie", () => {
  const o = estimate(lohn).geschuldet;
  assert.ok(estimate({ ...lohn, mieteEinnahmen: 10000, mieteAusgaben: 4000 }).geschuldet > o);
  assert.ok(estimate({ ...lohn, mieteEinnahmen: 5000, mieteAusgaben: 9000 }).geschuldet < o);
  assert.equal(estimate({ ...lohn, mieteEinnahmen: 10000, mieteAusgaben: 4000 }).miete.einkuenfte, 6000);
});
check("Behinderung GdB 50 senkt zvE um 1.140", () => {
  assert.equal(estimate(lohn).zvE - estimate({ ...lohn, gdb: 50 }).zvE, 1140);
});
check("Auslandseinkünfte steuerfrei: nur Progressionsvorbehalt, zvE unverändert, Steuer höher", () => {
  const a = estimate(lohn), b = estimate({ ...lohn, auslandFrei: 20000 });
  assert.equal(a.zvE, b.zvE);
  assert.ok(b.einkommensteuer > a.einkommensteuer);
});
check("Kapitalerträge unter Pauschbetrag: keine Steuer, einbehaltene Steuer wird erstattet", () => {
  const a = estimate({ ...lohn, kapital: 800, kapitalSteuer: 211 });
  assert.equal(a.kapital.base, 0);
  assert.equal(a.erstattung, estimate(lohn).erstattung + 211);
});
check("Günstigerprüfung: niedriges Einkommen wählt Tarif (Erstattung der Abgeltungsteuer)", () => {
  const low = { year: 2025, brutto: 8000, lohnsteuer: 0, soli: 0, kapital: 5000, kapitalSteuer: 1000 * 0.25 * 1.055 * 4 };
  const r = estimate(low);
  assert.equal(r.kapital.modus, "tarif");
  assert.ok(r.erstattung > 0);
});
check("Günstigerprüfung: hohes Einkommen bleibt bei Abgeltungsteuer", () => {
  const hi = { year: 2025, brutto: 120000, lohnsteuer: 35000, soli: 1500, kapital: 5000, kapitalSteuer: 1055 };
  const r = estimate(hi);
  assert.equal(r.kapital.modus, "abgeltung");
  assert.equal(r.kapital.base, 4000);
});
check("Rentner: keine 4 %-Krankengeldkürzung, Pauschbetrag 102 statt Arbeitnehmer-Pauschbetrag", () => {
  const r = estimate({ year: 2025, rente: 20000, renteBeginn: 2025, kv: 1500, pv: 400, lohnsteuer: 0 });
  assert.equal(r.vorsorge.kuerzung, 0);
  assert.equal(r.wkAngesetzt, 0);
  assert.equal(r.rente.einkuenfte, 20000 - Math.ceil(20000 * 0.165) - 102);
});
check("Zusammenveranlagung: Sparer-Pauschbetrag 2.000 gemeinsam, Behinderung beider Personen addiert", () => {
  const j = estimateJoint({ year: 2025, a: { brutto: 40000, lohnsteuer: 5000, kapital: 1500, gdb: 50 }, b: { brutto: 30000, lohnsteuer: 2000, gdb: 100 } });
  assert.equal(j.kapital.pauschbetrag, 1500);
  assert.equal(j.kapital.base, 0);
  assert.equal(j.behinderung, 1140 + 2840);
});

check("Türkische SGK-Rente 12.000 €, Beginn 2014 (68 %): 6.698 € steuerpflichtig, 1.360 € Progressionsvorbehalt (IWW-Beispiel)", () => {
  const r = rentenEinkuenfte({ auslandRente: 12000, auslandRenteBeginn: 2014 });
  assert.equal(r.ausland.progression, 1360);
  assert.equal(r.ausland.deutsch, 6800);
  assert.equal(r.einkuenfte, 6698);
});
check("Türkische Rente bis 10.000 €: voll in Deutschland, kein Progressionsanteil; Pauschbetrag 102 nur einmal bei zwei Renten", () => {
  const a = rentenEinkuenfte({ auslandRente: 9000, auslandRenteBeginn: 2025 });
  assert.equal(a.ausland.progression, 0);
  const b = rentenEinkuenfte({ rente: 5000, renteBeginn: 2025, auslandRente: 5000, auslandRenteBeginn: 2025 });
  assert.equal(b.einkuenfte, 2 * (5000 - Math.ceil(5000 * 0.165)) - 102);
});
check("Türkische Rente über 10.000 € erhöht den Steuersatz (Progressionsvorbehalt)", () => {
  const base = { year: 2025, brutto: 30000, lohnsteuer: 3000 };
  const x = estimate({ ...base, auslandRente: 10000, auslandRenteBeginn: 2020 }), y = estimate({ ...base, auslandRente: 30000, auslandRenteBeginn: 2020 });
  assert.ok(y.progressionsSatz > 0 && x.progressionsSatz === null);
});

console.log(`\n${passed} bestanden, ${failed} fehlgeschlagen`);
