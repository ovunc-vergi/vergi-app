import { useEffect, useMemo, useState } from "react";
import { UK, AR } from "./i18n-extra.js";
import Legal from "./Legal.jsx";
import { estimate, vergleich, behindertenPauschbetrag } from "./engine/engine.js";

const BRAND = "Taxuvi"; // marka adı
const TEST = typeof location !== "undefined" && new URLSearchParams(location.search).has("test");
const YEARS = TEST ? [2025, 2024, 2023, 2022, 2021] : [2025, 2024, 2023]; // ?test=1 schaltet 2022 und 2021 für Vergleichstests frei
const LANGS = [["tr", "Türkçe"], ["en", "English"], ["de", "Deutsch"], ["uk", "Українська"], ["ar", "العربية"]];
const LOC = { tr: "tr-TR", en: "en-GB", de: "de-DE", uk: "uk-UA", ar: "ar-u-nu-latn" };
const EXTRA = { uk: UK, ar: AR };
const RTL = ["ar"];

const T = {
  tr: { tag: "Almanya'da vergi iadeni anla. ELSTER'e güvenle gir.", year: "Vergi yılı", scope: "Bekârım (Steuerklasse I veya II), maaşlı ve/veya serbest çalışıyorum", warn: "Bu sürüm bekâr kişiler için hesaplar (çocuklu tek ebeveyn dahil). Diğer durumlar yakında.", go: "Başla", next: "İleri", back: "Geri", priv: "Verilerin sunucuya gönderilmez, cihazından çıkmaz.", s1: "Lohnsteuerbescheinigung", s1d: "Yıllık maaş belgendeki satırları olduğu gibi gir. Kenardaki numara belgedeki satırdır.", s2: "Giderler", s2d: "Sadece yaşadıklarını doldur, gerisi boş kalabilir.", church: "Kilise vergisi", none: "Yok", ch: "%8 Bayern ve Baden-Württemberg, %9 diğer eyaletler", refund: "Tahmini iade", due: "Tahmini ek ödeme", note: "Bu bir tahmindir, Finanzamt kararı değildir.", how: "Nasıl hesapladık", gross: "Brüt maaş", wk: "Werbungskosten (uygulanan)", vor: "Vorsorge (sigortalar)", sa: "Sonderausgaben-Pauschale", zve: "Vergilendirilecek gelir", paid: "Zaten ödenen", res: "Fark", elster: "ELSTER kopya kağıdı", elsterD: "Mein ELSTER'de şu alanlara yaz. Sigorta kalemleri çoğu zaman kendiliğinden gelir.", copy: "Kopyala", copied: "Kopyalandı ✓", again: "Baştan başla", zn: "Satır numaraları 2021, 2022 ve 2025 formlarında aynıdır. Yine de Almanca ad esastır.", disc: "Bilgilendirme amaçlıdır, vergi danışmanlığı değildir." },
  en: { tag: "Understand your German tax refund. Enter ELSTER with confidence.", year: "Tax year", scope: "I am single (Steuerklasse I or II), employed and/or self-employed", warn: "This version covers single people (single parents included). Other cases are coming.", go: "Start", next: "Next", back: "Back", priv: "Your data is never sent to a server. It stays on your device.", s1: "Lohnsteuerbescheinigung", s1d: "Copy the lines from your annual wage statement as they are. The side number is the line on the document.", s2: "Expenses", s2d: "Fill in only what applies, leave the rest empty.", church: "Church tax", none: "None", ch: "8% Bayern and Baden-Württemberg, 9% other states", refund: "Estimated refund", due: "Estimated payment due", note: "This is an estimate, not a decision by the Finanzamt.", how: "How we calculated", gross: "Gross salary", wk: "Werbungskosten (applied)", vor: "Vorsorge (insurance)", sa: "Sonderausgaben lump sum", zve: "Taxable income", paid: "Already paid", res: "Difference", elster: "ELSTER cheat sheet", elsterD: "Enter these in Mein ELSTER. Insurance items are often pre-filled.", copy: "Copy", copied: "Copied ✓", again: "Start over", zn: "Line numbers are the same on the 2021, 2022 and 2025 forms. The German name is still what counts.", disc: "For information only, not tax advice." },
  de: { tag: "Verstehe deine Steuererstattung. Gib sie sicher in ELSTER ein.", year: "Steuerjahr", scope: "Ich bin ledig (Steuerklasse I oder II), angestellt und/oder selbständig", warn: "Diese Version rechnet für Ledige (auch Alleinerziehende). Weitere Fälle folgen.", go: "Los geht's", next: "Weiter", back: "Zurück", priv: "Deine Daten werden nie an einen Server gesendet. Sie bleiben auf deinem Gerät.", s1: "Lohnsteuerbescheinigung", s1d: "Übernimm die Zeilen deiner Jahresbescheinigung unverändert. Die Nummer am Rand ist die Zeile im Dokument.", s2: "Ausgaben", s2d: "Fülle nur aus, was zutrifft, der Rest bleibt leer.", church: "Kirchensteuer", none: "Keine", ch: "8 % Bayern und Baden-Württemberg, 9 % übrige Länder", refund: "Voraussichtliche Erstattung", due: "Voraussichtliche Nachzahlung", note: "Dies ist eine Schätzung, kein Bescheid des Finanzamts.", how: "So haben wir gerechnet", gross: "Bruttoarbeitslohn", wk: "Werbungskosten (angesetzt)", vor: "Vorsorgeaufwendungen", sa: "Sonderausgaben-Pauschbetrag", zve: "Zu versteuerndes Einkommen", paid: "Bereits gezahlt", res: "Differenz", elster: "ELSTER-Spickzettel", elsterD: "Trage diese Werte in Mein ELSTER ein. Versicherungsdaten sind oft vorausgefüllt.", copy: "Kopieren", copied: "Kopiert ✓", again: "Neu starten", zn: "Die Zeilennummern sind auf den Formularen 2021, 2022 und 2025 identisch. Maßgeblich bleibt die deutsche Bezeichnung.", disc: "Nur zur Information, keine Steuerberatung." },
};

const L = (tr, en) => ({ tr, en });
const F1 = [
  ["brutto", "3", "Bruttoarbeitslohn", L("Brüt maaş", "Gross salary")],
  ["lohnsteuer", "4", "Einbehaltene Lohnsteuer", L("Kesilen gelir vergisi", "Income tax withheld")],
  ["soli", "5", "Solidaritätszuschlag", L("Kesilen dayanışma vergisi (Soli)", "Solidarity surcharge withheld")],
  ["kirchensteuer", "6", "Einbehaltene Kirchensteuer", L("Kesilen kilise vergisi", "Church tax withheld"), true],
  ["rvAG", "22a", "Arbeitgeberanteil Rentenversicherung", L("Emeklilik sigortası, işveren payı", "Pension insurance, employer share")],
  ["rvAN", "23a", "Arbeitnehmeranteil Rentenversicherung", L("Emeklilik sigortası, çalışan payı", "Pension insurance, employee share")],
  ["kvAGZuschuss", "24a", "Steuerfreie AG-Zuschüsse Krankenversicherung", L("Sağlık sigortası, işveren katkısı", "Health insurance, employer subsidy")],
  ["pvAGZuschuss", "24c", "Steuerfreie AG-Zuschüsse Pflegeversicherung", L("Bakım sigortası, işveren katkısı", "Care insurance, employer subsidy")],
  ["kv", "25", "Beiträge Krankenversicherung", L("Sağlık sigortası, toplam katkı", "Health insurance, contributions")],
  ["pv", "26", "Beiträge Pflegeversicherung", L("Bakım sigortası, toplam katkı", "Care insurance, contributions")],
  ["av", "27", "Beiträge Arbeitslosenversicherung", L("İşsizlik sigortası", "Unemployment insurance")],
  ["lohnersatz", "15", "Lohnersatzleistungen (Progressionsvorbehalt)", L("Krankengeld, Elterngeld, Kurzarbeit, Arbeitslosengeld (toplam)", "Sickness, parental, short-time, unemployment benefits (total)"), false,
    { tr: "Vergiden muaftır ama vergi oranını yükseltir. Zeile 15 ile kurumun yıl sonu bildirimini topla. Yoksa boş bırak. Finanzamt bu tutarı kurumdan zaten alır.", en: "Tax-free but raises your tax rate. Add Zeile 15 and the agency's year-end statement. Leave empty if none. The Finanzamt receives this from the agency anyway.", de: "Steuerfrei, erhöht aber den Steuersatz. Zeile 15 und Jahresmeldung der Behörde zusammenrechnen. Sonst leer lassen. Das Finanzamt erhält den Betrag ohnehin von der Behörde." }],
];
const F2 = [
  ["commuteKm", "km", "Entfernungspauschale: einfache Entfernung", L("İşe tek yön mesafe (km)", "One-way commute (km)"), false,
    { tr: "Evden işe TOPLAM tek yön mesafe, örneğin 46 km. İlk 20 km ile sonrasını uygulama kendisi ayırır, sen ayırma.", en: "TOTAL one-way distance home to work, e.g. 46 km. The app splits the first 20 km and the rest itself, do not split it.", de: "GESAMTE einfache Entfernung, z. B. 46 km. Die ersten 20 km und der Rest werden automatisch getrennt, bitte nicht selbst aufteilen." }],
  ["commuteDays", "Tage", "Arbeitstage mit Fahrt zur Arbeit", L("İşe gidilen gün sayısı", "Days commuted to work")],
  ["homeofficeDays", "Tage", "Homeoffice-Tagespauschale", L("Evden çalışılan gün sayısı", "Home-office days")],
  ["arbeitsmittel", "€", "Arbeitsmittel", L("İş ekipmanı", "Work equipment")],
  ["sonstigeWerbungskosten", "€", "Übrige Werbungskosten", L("Diğer iş giderleri", "Other work expenses")],
  ["spenden", "€", "Spenden", L("Bağışlar", "Donations")],
];



const SHARED = [
  ["haushaltsnahe", "€", "Haushaltsnahe Dienstleistungen (§ 35a)", L("Ev hizmetleri (temizlik, bahçe vb.), işçilik + malzeme dahil toplam", "Household services (cleaning, garden etc.), total paid")],
  ["handwerker", "€", "Handwerkerleistungen (§ 35a)", L("Usta işçiliği (yalnızca işçilik kısmı, malzeme hariç)", "Craftsmen labour only (without materials)")],
];
const KIDS = [
  ["kinder", "Anzahl", "Anlage Kind: gemeinsame Kinder", L("Ortak çocuk sayısı (Kindergeld alınan)", "Number of joint children (receiving Kindergeld)"), false,
    { tr: "Sadece ikinizin de çocuğu olan ve yıl boyunca Kindergeld alınan çocuklar. Yoksa boş bırak.", en: "Only children of both of you for whom Kindergeld was received. Leave empty if none.", de: "Nur gemeinsame Kinder mit Kindergeld. Leer lassen, wenn keine." }],
  ["betreuungskosten", "€", "Kinderbetreuungskosten (Rechnung, unbar bezahlt)", L("Kreş/bakım giderleri toplamı (faturalı, havale ile)", "Childcare costs total (invoiced, paid by transfer)"), false,
    { tr: "14 yaşına kadar çocuklar için kreş, anaokulu, bakıcı. Nakit olmaz.", en: "Daycare, kindergarten, childminder for children under 14. Cash is not accepted.", de: "Kita, Kindergarten, Tagesmutter für Kinder unter 14. Barzahlung zählt nicht." }],
];
const SELF = [
  ["einnahmen", "€", "Betriebseinnahmen", L("Gelir: yıl boyunca faturaladığın toplam (KDV hariç)", "Business income: total invoiced this year (without VAT)"), false,
    { tr: "Kleinunternehmer isen faturadaki tutar. Regelbesteuerung (KDV'li) isen KDV hariç net tutar.", en: "If Kleinunternehmer: invoice total. If regular VAT: net amount without VAT.", de: "Als Kleinunternehmer: Rechnungsbetrag. Bei Regelbesteuerung: netto ohne Umsatzsteuer." }],
  ["ausgaben", "€", "Betriebsausgaben", L("Giderler: kira, malzeme, sigorta, yazılım, amortisman vb. toplamı", "Expenses: rent, materials, insurance, software, depreciation etc. total"), false,
    { tr: "Fahrt ve Homeoffice-Pauschale'yi aşağıda ayrı gir, buraya yazma. Netto (KDV hariç).", en: "Enter travel and home-office flat rate below separately, not here. Net of VAT.", de: "Fahrten und Homeoffice-Pauschale unten getrennt eintragen, nicht hier. Netto." }],
  ["betriebKm", "km", "Betriebsfahrten mit eigenem Pkw", L("İş için kendi aracınla toplam km (gidiş + dönüş)", "Business km with your own car (round trip total)"), false,
    { tr: "Her km 0,30 € olarak gider yazılır. Sadece müşteri/iş yeri gezileri, evden işe gidiş değil.", en: "Each km counts 0.30 €. Client/business trips only.", de: "Je Kilometer 0,30 €. Nur Geschäftsfahrten." }],
  ["selbstHomeofficeDays", "Tage", "Homeoffice-Tagespauschale (selbständig)", L("Evden serbest çalışılan gün sayısı", "Home-office days for your business"), false,
    { tr: "Yıllık sınır maaşlı kısımla birlikte geçerli: 2023 ve sonrası 210 gün.", en: "The yearly limit is shared with employee days: 210 days from 2023.", de: "Der Jahreshöchstbetrag gilt gemeinsam mit dem Arbeitnehmeranteil: ab 2023 210 Tage." }],
  ["kvEigen", "€", "Kranken- und Pflegeversicherung (selbst gezahlt)", L("Sağlık + bakım sigortası, yıllık kendi ödediğin (Basis kısmı)", "Health + care insurance paid by you (basic part)"), false,
    { tr: "Kasanın Beitragsbescheinigung belgesinden. Krankengeld ve ek hizmet (Wahlleistung) kısmı hariç.", en: "From your insurer's Beitragsbescheinigung. Without sick-pay and extras (Wahlleistungen).", de: "Aus der Beitragsbescheinigung der Kasse. Ohne Krankengeld und Wahlleistungen." }],
  ["basisrente", "€", "Basisrente (Rürup) Beiträge", L("Basisrente (Rürup) sözleşmesine ödediklerin", "Basisrente (Rürup) contributions you paid"), false],
  ["vorauszahlungen", "€", "Einkommensteuer-Vorauszahlungen", L("Yıl içinde Finanzamt'a ödediğin ön ödemeler (ESt + Soli)", "Advance payments you made to the Finanzamt (income tax + Soli)"), false],
];
const SELFKEYS = SELF.map((f) => f[0]);
const F1P = F1.filter((f) => f[0] !== "lohnersatz");
const F2P = F2.filter((f) => f[0] !== "spenden");
const LOHNERSATZ = F1.find((f) => f[0] === "lohnersatz");
const SPENDEN = F2.find((f) => f[0] === "spenden");
const MORE = {
  tr: { status: "Medeni durum", single: "Bekârım", married: "Evliyim", pa: "1. kişi", pb: "2. kişi", sh: "Ortak giderler", shd: "Çift olarak ortak giriliyor. Boş bırakabilirsin.", scopeM: "Evliyiz (ikimiz de maaşlı ve/veya serbest). Çocuğumuz yok ya da ikimizin ortak çocuğu var. Ortak ve ayrı beyanı karşılaştır", warnM: "Ortak beyan şimdilik yalnızca ikinizin ortak çocukları için hesaplar (tek ebeveyn ve üvey çocuk yok).", personD: "Bu kişinin Lohnsteuerbescheinigung satırları ve kendi giderleri.", gain: "Ev/usta indirimi (§ 35a)", split: "Splittingtarif" },
  en: { status: "Marital status", single: "Single", married: "Married", pa: "Person 1", pb: "Person 2", sh: "Shared items", shd: "Entered once for the couple. Leave empty if none.", scopeM: "We are married (both employed and/or self-employed). We have no children or only joint children. Compare joint and separate filing", warnM: "Joint filing currently covers only children of both partners (no single-parent or step-child cases).", personD: "This person's wage statement lines and own expenses.", gain: "Household/craftsmen credit (§ 35a)", split: "Splitting tariff" },
  de: { status: "Familienstand", single: "Ledig", married: "Verheiratet", pa: "Person 1", pb: "Person 2", sh: "Gemeinsame Angaben", shd: "Wird einmal für das Paar eingegeben. Leer lassen, wenn nichts zutrifft.", scopeM: "Wir sind verheiratet (beide angestellt und/oder selbständig). Wir haben keine oder nur gemeinsame Kinder. Zusammen- und Einzelveranlagung vergleichen", warnM: "Die Zusammenveranlagung rechnet derzeit nur mit gemeinsamen Kindern beider Partner (keine Alleinerziehenden oder Stiefkinder).", personD: "Zeilen der Lohnsteuerbescheinigung und eigene Ausgaben dieser Person.", gain: "Steuerermäßigung § 35a", split: "Splittingtarif" },
};
MORE.tr.cmpT = "Ortak mı, ayrı mı beyan?"; MORE.tr.cmpJ = "Ortak beyan (Zusammenveranlagung)"; MORE.tr.cmpS = "Ayrı beyan (Einzelveranlagung)"; MORE.tr.cmpJbetter = "Ortak beyan {x} daha avantajlı."; MORE.tr.cmpSbetter = "Ayrı beyan {x} daha avantajlı. Finanzamt'a ayrı beyan istediğini Mantelbogen'de belirtmen gerekir."; MORE.tr.cmpEq = "İki yol da aynı sonucu veriyor."; MORE.tr.cmpN = "Ayrı beyan tahmini: ortak giderler (bağış, § 35a, bakım gideri) yarı yarıya bölündü. Gerçekte gideri kim ödediyse ona yazılabilir, sonuç biraz değişebilir.";
MORE.en.cmpT = "Joint or separate filing?"; MORE.en.cmpJ = "Joint filing (Zusammenveranlagung)"; MORE.en.cmpS = "Separate filing (Einzelveranlagung)"; MORE.en.cmpJbetter = "Joint filing is better by {x}."; MORE.en.cmpSbetter = "Separate filing is better by {x}. You must request it in the Mantelbogen."; MORE.en.cmpEq = "Both options give the same result."; MORE.en.cmpN = "Separate filing is an estimate: shared costs (donations, § 35a, childcare) were split 50/50. In reality they can be assigned to who paid, which may change the result slightly.";
MORE.de.cmpT = "Zusammen oder getrennt veranlagen?"; MORE.de.cmpJ = "Zusammenveranlagung"; MORE.de.cmpS = "Einzelveranlagung"; MORE.de.cmpJbetter = "Die Zusammenveranlagung ist um {x} besser."; MORE.de.cmpSbetter = "Die Einzelveranlagung ist um {x} besser. Sie muss im Mantelbogen beantragt werden."; MORE.de.cmpEq = "Beide Varianten ergeben dasselbe Ergebnis."; MORE.de.cmpN = "Einzelveranlagung ist eine Schätzung: gemeinsame Kosten (Spenden, § 35a, Kinderbetreuung) wurden hälftig verteilt. Real können sie dem Zahler zugeordnet werden, das ändert das Ergebnis leicht.";
MORE.tr.work = "Çalışma türü"; MORE.tr.wEmp = "Maaşlı"; MORE.tr.wSelf = "Serbest"; MORE.tr.wBoth = "İkisi birden"; MORE.tr.art = "Serbest çalışma türü"; MORE.tr.artS = "Freiberufler (Anlage S)"; MORE.tr.artG = "Gewerbe (Anlage G)"; MORE.tr.selfT = "Serbest gelir"; MORE.tr.selfD = "Gelir-gider tablosu (EÜR) yöntemi: gelir eksi gider = kâr.";MORE.tr.selfFlag = "Bu kişinin serbest geliri de var"; MORE.tr.cm = "Ortak ve çocuk bilgileri"; MORE.tr.gwn = "Serbest kâr (EÜR)"; MORE.tr.gwWarn = "Gewerbe kârın 24.500 €'yu aşıyor: Gewerbesteuer ve ESt'ye mahsup (§ 35) bu sürümde yok, gerçek vergin daha düşük olabilir."; MORE.tr.selfN = "Gewerbesteuer Messbetrag mahsubu (§ 35), Investitionsabzugsbetrag ve Verlustvortrag henüz dahil değil.";
MORE.en.work = "Type of work"; MORE.en.wEmp = "Employed"; MORE.en.wSelf = "Self-employed"; MORE.en.wBoth = "Both"; MORE.en.art = "Type of self-employment"; MORE.en.artS = "Freelancer (Anlage S)"; MORE.en.artG = "Trade business (Anlage G)"; MORE.en.selfT = "Self-employed income"; MORE.en.selfD = "Cash-basis profit (EÜR): income minus expenses = profit."; MORE.en.selfFlag = "This person also has self-employed income"; MORE.en.cm = "Shared items and children"; MORE.en.gwn = "Self-employed profit (EÜR)"; MORE.en.gwWarn = "Your trade profit exceeds 24,500 €: the trade-tax credit against income tax (§ 35) is not in this version, your real tax may be lower."; MORE.en.selfN = "Trade-tax credit (§ 35), Investitionsabzugsbetrag and loss carry-forward are not included yet.";
MORE.de.work = "Art der Tätigkeit"; MORE.de.wEmp = "Angestellt"; MORE.de.wSelf = "Selbständig"; MORE.de.wBoth = "Beides"; MORE.de.art = "Art der Selbständigkeit"; MORE.de.artS = "Freiberufler (Anlage S)"; MORE.de.artG = "Gewerbe (Anlage G)"; MORE.de.selfT = "Selbständige Einkünfte"; MORE.de.selfD = "Einnahmenüberschussrechnung (EÜR): Einnahmen minus Ausgaben = Gewinn."; MORE.de.selfFlag = "Diese Person hat auch selbständige Einkünfte"; MORE.de.cm = "Gemeinsame Angaben und Kinder"; MORE.de.gwn = "Gewinn Selbständigkeit (EÜR)"; MORE.de.gwWarn = "Ihr Gewerbegewinn liegt über 24.500 €: die Gewerbesteuer-Anrechnung (§ 35) fehlt in dieser Version, die tatsächliche Steuer kann niedriger sein."; MORE.de.selfN = "Gewerbesteuer-Anrechnung (§ 35), Investitionsabzugsbetrag und Verlustvortrag sind noch nicht enthalten.";
MORE.tr.mk = "Çocuk {i}: Kindergeld alınan ay sayısı"; MORE.tr.mkd = "Tüm yıl için 12. Yıl içinde doğduysa doğum ayından itibaren say."; MORE.tr.al = "Alleinerziehende (Steuerklasse II): çocuğumla tek başıma yaşıyorum"; MORE.tr.fa = "Kinderfreibetrag'ın tamamı bende (diğer ebeveyn vefat etti, nafaka ödemiyor veya bilinmiyor)"; MORE.tr.ent = "Entlastungsbetrag (tek ebeveyn indirimi)";
MORE.en.mk = "Child {i}: months of Kindergeld"; MORE.en.mkd = "12 for the full year. If born during the year, count from the birth month."; MORE.en.al = "Single parent (Steuerklasse II): I live alone with my child"; MORE.en.fa = "I get the full child allowance (other parent deceased, not paying maintenance or unknown)"; MORE.en.ent = "Single-parent relief (Entlastungsbetrag)";
MORE.de.mk = "Kind {i}: Monate mit Kindergeld"; MORE.de.mkd = "12 für das ganze Jahr. Bei Geburt im Jahr ab Geburtsmonat zählen."; MORE.de.al = "Alleinerziehend (Steuerklasse II): ich lebe allein mit meinem Kind"; MORE.de.fa = "Ich erhalte den vollen Kinderfreibetrag (anderer Elternteil verstorben, zahlt keinen Unterhalt oder unbekannt)"; MORE.de.ent = "Entlastungsbetrag für Alleinerziehende";
MORE.tr.kfb = "Kinderfreibetrag uygulandı (Kindergeld'den avantajlı)"; MORE.tr.kgl = "Kindergeld daha avantajlı, Freibetrag uygulanmadı"; MORE.tr.betr = "Çocuk bakım gideri (Sonderausgabe)";
MORE.en.kfb = "Child allowance applied (better than Kindergeld)"; MORE.en.kgl = "Kindergeld is better, allowance not applied"; MORE.en.betr = "Childcare costs (special expense)";
MORE.de.kfb = "Kinderfreibetrag angesetzt (günstiger als Kindergeld)"; MORE.de.kgl = "Kindergeld günstiger, Freibetrag nicht angesetzt"; MORE.de.betr = "Kinderbetreuungskosten (Sonderausgabe)";
for (const k of Object.keys(MORE)) Object.assign(T[k], MORE[k]);
const NEW = {
  tr: { single: "Bekâr / boşanmış", widow: "Dul (eşim geçen yıl öldü)", widowN: "Dul splitting'i (Gnadensplitting): eşinin ölüm yılından sonraki yıl için geçerli. Ölüm yılında 'Evli' seç ve eşinin ölüme kadarki gelirini gir.", widowK: "Dul kişi için Entlastungsbetrag bu sürümde hesaplanmıyor. Finanzamt ek olarak verebilir, gerçek iade biraz daha yüksek olabilir.", half: "Çocuk {i}: diğer biyolojik ebeveyn bizimle yaşamıyor (örn. üvey çocuk). Çocuk indirimi yarıya bölünür", scope: "Gelirim yalnızca maaş ve/veya serbest çalışmadan oluşuyor (kira, sermaye geliri, emekli maaşı, yurtdışı gelir yok)", scopeM: "İkimizin de geliri yalnızca maaş ve/veya serbest çalışmadan oluşuyor (kira, sermaye geliri, emekli maaşı, yurtdışı gelir yok)", warn: "Henüz desteklenmeyenler: kira ve sermaye geliri, emekli maaşı, yurtdışı gelir, engelli indirimi. Bunlar varsa sonuç eksik çıkar.", warnM: "Henüz desteklenmeyenler: kira ve sermaye geliri, emekli maaşı, yurtdışı gelir, engelli indirimi. Bunlar varsa sonuç eksik çıkar.", cmpNoStep: "Üvey çocuk varsa ortak/ayrı beyan karşılaştırması yapılmıyor." },
  en: { single: "Single / divorced", widow: "Widowed (spouse died last year)", widowN: "Widow splitting (Gnadensplitting) applies to the year after your spouse's death. In the year of death choose 'Married' and enter income up to the date of death.", widowK: "The single-parent relief (Entlastungsbetrag) is not calculated for widowed people in this version. The Finanzamt may grant it in addition, so your real refund may be slightly higher.", half: "Child {i}: the other biological parent does not live with us (e.g. stepchild). Child allowance is split in half", scope: "My income is only salary and/or self-employment (no rental, capital income, pension or foreign income)", scopeM: "Both our incomes are only salary and/or self-employment (no rental, capital income, pension or foreign income)", warn: "Not supported yet: rental and capital income, pensions, foreign income, disability allowances. If you have these, the result is incomplete.", warnM: "Not supported yet: rental and capital income, pensions, foreign income, disability allowances. If you have these, the result is incomplete.", cmpNoStep: "The joint vs separate comparison is not shown when stepchildren are involved." },
  de: { single: "Ledig / geschieden", widow: "Verwitwet (Partner im Vorjahr verstorben)", widowN: "Witwensplitting (Gnadensplitting) gilt für das Jahr nach dem Tod des Ehepartners. Im Sterbejahr bitte 'Verheiratet' wählen und das Einkommen bis zum Todestag eintragen.", widowK: "Der Entlastungsbetrag wird für Verwitwete in dieser Version nicht berechnet. Das Finanzamt kann ihn zusätzlich gewähren, die tatsächliche Erstattung kann also etwas höher sein.", half: "Kind {i}: der andere leibliche Elternteil lebt nicht bei uns (z. B. Stiefkind). Der Kinderfreibetrag wird halbiert", scope: "Mein Einkommen besteht nur aus Gehalt und/oder Selbständigkeit (keine Vermietung, Kapitalerträge, Rente oder Auslandseinkünfte)", scopeM: "Unser beider Einkommen besteht nur aus Gehalt und/oder Selbständigkeit (keine Vermietung, Kapitalerträge, Rente oder Auslandseinkünfte)", warn: "Noch nicht unterstützt: Miet- und Kapitaleinkünfte, Renten, Auslandseinkünfte, Behindertenpauschbetrag. Bei solchen Einkünften ist das Ergebnis unvollständig.", warnM: "Noch nicht unterstützt: Miet- und Kapitaleinkünfte, Renten, Auslandseinkünfte, Behindertenpauschbetrag. Bei solchen Einkünften ist das Ergebnis unvollständig.", cmpNoStep: "Der Vergleich Zusammen/Einzeln wird bei Stiefkindern nicht angezeigt." },
};
for (const k of Object.keys(NEW)) Object.assign(T[k], NEW[k]);

// Weitere Einkünfte und Abzüge (je Person, über Schalter eingeblendet)
const OTH_MIETE = [
  ["mieteEinnahmen", "€", "Mieteinnahmen (Anlage V)", L("Kira geliri: yıl boyunca aldığın toplam kira", "Rental income: total rent received this year"), false,
    { tr: "Yıllık toplam. Ek gider (Nebenkosten) ödemeleri kiracıdan aldıysan onları da ekle.", en: "Yearly total. Include Nebenkosten payments received from the tenant.", de: "Jahressumme. Nebenkosten-Vorauszahlungen des Mieters mitzählen." }],
  ["mieteAusgaben", "€", "Werbungskosten Vermietung", L("Kira geliri için giderler toplamı", "Expenses for the rental property, total"), false,
    { tr: "Kredi FAİZİ (anapara değil), bina amortismanı (AfA, genelde yıllık %2), tamir-bakım, Hausgeld, Grundsteuer, sigorta, yönetim, Nebenkosten ödemelerin. Kredi anaparası (Tilgung) gider değildir.", en: "Loan INTEREST (not principal), building depreciation (AfA, usually 2 % per year), repairs, Hausgeld, property tax, insurance, management, running costs you paid. Loan principal is not an expense.", de: "Schuldzinsen (nicht Tilgung), AfA (meist 2 % jährlich), Instandhaltung, Hausgeld, Grundsteuer, Versicherung, Verwaltung, gezahlte Nebenkosten." }],
];
const OTH_KAP = [
  ["kapital", "€", "Kapitalerträge (Anlage KAP)", L("Sermaye geliri toplamı: faiz, temettü, satış kazancı", "Capital income total: interest, dividends, sale gains"), false,
    { tr: "Bankanın 'Jahressteuerbescheinigung' belgesindeki toplam. Birden fazla bankan varsa topla. Net tutarı yaz (zarar mahsup edilmiş hali).", en: "Total from your bank's 'Jahressteuerbescheinigung'. Add all banks. Enter the net amount (after loss offsetting).", de: "Summe laut Jahressteuerbescheinigung. Mehrere Banken zusammenzählen. Netto nach Verlustverrechnung eintragen." }],
  ["kapitalSteuer", "€", "Einbehaltene Kapitalertragsteuer, Soli, Kirchensteuer", L("Bankanın kestiği toplam vergi (Kapitalertragsteuer + Soli + kilise vergisi)", "Total tax your bank withheld (capital gains tax + Soli + church tax)"), false,
    { tr: "Aynı belgede yazar. Banka vergi kesmediyse (Freistellungsauftrag yeterliyse) boş bırak.", en: "Shown on the same document. Leave empty if nothing was withheld (Freistellungsauftrag was enough).", de: "Steht auf derselben Bescheinigung. Leer lassen, wenn nichts einbehalten wurde." }],
];
const OTH_RENTE = [
  ["rente", "€", "Rente (Anlage R), Bruttobetrag", L("Yıllık BRÜT emekli maaşı (Deutsche Rentenversicherung)", "Yearly GROSS pension (Deutsche Rentenversicherung)"), false,
    { tr: "Rentenbezugsmitteilung belgesinden, sağlık/bakım kesintisi öncesi toplam.", en: "From the Rentenbezugsmitteilung, before health/care deductions.", de: "Aus der Rentenbezugsmitteilung, vor Abzug der Kranken-/Pflegeversicherung." }],
  ["renteBeginn", "Jahr", "Beginn der Rente", L("Emekliliğin başladığı yıl, örneğin 2021", "Year the pension started, e.g. 2021"), false,
    { tr: "Bu yıl, maaşın ne kadarının vergilendiğini belirler (2021'de başladıysa %81, 2025'te başladıysa %83,5).", en: "This year decides how much of the pension is taxed (81 % if started in 2021, 83.5 % if in 2025).", de: "Das Jahr bestimmt den Besteuerungsanteil (2021: 81 %, 2025: 83,5 %)." }],
  ["renteKvPv", "€", "Kranken- und Pflegeversicherung aus der Rente", L("Emekli maaşından kesilen sağlık + bakım sigortası (SENİN ödediğin kısım)", "Health + care insurance deducted from the pension (YOUR share)"), false,
    { tr: "Rentenbezugsmitteilung'da yazar. Rentenversicherung'un ödediği yarı payı yazma.", en: "Shown on the Rentenbezugsmitteilung. Do not enter the half paid by the pension fund.", de: "Steht in der Rentenbezugsmitteilung. Den Zuschuss des Rentenversicherungsträgers nicht eintragen." }],
];
const OTH_ARENTE = [
  ["auslandRente", "€", "Ausländische Rente (Türkei), Bruttobetrag", L("Türkiye'den yıllık BRÜT emekli maaşı (€ cinsinden)", "Yearly GROSS pension from Turkey (in €)"), false,
    { tr: "TL ise yıllık ortalama kurla € yap. Tüm SGK / Bağ-Kur maaşlarını topla.", en: "If in TL, convert to € at the yearly average rate. Add all SGK / Bağ-Kur pensions.", de: "Bei TL mit dem Jahresdurchschnittskurs in € umrechnen. Alle SGK-/Bağ-Kur-Renten addieren." }],
  ["auslandRenteBeginn", "Jahr", "Beginn der Rente", L("Emekliliğin başladığı yıl, örneğin 2014", "Year the pension started, e.g. 2014"), false],
];
const OTH_AUS = [
  ["auslandFrei", "€", "Steuerfreie ausländische Einkünfte (Progressionsvorbehalt)", L("Yurtdışında kazanılan, Almanya'da muaf gelir (brüt, € cinsinden)", "Foreign income exempt in Germany (gross, in €)"), false,
    { tr: "TL ise yıllık ortalama kurla € yap. Bu gelir vergi ödetmez ama vergi oranını yükseltir.", en: "If in another currency, convert to € at the yearly average rate. It is not taxed but raises your rate.", de: "Fremdwährung mit Jahresdurchschnittskurs in € umrechnen. Nicht steuerpflichtig, erhöht aber den Steuersatz." }],
];
const OTH_BEH = [
  ["gdb", "GdB", "Grad der Behinderung (GdB)", L("Engel derecesi (GdB), 20 ile 100 arası", "Degree of disability (GdB), 20 to 100"), false,
    { tr: "Schwerbehindertenausweis'taki sayı, örneğin 50.", en: "The number on your Schwerbehindertenausweis, e.g. 50.", de: "Zahl auf dem Schwerbehindertenausweis, z. B. 50." }],
];
const OTHG = [["miete", "tMiete", OTH_MIETE], ["kap", "tKap", OTH_KAP], ["rente", "tRente", OTH_RENTE], ["arente", "tARente", OTH_ARENTE], ["aus", "tAus", OTH_AUS], ["beh", "tBeh", OTH_BEH]];
const OTH_GROUP = {}; OTHG.forEach(([g, , fs]) => fs.forEach((f) => (OTH_GROUP[f[0]] = g)));
const OTH_T = {
  tr: {
    scope: "Bekârım (Steuerklasse I veya II), maaşlı, serbest çalışan ve/veya emekliyim", warn: "Bu sürüm bekâr kişiler için hesaplar (çocuklu tek ebeveyn dahil). Henüz yok: yurtdışında ödenen verginin mahsubu, zarar taşıma (Verlustvortrag), Gewerbesteuer indirimi, Türkiye SGK/Bağ-Kur dışındaki yurtdışı emekli maaşları.",
    scopeM: "Evliyiz (maaşlı, serbest ve/veya emekli). Çocuğumuz yok ya da ikimizin ortak çocuğu var. Ortak ve ayrı beyanı karşılaştır", warnM: "Ortak beyan şimdilik yalnızca ikinizin ortak çocukları için hesaplar (tek ebeveyn ve üvey çocuk yok). Ayrıca henüz yok: yurtdışı vergi mahsubu, zarar taşıma, Gewerbesteuer indirimi, SGK/Bağ-Kur dışı yurtdışı emekli maaşları.",
    wNone: "Maaşım yok (ör. sadece emekli maaşı)", noWage: "Bu kişinin maaşı ya da serbest geliri yok (ör. sadece emekli maaşı)",
    oth: "Diğer gelirler ve indirimler", othD: "Sadece sana uyanları işaretle. Hiçbiri yoksa direkt devam et.",
    tMiete: "Kira gelirim var (Anlage V)", tMieteD: "Sahibi olduğun ve kiraya verdiğin ev/daire için. Kendi oturduğun ev burada sayılmaz. Tutarlar yıllık toplam, euro olarak.",
    tKap: "Sermaye gelirim var: faiz, temettü, hisse/ETF kazancı (Anlage KAP)", tKapD: "Bankan Ocak-Mart arasında 'Jahressteuerbescheinigung' gönderir. Banka çoğu zaman %25 vergiyi zaten keser. Uygulama, normal tarifle hesaplamanın senin için daha ucuz olup olmadığını (Günstigerprüfung) kendisi karşılaştırır.",
    tRente: "Almanya'dan emekli maaşı alıyorum (Deutsche Rentenversicherung, Anlage R)", tRenteD: "Yıllık brüt tutarı ve emekliliğin başladığı yılı yaz. Türkiye'den emekli maaşı için bunu DEĞİL, aşağıdaki ayrı kutuyu kullan.", tARente: "Türkiye'den emekli maaşı alıyorum (SGK / Bağ-Kur, Anlage R-AUS)", tARenteD: "Almanya-Türkiye çifte vergilendirme anlaşmasına (DBA) göre yıllık brüt 10.000 €'ya kadar olan kısım Almanya'da vergilenir. Üstü Almanya'da vergi dışı kalır ama vergi oranını yükseltir. Türkiye üstteki kısımdan ayrıca vergi isteyebilir, bu hesaba katılmadı. Bu kural 2015 tarihli bir kaynağa dayanıyor ve güncel kaynaktan doğrulanmadı. Memur emekli maaşı (Emekli Sandığı) için kullanma.",
    tAus: "Yurtdışında kazandığım, Almanya'da vergiden muaf gelirim var (Anlage N-AUS / AUS)", tAusD: "Çifte vergilendirme anlaşması (DBA) gereği Almanya'da vergilenmeyen gelir. Vergi ödemezsin ama gelir vergi oranını yükseltir (Progressionsvorbehalt). Yurtdışında ödediğin vergiyi mahsup ettirme bu sürümde yok.",
    tBeh: "Engelli raporum var (Schwerbehindertenausweis)", tBehD: "Engel derecesine (GdB) göre sabit bir tutar (Pauschbetrag) vergiye esas gelirinden düşülür.", hilf: "Kartta Merkzeichen H, Bl veya TBl yazıyor (bakıma muhtaç / kör)",
    rMiete: "Kira geliri (gelir − gider)", rRente: "Emekli maaşı (vergilenen kısım − 102 € Pauschbetrag)", rBeh: "Engelli Pauschbetrag", kapT: "Sermaye geliri (normal tarife dahil)", kapRow: "Sermaye geliri: Abgeltungsteuer + Soli + Kirchensteuer",
    kapTarifN: "Günstigerprüfung: sermaye gelirinin normal tarifle vergilendirilmesi daha ucuz çıktı. Fark: {x}. Anlage KAP'ta 'Günstigerprüfung' kutusunu işaretle.", kapAbgN: "Sermaye geliri %25 Abgeltungsteuer ile vergilendi. Normal tarif daha pahalı olacaktı, bu yüzden bu yol seçildi.",
  },
  en: {
    scope: "I am single (Steuerklasse I or II), employed, self-employed and/or retired", warn: "This version covers single people (single parents included). Not yet covered: credit for tax paid abroad, loss carry-forward (Verlustvortrag), trade tax credit, foreign pensions other than Turkish SGK / Bağ-Kur.",
    scopeM: "We are married (employed, self-employed and/or retired). We have no children or only joint children. Compare joint and separate filing", warnM: "Joint filing currently covers only children of both partners (no single parents or stepchildren). Also not yet covered: credit for foreign tax, loss carry-forward, trade tax credit, foreign pensions other than SGK / Bağ-Kur.",
    wNone: "No salary (e.g. pension only)", noWage: "This person has no salary or self-employed income (e.g. pension only)",
    oth: "Other income and allowances", othD: "Tick only what applies to you. If nothing applies, just continue.",
    tMiete: "I have rental income (Anlage V)", tMieteD: "For a property you own and rent out. The home you live in does not count. Yearly totals in euro.",
    tKap: "I have capital income: interest, dividends, share/ETF gains (Anlage KAP)", tKapD: "Your bank sends a 'Jahressteuerbescheinigung' between January and March. The bank usually withholds 25 % already. The app compares by itself whether the normal tax rate is cheaper for you (Günstigerprüfung).",
    tRente: "I receive a German pension (Deutsche Rentenversicherung, Anlage R)", tRenteD: "Enter the yearly gross amount and the year the pension started. For a pension from Turkey use the separate box below instead.", tARente: "I receive a pension from Turkey (SGK / Bağ-Kur, Anlage R-AUS)", tARenteD: "Under the Germany-Turkey tax treaty (DBA), the part up to 10,000 € gross per year is taxed in Germany. The rest is exempt in Germany but raises your tax rate. Turkey may tax the upper part separately, which is not included. This rule comes from a 2015 source and was not checked against a current one. Do not use for civil-servant pensions (Emekli Sandığı).",
    tAus: "I have foreign income that is exempt in Germany (Anlage N-AUS / AUS)", tAusD: "Income not taxed in Germany under a double taxation treaty (DBA). You pay no tax on it, but it raises your tax rate (Progressionsvorbehalt). Credit for tax paid abroad is not in this version.",
    tBeh: "I have a disability certificate (Schwerbehindertenausweis)", tBehD: "A fixed amount (Pauschbetrag) based on your degree of disability (GdB) is deducted from your taxable income.", hilf: "The card shows Merkzeichen H, Bl or TBl (helpless / blind)",
    rMiete: "Rental income (income − expenses)", rRente: "Pension (taxable part − 102 € allowance)", rBeh: "Disability allowance", kapT: "Capital income (added to normal tax)", kapRow: "Capital income: Abgeltungsteuer + Soli + church tax",
    kapTarifN: "Günstigerprüfung: taxing your capital income at the normal rate is cheaper. Saving: {x}. Tick 'Günstigerprüfung' in Anlage KAP.", kapAbgN: "Capital income was taxed at the flat 25 % Abgeltungsteuer. The normal rate would have cost more, so this route was chosen.",
  },
  de: {
    scope: "Ich bin ledig (Steuerklasse I oder II), angestellt, selbständig und/oder Rentner", warn: "Diese Version rechnet für Ledige (auch Alleinerziehende). Noch nicht enthalten: Anrechnung ausländischer Steuer, Verlustvortrag, Gewerbesteuer-Anrechnung, ausländische Renten außer türkischer SGK / Bağ-Kur.",
    scopeM: "Wir sind verheiratet (angestellt, selbständig und/oder in Rente). Wir haben keine oder nur gemeinsame Kinder. Zusammen- und Einzelveranlagung vergleichen", warnM: "Die Zusammenveranlagung rechnet derzeit nur mit gemeinsamen Kindern (keine Alleinerziehenden, keine Stiefkinder). Noch nicht enthalten: Anrechnung ausländischer Steuer, Verlustvortrag, Gewerbesteuer-Anrechnung, ausländische Renten außer SGK / Bağ-Kur.",
    wNone: "Kein Gehalt (z. B. nur Rente)", noWage: "Diese Person hat kein Gehalt und keine selbständigen Einkünfte (z. B. nur Rente)",
    oth: "Weitere Einkünfte und Abzüge", othD: "Nur ankreuzen, was auf dich zutrifft. Trifft nichts zu, einfach weiter.",
    tMiete: "Ich habe Mieteinnahmen (Anlage V)", tMieteD: "Für eine vermietete Immobilie in deinem Eigentum. Die selbstgenutzte Wohnung zählt nicht. Jahressummen in Euro.",
    tKap: "Ich habe Kapitalerträge: Zinsen, Dividenden, Aktien-/ETF-Gewinne (Anlage KAP)", tKapD: "Deine Bank schickt zwischen Januar und März eine Jahressteuerbescheinigung. Meist ist die 25 % Abgeltungsteuer schon einbehalten. Die App prüft selbst, ob der normale Steuertarif für dich günstiger ist (Günstigerprüfung).",
    tRente: "Ich beziehe eine deutsche Rente (Deutsche Rentenversicherung, Anlage R)", tRenteD: "Jahresbruttobetrag und Jahr des Rentenbeginns eintragen. Für eine Rente aus der Türkei bitte das separate Feld darunter verwenden.", tARente: "Ich beziehe eine Rente aus der Türkei (SGK / Bağ-Kur, Anlage R-AUS)", tARenteD: "Nach dem Doppelbesteuerungsabkommen Deutschland-Türkei wird der Teil bis 10.000 € brutto pro Jahr in Deutschland besteuert. Der Rest ist in Deutschland frei, erhöht aber den Steuersatz. Die Türkei kann den oberen Teil zusätzlich besteuern, das ist nicht eingerechnet. Die Regel stammt aus einer Quelle von 2015 und wurde nicht an aktueller Quelle geprüft. Nicht für Beamtenpensionen (Emekli Sandığı) verwenden.",
    tAus: "Ich habe ausländische Einkünfte, die in Deutschland steuerfrei sind (Anlage N-AUS / AUS)", tAusD: "Einkünfte, die nach einem Doppelbesteuerungsabkommen (DBA) in Deutschland nicht besteuert werden. Sie erhöhen aber den Steuersatz (Progressionsvorbehalt). Die Anrechnung ausländischer Steuer ist in dieser Version nicht enthalten.",
    tBeh: "Ich habe einen Schwerbehindertenausweis", tBehD: "Je nach Grad der Behinderung (GdB) wird ein fester Betrag (Pauschbetrag) vom zu versteuernden Einkommen abgezogen.", hilf: "Auf dem Ausweis steht Merkzeichen H, Bl oder TBl (hilflos / blind)",
    rMiete: "Mieteinkünfte (Einnahmen − Werbungskosten)", rRente: "Rente (steuerpflichtiger Teil − 102 € Pauschbetrag)", rBeh: "Behinderten-Pauschbetrag", kapT: "Kapitalerträge (in den Tarif einbezogen)", kapRow: "Kapitalerträge: Abgeltungsteuer + Soli + Kirchensteuer",
    kapTarifN: "Günstigerprüfung: Die Besteuerung der Kapitalerträge im normalen Tarif ist günstiger. Ersparnis: {x}. In der Anlage KAP „Günstigerprüfung“ ankreuzen.", kapAbgN: "Die Kapitalerträge wurden mit 25 % Abgeltungsteuer besteuert. Der normale Tarif wäre teurer gewesen.",
  },
};
for (const k of Object.keys(OTH_T)) Object.assign(T[k], OTH_T[k]);
T.uk = UK.ui; T.ar = AR.ui;

function num(v) {
  let s = String(v ?? "").trim().replace(/\s/g, "");
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (!/^\d+\.\d{1,2}$/.test(s)) s = s.replace(/\./g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
export default function App() {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem("lang");
      if (saved && T[saved]) return saved;
    } catch {}
    const n = (typeof navigator !== "undefined" && navigator.language ? navigator.language : "tr").slice(0, 2).toLowerCase();
    return T[n] ? n : "tr";
  });
  const setLang = (c) => { setLangState(c); try { localStorage.setItem("lang", c); } catch {} };
  const [tried, setTried] = useState(false);
  const [hash, setHash] = useState(() => (typeof location !== "undefined" ? location.hash : ""));
  useEffect(() => { const f = () => { setHash(location.hash); try { window.scrollTo({ top: 0 }); } catch {} }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const legalPage = hash === "#/impressum" ? "impressum" : hash === "#/datenschutz" ? "datenschutz" : null;
  const [year, setYear] = useState(2025);
  const [status, setStatus] = useState("single");
  const [work, setWork] = useState("emp");
  const [art, setArt] = useState("freiberuf");
  const [ok, setOk] = useState(false);
  const [stage, setStage] = useState(0);
  const [church, setChurch] = useState(0);
  const [v, setV] = useState({});
  const [copied, setCopied] = useState(false);
  const [allein, setAllein] = useState(false);
  const [fbAllein, setFbAllein] = useState(false);
  const [selfA, setSelfA] = useState(false);
  const [selfB, setSelfB] = useState(false);
  const t = { ...T.en, ...T[lang] };
  useEffect(() => { try { window.scrollTo({ top: 0 }); } catch {} }, [stage]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const married = status === "married";
  const widow = status === "widowed";
  const emp = work === "emp" || work === "both";
  const sel = work === "self" || work === "both";
  const steps = married ? ["a", "b", "oth", "shared"] : [...(emp ? ["lst", "exp"] : []), ...(sel ? ["self"] : []), ...(emp ? [] : ["common"]), "oth"];
  const last = steps.length + 1;
  const cur = stage >= 1 && stage < last ? steps[stage - 1] : null;
  const eur = (x, d = 0) => new Intl.NumberFormat(LOC[lang], { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const lab = (f) => (lang === "de" ? f[2] : f[3][lang] ?? EXTRA[lang]?.labels?.[f[0]] ?? f[3].en);
  const hint = (f) => (f[5] ? f[5][lang] ?? EXTRA[lang]?.hints?.[f[0]] ?? f[5].en : null);
  const kidMonths = () => Array.from({ length: Math.min(8, Math.floor(num(v.kinder))) }, (_, k) => { const m = num(v["km_" + k]); return v["km_" + k] === undefined || v["km_" + k] === "" ? 12 : Math.min(12, m); });
  const kidInput = () => ({ kinder: num(v.kinder), kinderMonate: kidMonths(), betreuungskosten: num(v.betreuungskosten) });
  const kidFaktor = () => Array.from({ length: Math.min(8, Math.floor(num(v.kinder))) }, (_, k) => (v["kh_" + k] === "1" && !fbAllein ? 0.5 : 1));
  const tog = (pre, g) => v[pre + "t_" + g] === "1";
  const oth = (pre) => { const o = {}; Object.keys(OTH_GROUP).forEach((k) => (o[k] = tog(pre, OTH_GROUP[k]) ? num(v[pre + k]) : 0)); o.hilflos = tog(pre, "beh") && v[pre + "hilflos"] === "1"; return o; };
  const pick = (pre, list, withSelf) => { const o = {}; list.forEach((f) => (o[f[0]] = v[pre + "nowage"] === "1" ? 0 : num(v[pre + f[0]]))); SELFKEYS.forEach((k) => (o[k] = withSelf ? num(v[pre + k]) : 0)); o.gewerbe = art === "gewerbe"; return Object.assign(o, oth(pre)); };
  const othBad = (married ? ["a_", "b_"] : [""]).some((pre) => tog(pre, "rente") && (!num(v[pre + "rente"]) || !num(v[pre + "renteBeginn"]))) || (married ? ["a_", "b_"] : [""]).some((pre) => tog(pre, "arente") && (!num(v[pre + "auslandRente"]) || !num(v[pre + "auslandRenteBeginn"]))) || (married ? ["a_", "b_"] : [""]).some((pre) => tog(pre, "beh") && num(v[pre + "gdb"]) < 20 && v[pre + "hilflos"] !== "1");

  const out = useMemo(() => {
    if (stage < last) return null;
    try {
      if (!married) {
        const i = { year, kirchensteuerSatz: church, gewerbe: art === "gewerbe" };
        [...F1, ...F2].forEach((f) => (i[f[0]] = emp || f[0] === "spenden" ? num(v[f[0]]) : 0));
        SELFKEYS.forEach((k) => (i[k] = sel ? num(v[k]) : 0));
        Object.assign(i, oth(""));
        Object.assign(i, kidInput(), { haushaltsnahe: num(v.haushaltsnahe), handwerker: num(v.handwerker), alleinerziehend: allein && !widow && num(v.kinder) > 0, kinderFreibetragAllein: fbAllein || widow, splitting: widow });
        return { r: estimate(i) };
      }
      const P = [...F1P, LOHNERSATZ, ...F2P];
      const cmp = vergleich({ year, a: pick("a_", P, selfA), b: pick("b_", P, selfB), haushaltsnahe: num(v.haushaltsnahe), handwerker: num(v.handwerker), spenden: num(v.spenden), kirchensteuerSatz: church, ...kidInput(), kinderFaktor: kidFaktor() });
      return { r: cmp.joint, cmp, joint: true };
    } catch (e) {
      return { err: e.message };
    }
  }, [stage, year, church, v, status, work, art, allein, fbAllein, selfA, selfB]);

  const field = (f, z, pre = "") => (
    <label className="field" key={pre + f[0]}>
      <span className="z">{z}</span>
      <span className="lb">
        <b>{lab(f)}</b>
        {lang !== "de" && <i>{f[2]}</i>}
        {hint(f) && <small>{hint(f)}</small>}
        <input inputMode="decimal" placeholder="0" value={v[pre + f[0]] ?? ""} onChange={(e) => setV({ ...v, [pre + f[0]]: e.target.value })} />
      </span>
    </label>
  );
  const Nav = ({ back, next, nextLabel, disabled }) => (
    <div className="row">
      <button className="btn ghost" onClick={back}>{t.back}</button>
      <button className="btn" disabled={disabled} onClick={next}>{nextLabel || t.next}</button>
    </div>
  );
  const pills = (list, val, set) => <div className="pills">{list.map(([k, n]) => <button key={k} className={"pill" + (val === k ? " on" : "")} onClick={() => set(k)}>{n}</button>)}</div>;

  const r = out?.r;
  const rowsOf = (pre, w, who) => {
    const n = (k) => num(v[pre + k]);
    const A = "Anlage N" + (who ? " · " + who : "");
    if (!(n("brutto") > 0)) return [];
    return [
      [A, "Bruttoarbeitslohn", eur(n("brutto"))],
      [A, "Einbehaltene Lohnsteuer", eur(n("lohnsteuer"), 2)],
      w.pendler > 0 && [A, `Entfernungspauschale (${n("commuteDays")} × ${n("commuteKm")} km)`, eur(w.pendler)],
      n("homeofficeDays") > 0 && [A, `Homeoffice-Tagespauschale (${n("homeofficeDays")} Tage)`, eur(w.homeoffice)],
      n("arbeitsmittel") > 0 && [A, "Arbeitsmittel", eur(n("arbeitsmittel"))],
      n("sonstigeWerbungskosten") > 0 && [A, "Übrige Werbungskosten", eur(n("sonstigeWerbungskosten"))],
    ];
  };
  const selfRows = (pre, sb, who) => {
    if (!sb?.aktiv) return [];
    const n = (k) => num(v[pre + k]);
    const S = (art === "gewerbe" ? "Anlage G" : "Anlage S") + (who ? " · " + who : "");
    const E = "Anlage EÜR" + (who ? " · " + who : "");
    const V = "Anlage Vorsorgeaufwand" + (who ? " · " + who : "");
    return [
      [E, "Betriebseinnahmen", eur(sb.einnahmen)],
      [E, "Betriebsausgaben (inkl. Fahrten und Homeoffice-Pauschale)", eur(sb.ausgaben + sb.fahrten + sb.homeoffice)],
      [E, "Gewinn", eur(sb.gewinn, 2)],
      [S, art === "gewerbe" ? "Gewinn aus Gewerbebetrieb (aus der EÜR übernommen)" : "Gewinn aus selbständiger Arbeit (aus der EÜR übernommen)", eur(sb.gewinn, 2)],
      n("kvEigen") > 0 && [V, "Basiskranken- und Pflegeversicherung (selbst gezahlt)", eur(n("kvEigen"))],
      n("basisrente") > 0 && [V, "Basisrente (Rürup)", eur(n("basisrente"))],
      n("vorauszahlungen") > 0 && ["Bescheid / Mantelbogen", "Geleistete Vorauszahlungen (zur Kontrolle)", eur(n("vorauszahlungen"), 2)],
    ];
  };
  const pk = (x, k) => (Array.isArray(x) ? x[k] : x);
  const othRows = (pre, who, res, k) => {
    const n = (key) => (tog(pre, OTH_GROUP[key]) ? num(v[pre + key]) : 0);
    const w = who ? " · " + who : "";
    const rt = pk(res.rente, k);
    return [
      tog(pre, "miete") && n("mieteEinnahmen") + n("mieteAusgaben") > 0 && ["Anlage V" + w, "Mieteinnahmen", eur(n("mieteEinnahmen"), 2)],
      tog(pre, "miete") && n("mieteAusgaben") > 0 && ["Anlage V" + w, "Werbungskosten (AfA, Schuldzinsen, Instandhaltung …)", eur(n("mieteAusgaben"), 2)],
      n("kapital") > 0 && ["Anlage KAP" + w, "Kapitalerträge (laut Steuerbescheinigung)", eur(n("kapital"), 2)],
      n("kapitalSteuer") > 0 && ["Anlage KAP" + w, "Einbehaltene Kapitalertragsteuer, Soli, Kirchensteuer", eur(n("kapitalSteuer"), 2)],
      n("kapital") > 0 && res.kapital?.modus === "tarif" && ["Anlage KAP" + w, "Antrag auf Günstigerprüfung", "✓"],
      rt?.rente > 0 && ["Anlage R" + w, `Leibrente (Rentenbeginn ${n("renteBeginn")}, Besteuerungsanteil ${String(rt.anteil).replace(".", ",")} %)`, eur(rt.rente, 2)],
      rt?.ausland?.rente > 0 && ["Anlage R-AUS" + w, `Rente aus der Türkei, Bruttobetrag (Rentenbeginn ${n("auslandRenteBeginn")}, Besteuerungsanteil ${String(rt.ausland.anteil).replace(".", ",")} %)`, eur(rt.ausland.rente, 2)],
      rt?.ausland?.progression > 0 && ["Anlage R-AUS" + w, "Davon nach DBA Türkei in Deutschland steuerfrei (Progressionsvorbehalt)", eur(rt.ausland.progression, 2)],
      n("renteKvPv") > 0 && ["Anlage Vorsorgeaufwand" + w, "Kranken- und Pflegeversicherung aus der Rente", eur(n("renteKvPv"), 2)],
      n("auslandFrei") > 0 && ["Anlage N-AUS / AUS" + w, "Steuerfreie ausländische Einkünfte (Progressionsvorbehalt)", eur(n("auslandFrei"), 2)],
      tog(pre, "beh") && behindertenPauschbetrag(n("gdb"), v[pre + "hilflos"] === "1") > 0 && ["Mantelbogen" + w, `Pauschbetrag für Menschen mit Behinderungen (${v[pre + "hilflos"] === "1" ? "Merkzeichen H/Bl/TBl" : "GdB " + n("gdb")})`, eur(behindertenPauschbetrag(n("gdb"), v[pre + "hilflos"] === "1"))],
    ];
  };
  const kindRows = (res) => res.kinder?.anzahl > 0 ? [
    ["Anlage Kind", `Kinder: ${res.kinder.anzahl} (Monate: ${res.kinder.monate.join(" / ")})`, eur(res.kinder.kindergeldGesamt)],
    num(v.betreuungskosten) > 0 && ["Anlage Kind", "Kinderbetreuungskosten (Rechnung, unbar)", eur(num(v.betreuungskosten))],
    res.entlastungsbetrag > 0 && ["Anlage Kind / Mantelbogen", "Entlastungsbetrag für Alleinerziehende (Steuerklasse II)", eur(res.entlastungsbetrag)],
  ] : [];
  const shared = () => [
    num(v.spenden) > 0 && ["Mantelbogen", "Spenden", eur(num(v.spenden))],
    num(v.haushaltsnahe) > 0 && ["Mantelbogen", "Haushaltsnahe Dienstleistungen (§ 35a)", eur(num(v.haushaltsnahe))],
    num(v.handwerker) > 0 && ["Mantelbogen", "Handwerkerleistungen (§ 35a)", eur(num(v.handwerker))],
  ];
  const rows = r && (married
    ? [...rowsOf("a_", r.werbungskosten[0], t.pa), ...selfRows("a_", selfA ? r.selbst[0] : null, t.pa), ...rowsOf("b_", r.werbungskosten[1], t.pb), ...selfRows("b_", selfB ? r.selbst[1] : null, t.pb),
      (num(v.a_lohnersatz) + num(v.b_lohnersatz)) > 0 && ["Mantelbogen", "Lohnersatzleistungen (Progressionsvorbehalt)", eur(num(v.a_lohnersatz) + num(v.b_lohnersatz))],
      ...othRows("a_", t.pa, r, 0), ...othRows("b_", t.pb, r, 1),
      ...shared(), ...kindRows(r)].filter(Boolean)
    : [...(emp ? rowsOf("", r.werbungskosten, "") : []), ...(sel ? selfRows("", r.selbst, "") : []), ...othRows("", "", r, 0), ...shared(), ...kindRows(r)].filter(Boolean));
  const copy = async () => {
    try { await navigator.clipboard.writeText(rows.map((x) => `${x[0]} | ${x[1]}: ${x[2]}`).join("\n")); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };
  const gross = married ? num(v.a_brutto) + num(v.b_brutto) : emp ? num(v.brutto) : 0;
  const wkSum = r ? (married ? r.wkAngesetzt[0] + r.wkAngesetzt[1] : r.wkAngesetzt) : 0;
  const gewinn = r ? (married ? r.selbst.reduce((x, y, k) => x + ((k === 0 ? selfA : selfB) ? y.gewinn : 0), 0) : r.selbst.gewinn) : 0;
  const sumOf = (x, f) => (Array.isArray(x) ? x.reduce((a, b) => a + f(b), 0) : x ? f(x) : 0);
  const mieteSum = r ? sumOf(r.miete, (x) => x.einkuenfte) : 0;
  const renteSum = r ? sumOf(r.rente, (x) => x.einkuenfte) : 0;
  const gwWarn = r && (married ? r.selbst.some((x, k) => (k === 0 ? selfA : selfB) && x.gewerbeUeberFreibetrag) : r.selbst.gewerbeUeberFreibetrag);

  const churchBlock = () => (
    <>
      <div className="lab">{t.church}</div>
      {pills([[0, t.none], [0.08, "8 %"], [0.09, "9 %"]], church, setChurch)}
      <p className="note">{t.ch}</p>
    </>
  );
  const kidBlock = (showSingle) => (
    <>
      <div className="lab">Anlage Kind</div>
      {KIDS.slice(0, 1).map((f) => field(f, f[1]))}
      {Array.from({ length: Math.min(8, Math.floor(num(v.kinder))) }, (_, k) => (
        <label className="field" key={"km" + k}>
          <span className="z">Monate</span>
          <span className="lb"><b>{t.mk.replace("{i}", k + 1)}</b><small>{t.mkd}</small>
            <input inputMode="numeric" placeholder="12" value={v["km_" + k] ?? ""} onChange={(e) => setV({ ...v, ["km_" + k]: e.target.value })} />
          </span>
        </label>
      ))}
      {!showSingle && Array.from({ length: Math.min(8, Math.floor(num(v.kinder))) }, (_, k) => (
        <label className="chk" key={"kh" + k}><input type="checkbox" checked={v["kh_" + k] === "1"} onChange={(e) => setV({ ...v, ["kh_" + k]: e.target.checked ? "1" : "" })} /><span>{t.half.replace("{i}", k + 1)}</span></label>
      ))}
      {KIDS.slice(1).map((f) => field(f, f[1]))}
      {!showSingle && Array.from({ length: Math.min(8, Math.floor(num(v.kinder))) }).some((_, k) => v["kh_" + k] === "1") && (
        <label className="chk"><input type="checkbox" checked={fbAllein} onChange={(e) => setFbAllein(e.target.checked)} /><span>{t.fa}</span></label>
      )}
      {showSingle && widow && num(v.kinder) > 0 && <p className="note">{t.widowK}</p>}
      {(showSingle ? !widow : false) && num(v.kinder) > 0 && (
        <>
          <label className="chk"><input type="checkbox" checked={allein} onChange={(e) => setAllein(e.target.checked)} /><span>{t.al}</span></label>
          <label className="chk"><input type="checkbox" checked={fbAllein} onChange={(e) => setFbAllein(e.target.checked)} /><span>{t.fa}</span></label>
        </>
      )}
    </>
  );
  const selfBlock = (pre) => (
    <>
      <div className="lab">{t.art}</div>
      {pills([["freiberuf", t.artS], ["gewerbe", t.artG]], art, setArt)}
      <p className="note">{t.selfD}</p>
      {SELF.map((f) => field(f, f[1], pre))}
      <p className="note">{t.selfN}</p>
    </>
  );
  const othBlock = (pre, who) => (
    <>
      {who && <div className="lab">{who}</div>}
      {OTHG.map(([g, tk, fields]) => (
        <div key={g}>
          <label className="chk"><input type="checkbox" checked={tog(pre, g)} onChange={(e) => setV({ ...v, [pre + "t_" + g]: e.target.checked ? "1" : "" })} /><span>{t[tk]}</span></label>
          {tog(pre, g) && (
            <>
              <p className="note">{t[tk + "D"]}</p>
              {fields.map((f) => field(f, f[1], pre))}
              {g === "beh" && <label className="chk"><input type="checkbox" checked={v[pre + "hilflos"] === "1"} onChange={(e) => setV({ ...v, [pre + "hilflos"]: e.target.checked ? "1" : "" })} /><span>{t.hilf}</span></label>}
            </>
          )}
        </div>
      ))}
    </>
  );
  const personStage = (pre, who, flag, setFlag) => (
    <>
      <div className="lab">{who}</div>
      <p className="sub">{t.personD}</p>
      <label className="chk"><input type="checkbox" checked={v[pre + "nowage"] === "1"} onChange={(e) => setV({ ...v, [pre + "nowage"]: e.target.checked ? "1" : "" })} /><span>{t.noWage}</span></label>
      {v[pre + "nowage"] !== "1" && <>
      {F1P.filter((f) => !f[4] || church > 0).map((f) => field(f, "Z. " + f[1], pre))}
      {field(LOHNERSATZ, "Z. " + LOHNERSATZ[1], pre)}
      <div className="lab" />
      {F2P.map((f) => field(f, f[1], pre))}</>}
      <label className="chk"><input type="checkbox" checked={flag} onChange={(e) => setFlag(e.target.checked)} /><span>{t.selfFlag}</span></label>
      {flag && selfBlock(pre)}
    </>
  );
  const personOk = (pre, flag) => v[pre + "nowage"] === "1" || (num(v[pre + "brutto"]) > 0 && num(v[pre + "lohnsteuer"]) > 0) || (flag && num(v[pre + "einnahmen"]) > 0);
  const title = { lst: t.s1, exp: t.s2, self: t.selfT, common: t.cm, a: t.s1, b: t.s1, oth: t.oth, shared: t.sh }[cur];

  return (
    <div className={"wrap" + (RTL.includes(lang) ? " rtl" : "")} dir={RTL.includes(lang) ? "rtl" : "ltr"}>
      <header>
        <div className="brand"><img src="/favicon.svg" alt="" width="30" height="30" />{BRAND}</div>
        <div className="pills">{LANGS.map(([c, n]) => <button key={c} className={"pill" + (lang === c ? " on" : "")} onClick={() => setLang(c)}>{n}</button>)}</div>
      </header>

      {legalPage && <Legal page={legalPage} />}
      {!legalPage && stage === 0 && (
        <div className="card">
          <h1>{t.tag}</h1>
          <p className="sub">{t.priv}</p>
          <div className="lab">{t.year}</div>
          {pills(YEARS.map((y) => [y, y]), year, setYear)}
          <div className="lab">{t.status}</div>
          {pills([["single", t.single], ["married", t.married], ["widowed", t.widow]], status, (k) => { setStatus(k); setOk(false); })}
          {widow && <p className="note">{t.widowN}</p>}
          {!married && (
            <>
              <div className="lab">{t.work}</div>
              {pills([["emp", t.wEmp], ["self", t.wSelf], ["both", t.wBoth], ["none", t.wNone]], work, setWork)}
            </>
          )}
          <label className="chk"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>{married ? t.scopeM : t.scope}</span></label>
          {!ok && <div className={"warn" + (tried ? " alert" : "")}>{married ? t.warnM : t.warn}</div>}
          <div className="row"><span /><button className="btn" onClick={() => (ok ? setStage(1) : setTried(true))}>{t.go}</button></div>
        </div>
      )}

      {!legalPage && cur && (
        <div className="card">
          <div className="dots">{Array.from({ length: last }, (_, n) => <span key={n} className={n < stage ? "on" : ""} />)}</div>
          <h2>{title} · {year}</h2>
          {cur === "lst" && (
            <>
              <p className="sub">{t.s1d}</p>
              {churchBlock()}
              <div className="lab" />
              {F1.filter((f) => !f[4] || church > 0).map((f) => field(f, "Z. " + f[1]))}
              <p className="note">{t.zn}</p>
              <Nav back={() => setStage(0)} next={() => setStage(stage + 1)} disabled={!num(v.brutto) || !num(v.lohnsteuer)} />
            </>
          )}
          {cur === "exp" && (
            <>
              <p className="sub">{t.s2d}</p>
              {F2.map((f) => field(f, f[1]))}
              {SHARED.map((f) => field(f, f[1]))}
              {kidBlock(true)}
              <Nav back={() => setStage(stage - 1)} next={() => setStage(stage + 1)} nextLabel={stage + 1 === last ? t.refund + " →" : undefined} />
            </>
          )}
          {cur === "self" && (
            <>
              {!emp && churchBlock()}
              {selfBlock("")}
              <Nav back={() => setStage(stage - 1)} next={() => setStage(stage + 1)} nextLabel={stage + 1 === last ? t.refund + " →" : undefined} disabled={!num(v.einnahmen)} />
            </>
          )}
          {cur === "common" && (
            <>
              {!sel && churchBlock()}
              {field(SPENDEN, SPENDEN[1])}
              {SHARED.map((f) => field(f, f[1]))}
              {kidBlock(true)}
              <Nav back={() => setStage(stage - 1)} next={() => setStage(stage + 1)} nextLabel={stage + 1 === last ? t.refund + " →" : undefined} />
            </>
          )}
          {cur === "a" && (
            <>
              {churchBlock()}
              {personStage("a_", t.pa, selfA, setSelfA)}
              <p className="note">{t.zn}</p>
              <Nav back={() => setStage(0)} next={() => setStage(2)} disabled={!personOk("a_", selfA)} />
            </>
          )}
          {cur === "b" && (
            <>
              {personStage("b_", t.pb, selfB, setSelfB)}
              <Nav back={() => setStage(1)} next={() => setStage(3)} disabled={!personOk("b_", selfB)} />
            </>
          )}
          {cur === "oth" && (
            <>
              <p className="sub">{t.othD}</p>
              {married ? <>{othBlock("a_", t.pa)}{othBlock("b_", t.pb)}</> : othBlock("", "")}
              <Nav back={() => setStage(stage - 1)} next={() => setStage(stage + 1)} nextLabel={stage + 1 === last ? t.refund + " →" : undefined} disabled={othBad} />
            </>
          )}
          {cur === "shared" && (
            <>
              <p className="sub">{t.shd}</p>
              {field(SPENDEN, SPENDEN[1])}
              {SHARED.map((f) => field(f, f[1]))}
              {kidBlock(false)}
              <Nav back={() => setStage(3)} next={() => setStage(5)} nextLabel={t.refund + " →"} />
            </>
          )}
        </div>
      )}

      {!legalPage && stage === last && out?.err && <div className="card"><div className="warn">{out.err}</div><Nav back={() => setStage(last - 1)} next={() => setStage(0)} nextLabel={t.again} /></div>}

      {!legalPage && stage === last && r && (
        <>
          <div className={"hero" + (r.erstattung < 0 ? " due" : "")}>
            <small>{r.erstattung >= 0 ? t.refund : t.due} · {year}</small>
            <strong>{eur(Math.abs(r.erstattung), 2)}</strong>
            <small>{t.note}</small>
          </div>
          <div className="card" style={{ marginBottom: 16 }}>
            <h2>{t.how}</h2>
            <div className="receipt" style={{ marginTop: 10 }}>
              {gross > 0 && <div><span>{t.gross}</span><span>{eur(gross, 2)}</span></div>}
              {gewinn !== 0 && <div><span>+ {t.gwn}</span><span>{eur(gewinn, 2)}</span></div>}
              {wkSum > 0 && <div><span>− {t.wk}</span><span>{eur(wkSum)}</span></div>}
              {mieteSum !== 0 && <div><span>{mieteSum > 0 ? "+" : "−"} {t.rMiete}</span><span>{eur(Math.abs(mieteSum), 2)}</span></div>}
              {renteSum > 0 && <div><span>+ {t.rRente}</span><span>{eur(renteSum)}</span></div>}
              <div><span>− {t.vor}</span><span>{eur(r.vorsorgeAnsatz ?? r.vorsorge.summe)}</span></div>
              <div><span>− {t.sa}</span><span>{eur(r.sonderausgabenPauschale)}</span></div>
              {r.entlastungsbetrag > 0 && <div><span>− {t.ent}</span><span>{eur(r.entlastungsbetrag)}</span></div>}
              {r.kinder?.betreuung > 0 && <div><span>− {t.betr}</span><span>{eur(r.kinder.betreuung)}</span></div>}
              {r.behinderung > 0 && <div><span>− {t.rBeh}</span><span>{eur(r.behinderung)}</span></div>}
              {r.kapital?.modus === "tarif" && <div><span>+ {t.kapT}</span><span>{eur(r.kapital.base, 2)}</span></div>}
              <div className="t"><span>= {t.zve}</span><span>{eur(r.zvE)}</span></div>
              {married && <div><span>{t.split}</span><span>×2</span></div>}
              {r.kinder?.anzahl > 0 && <div><span>{r.kinder.freibetragGuenstiger ? t.kfb : t.kgl}</span><span>{eur(r.kinder.freibetragGuenstiger ? r.kinder.freibetrag : Math.floor(r.kinder.kindergeld))}</span></div>}
              {r.progressionsSatz > 0 && <div><span>Progressionsvorbehalt</span><span>{(r.progressionsSatz * 100).toFixed(2)} %</span></div>}
              {r.ermaessigung > 0 && <div><span>− {t.gain}</span><span>{eur(r.ermaessigung)}</span></div>}
              <div><span>Einkommensteuer</span><span>{eur(r.einkommensteuer)}</span></div>
              <div><span>Solidaritätszuschlag</span><span>{eur(r.soli, 2)}</span></div>
              {r.kirchensteuer > 0 && <div><span>Kirchensteuer</span><span>{eur(r.kirchensteuer, 2)}</span></div>}
              {r.kapital?.modus === "abgeltung" && r.kapital.abgeltung.summe > 0 && <div><span>{t.kapRow}</span><span>{eur(r.kapital.abgeltung.summe, 2)}</span></div>}
              <div><span>{t.paid}</span><span>{eur(r.gezahlt, 2)}</span></div>
              <div className="t"><span>{t.res}</span><span>{eur(r.erstattung, 2)}</span></div>
            </div>
            {r.warnings.map((w) => <div className="warn" key={w}>{w}</div>)}
            {gwWarn && <div className="warn">{t.gwWarn}</div>}
            {r.kapital?.modus === "tarif" && <p className="note">{t.kapTarifN.replace("{x}", eur(r.kapital.ersparnis || 0, 2))}</p>}
            {r.kapital?.modus === "abgeltung" && r.kapital.base > 0 && <p className="note">{t.kapAbgN}</p>}
          </div>
          {out.cmp && !out.cmp.separate && num(v.kinder) > 0 && <div className="warn" style={{ marginBottom: 16 }}>{t.cmpNoStep}</div>}
          {out.cmp?.separate && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2>{t.cmpT}</h2>
              <div className="receipt" style={{ marginTop: 10 }}>
                <div><span>{t.cmpJ}</span><span>{eur(out.cmp.joint.erstattung, 2)}</span></div>
                <div><span>{t.cmpS}</span><span>{eur(out.cmp.separate.erstattung, 2)}</span></div>
              </div>
              <p className="sub" style={{ marginTop: 12 }}><b>{out.cmp.besser === "gleich" ? t.cmpEq : (out.cmp.besser === "zusammen" ? t.cmpJbetter : t.cmpSbetter).replace("{x}", eur(Math.abs(out.cmp.vorteil), 2))}</b></p>
              <p className="note">{t.cmpN}</p>
            </div>
          )}
          <div className="card">
            <h2>{t.elster}</h2>
            <p className="sub">{t.elsterD}</p>
            <table><tbody>{rows.map((x, k) => <tr key={k}><td><small>{x[0]}</small>{x[1]}</td><td>{x[2]}</td></tr>)}</tbody></table>
            <div className="row"><button className="btn ghost" onClick={() => setStage(last - 1)}>{t.back}</button><button className="btn" onClick={copy}>{copied ? t.copied : t.copy}</button></div>
            <p className="note">{t.disc}</p>
            {(lang === "uk" || lang === "ar") && <p className="note">{t.lang}</p>}
            <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => { setV({}); setStage(0); }}>{t.again}</button>
          </div>
        </>
      )}
      <footer className="foot">
        <span>{BRAND} · {t.disc}</span>
        <span><a href="#/impressum">Impressum</a> · <a href="#/datenschutz">Datenschutz</a></span>
      </footer>
    </div>
  );
}
