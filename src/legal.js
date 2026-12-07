// ============================================================
//  HIER DEINE ANGABEN EINTRAGEN (nur diese Datei ändern)
//  Alles in [eckigen Klammern] ersetzen. Eckige Klammern selbst entfernen.
// ============================================================
export const LEGAL = {
  name: "[VOR- UND NACHNAME]",
  street: "[STRASSE UND HAUSNUMMER]",
  city: "[PLZ ORT]",
  country: "Deutschland",
  email: "[E-MAIL-ADRESSE]",
  phone: "", // optional, leer lassen wenn nicht angegeben
  ustId: "", // optional: nur eintragen, wenn du eine Umsatzsteuer-ID hast
  aufsicht: "[Landesbeauftragte/r für den Datenschutz deines Bundeslandes]",
  stand: "Dezember 2026",
};

export const isDraft = Object.values(LEGAL).some((x) => typeof x === "string" && x.includes("["));
