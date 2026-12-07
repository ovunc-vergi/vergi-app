// Yıl bazlı vergi parametreleri (Steuerklasse I / Grundtarif).
// null = doğrulanmadı; motor bu değeri sessizce kullanmaz.

const ORTAK = {
  entfernungBis20km: 0.3,
  entfernungAb21km: 0.38,
  entfernungMaxOhneAuto: 4500,
  sonderausgabenPauschbetrag: 36,
  sonstigeHoechstbetragMitZuschuss: 1900, // § 10 Abs. 4 EStG: steuerfreie AG-Zuschüsse zur KV vorhanden
  sonstigeHoechstbetragOhneZuschuss: 2800, // keine steuerfreien Zuschüsse
};

export const YEARS = {
  2021: {
    ...ORTAK,
    entlastungsbetrag: 4008,
    kinderfreibetrag: 8388, kindergeld: [219, 219, 225, 250], betreuungSatz: 2 / 3, betreuungMax: 4000, // kinderfreibetrag/kindergeld 2021 nicht an Quelle geprüft
    grundfreibetrag: 9744, zone2End: 14753, zone3End: 57918, zone4End: 274612,
    a2: 995.21, a3: 208.85, c3: 950.96, k4: 9136.63, k5: 17374.99,
    soliFreigrenze: 16956, // Bescheid 2021 (Zusammenveranlagung) zeigt 33.912 = 2 x 16.956
    entfernungAb21km: 0.35, // laut Bescheid 2021
    unverified: ["altersvorsorgeHoechstbetrag", "kinderfreibetrag", "kindergeld", "entlastungsbetrag"],
    arbeitnehmerPauschbetrag: 1000,
    homeofficeProTag: 5, homeofficeMaxTage: 120,
    altersvorsorgeHoechstbetrag: 25787, altersvorsorgeProzent: 0.92,
  },
  2022: {
    ...ORTAK,
    entlastungsbetrag: 4008,
    kinderfreibetrag: 8548, kindergeld: [219, 219, 225, 250], betreuungSatz: 2 / 3, betreuungMax: 4000, // 2022 an Quelle geprüft (Kinderfreibetrag 5.620 + 2.928)
    grundfreibetrag: 10347, zone2End: 14926, zone3End: 58596, zone4End: 277825,
    a2: 1088.67, a3: 206.43, c3: 869.32, k4: 9336.45, k5: 17671.2,
    soliFreigrenze: 16956, // doğrulanmadı (yalnızca düşük gelirde devreye girer)
    unverified: ["soliFreigrenze"],
    arbeitnehmerPauschbetrag: 1200,
    homeofficeProTag: 5, homeofficeMaxTage: 120,
    altersvorsorgeHoechstbetrag: 25639, altersvorsorgeProzent: 0.94,
  },
  2023: {
    ...ORTAK,
    entlastungsbetrag: 4260,
    kinderfreibetrag: 8952, kindergeld: [250, 250, 250, 250], betreuungSatz: 2 / 3, betreuungMax: 4000,
    grundfreibetrag: 10908, zone2End: 15999, zone3End: 62809, zone4End: 277825,
    a2: 979.18, a3: 192.59, c3: 966.53, k4: 9972.98, k5: 18307.73,
    soliFreigrenze: 17543,
    arbeitnehmerPauschbetrag: 1230,
    homeofficeProTag: 6, homeofficeMaxTage: 210,
    altersvorsorgeHoechstbetrag: 26528, altersvorsorgeProzent: 1,
  },
  2024: {
    ...ORTAK,
    entlastungsbetrag: 4260,
    kinderfreibetrag: 9540, kindergeld: [250, 250, 250, 250], betreuungSatz: 2 / 3, betreuungMax: 4000,
    grundfreibetrag: 11784, zone2End: 17005, zone3End: 66760, zone4End: 277825,
    a2: 954.8, a3: 181.19, c3: 991.21, k4: 10636.31, k5: 18971.06,
    soliFreigrenze: 18130,
    arbeitnehmerPauschbetrag: 1230,
    homeofficeProTag: 6, homeofficeMaxTage: 210,
    altersvorsorgeHoechstbetrag: 27566, altersvorsorgeProzent: 1,
  },
  2025: {
    ...ORTAK,
    entlastungsbetrag: 4260,
    kinderfreibetrag: 9600, kindergeld: [255, 255, 255, 255], betreuungSatz: 0.8, betreuungMax: 4800,
    grundfreibetrag: 12096, zone2End: 17443, zone3End: 68480, zone4End: 277825,
    a2: 932.3, a3: 176.64, c3: 1015.13, k4: 10911.92, k5: 19246.67,
    soliFreigrenze: 19950,
    arbeitnehmerPauschbetrag: 1230,
    homeofficeProTag: 6, homeofficeMaxTage: 210,
    altersvorsorgeHoechstbetrag: 29344, altersvorsorgeProzent: 1,
  },
};

export const SOLI_SATZ = 0.055;
export const SOLI_MILDERUNG = 0.119;
