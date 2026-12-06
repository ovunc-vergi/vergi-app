import { useMemo, useState } from "react";
import { estimate } from "./engine/engine.js";

const BRAND = "Steuerkompass"; // çalışma adı: yalnızca burada değişir
const TEST = typeof location !== "undefined" && new URLSearchParams(location.search).has("test");
const YEARS = TEST ? [2025, 2024, 2023, 2022] : [2025, 2024, 2023]; // ?test=1 schaltet 2022 für Vergleichstests frei
const LANGS = [["tr", "Türkçe"], ["en", "English"], ["de", "Deutsch"]];
const LOC = { tr: "tr-TR", en: "en-GB", de: "de-DE" };

const T = {
  tr: { tag: "Almanya'da vergi iadeni anla. ELSTER'e güvenle gir.", year: "Vergi yılı", scope: "Maaşlıyım, bekârım (Steuerklasse I) ve çocuğum yok", warn: "Bu sürüm yalnızca bekâr, çocuksuz, maaşlı çalışanlar için doğru hesaplar. Diğer durumlar yakında.", go: "Başla", next: "İleri", back: "Geri", priv: "Verilerin sunucuya gönderilmez, cihazından çıkmaz.", s1: "Lohnsteuerbescheinigung", s1d: "Yıllık maaş belgendeki satırları olduğu gibi gir. Kenardaki numara belgedeki satırdır.", s2: "Giderler", s2d: "Sadece yaşadıklarını doldur, gerisi boş kalabilir.", church: "Kilise vergisi", none: "Yok", ch: "%8 Bayern ve Baden-Württemberg, %9 diğer eyaletler", refund: "Tahmini iade", due: "Tahmini ek ödeme", note: "Bu bir tahmindir, Finanzamt kararı değildir.", how: "Nasıl hesapladık", gross: "Brüt maaş", wk: "Werbungskosten (uygulanan)", vor: "Vorsorge (sigortalar)", sa: "Sonderausgaben-Pauschale", zve: "Vergilendirilecek gelir", paid: "Zaten ödenen", res: "Fark", elster: "ELSTER kopya kağıdı", elsterD: "Mein ELSTER'de şu alanlara yaz. Sigorta kalemleri çoğu zaman kendiliğinden gelir.", copy: "Kopyala", copied: "Kopyalandı ✓", again: "Baştan başla", zn: "Satır numaraları 2021, 2022 ve 2025 formlarında aynıdır. Yine de Almanca ad esastır.", disc: "Bilgilendirme amaçlıdır, vergi danışmanlığı değildir." },
  en: { tag: "Understand your German tax refund. Enter ELSTER with confidence.", year: "Tax year", scope: "I am employed, single (Steuerklasse I) and have no children", warn: "This version is accurate only for single, childless employees. Other cases are coming.", go: "Start", next: "Next", back: "Back", priv: "Your data is never sent to a server. It stays on your device.", s1: "Lohnsteuerbescheinigung", s1d: "Copy the lines from your annual wage statement as they are. The side number is the line on the document.", s2: "Expenses", s2d: "Fill in only what applies, leave the rest empty.", church: "Church tax", none: "None", ch: "8% Bayern and Baden-Württemberg, 9% other states", refund: "Estimated refund", due: "Estimated payment due", note: "This is an estimate, not a decision by the Finanzamt.", how: "How we calculated", gross: "Gross salary", wk: "Werbungskosten (applied)", vor: "Vorsorge (insurance)", sa: "Sonderausgaben lump sum", zve: "Taxable income", paid: "Already paid", res: "Difference", elster: "ELSTER cheat sheet", elsterD: "Enter these in Mein ELSTER. Insurance items are often pre-filled.", copy: "Copy", copied: "Copied ✓", again: "Start over", zn: "Line numbers are the same on the 2021, 2022 and 2025 forms. The German name is still what counts.", disc: "For information only, not tax advice." },
  de: { tag: "Verstehe deine Steuererstattung. Gib sie sicher in ELSTER ein.", year: "Steuerjahr", scope: "Ich bin angestellt, ledig (Steuerklasse I) und habe keine Kinder", warn: "Diese Version rechnet nur für ledige, kinderlose Angestellte korrekt. Weitere Fälle folgen.", go: "Los geht's", next: "Weiter", back: "Zurück", priv: "Deine Daten werden nie an einen Server gesendet. Sie bleiben auf deinem Gerät.", s1: "Lohnsteuerbescheinigung", s1d: "Übernimm die Zeilen deiner Jahresbescheinigung unverändert. Die Nummer am Rand ist die Zeile im Dokument.", s2: "Ausgaben", s2d: "Fülle nur aus, was zutrifft, der Rest bleibt leer.", church: "Kirchensteuer", none: "Keine", ch: "8 % Bayern und Baden-Württemberg, 9 % übrige Länder", refund: "Voraussichtliche Erstattung", due: "Voraussichtliche Nachzahlung", note: "Dies ist eine Schätzung, kein Bescheid des Finanzamts.", how: "So haben wir gerechnet", gross: "Bruttoarbeitslohn", wk: "Werbungskosten (angesetzt)", vor: "Vorsorgeaufwendungen", sa: "Sonderausgaben-Pauschbetrag", zve: "Zu versteuerndes Einkommen", paid: "Bereits gezahlt", res: "Differenz", elster: "ELSTER-Spickzettel", elsterD: "Trage diese Werte in Mein ELSTER ein. Versicherungsdaten sind oft vorausgefüllt.", copy: "Kopieren", copied: "Kopiert ✓", again: "Neu starten", zn: "Die Zeilennummern sind auf den Formularen 2021, 2022 und 2025 identisch. Maßgeblich bleibt die deutsche Bezeichnung.", disc: "Nur zur Information, keine Steuerberatung." },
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

function num(v) {
  let s = String(v ?? "").trim().replace(/\s/g, "");
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (!/^\d+\.\d{1,2}$/.test(s)) s = s.replace(/\./g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export default function App() {
  const [lang, setLang] = useState("tr");
  const [year, setYear] = useState(2025);
  const [ok, setOk] = useState(false);
  const [stage, setStage] = useState(0);
  const [church, setChurch] = useState(0);
  const [v, setV] = useState({});
  const [copied, setCopied] = useState(false);
  const t = T[lang];
  const eur = (x, d = 0) => new Intl.NumberFormat(LOC[lang], { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const lab = (f) => (lang === "de" ? f[2] : f[3][lang]);

  const out = useMemo(() => {
    if (stage < 3) return null;
    try {
      const i = { year, kirchensteuerSatz: church };
      [...F1, ...F2].forEach((f) => (i[f[0]] = num(v[f[0]])));
      return { r: estimate(i) };
    } catch (e) {
      return { err: e.message };
    }
  }, [stage, year, church, v]);

  const field = (f, z) => (
    <label className="field" key={f[0]}>
      <span className="z">{z}</span>
      <span className="lb">
        <b>{lab(f)}</b>
        {lang !== "de" && <i>{f[2]}</i>}
        {f[5] && <small>{f[5][lang]}</small>}
        <input inputMode="decimal" placeholder="0" value={v[f[0]] ?? ""} onChange={(e) => setV({ ...v, [f[0]]: e.target.value })} />
      </span>
    </label>
  );
  const Nav = ({ back, next, nextLabel, disabled }) => (
    <div className="row">
      <button className="btn ghost" onClick={back}>{t.back}</button>
      <button className="btn" disabled={disabled} onClick={next}>{nextLabel || t.next}</button>
    </div>
  );

  const r = out?.r;
  const rows = r && [
    ["Anlage N", "Bruttoarbeitslohn", eur(num(v.brutto))],
    ["Anlage N", "Einbehaltene Lohnsteuer", eur(num(v.lohnsteuer), 2)],
    r.werbungskosten.pendler > 0 && ["Anlage N", `Entfernungspauschale (${num(v.commuteDays)} × ${num(v.commuteKm)} km)`, eur(r.werbungskosten.pendler)],
    num(v.homeofficeDays) > 0 && ["Anlage N", `Homeoffice-Tagespauschale (${num(v.homeofficeDays)} Tage)`, eur(r.werbungskosten.homeoffice)],
    num(v.arbeitsmittel) > 0 && ["Anlage N", "Arbeitsmittel", eur(num(v.arbeitsmittel))],
    num(v.sonstigeWerbungskosten) > 0 && ["Anlage N", "Übrige Werbungskosten", eur(num(v.sonstigeWerbungskosten))],
    num(v.spenden) > 0 && ["Mantelbogen", "Spenden", eur(num(v.spenden))],
  ].filter(Boolean);
  const copy = async () => {
    try { await navigator.clipboard.writeText(rows.map((x) => `${x[0]} | ${x[1]}: ${x[2]}`).join("\n")); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };

  return (
    <div className="wrap">
      <header>
        <div className="brand"><i />{BRAND}</div>
        <div className="pills">{LANGS.map(([c, n]) => <button key={c} className={"pill" + (lang === c ? " on" : "")} onClick={() => setLang(c)}>{n}</button>)}</div>
      </header>

      {stage === 0 && (
        <div className="card">
          <h1>{t.tag}</h1>
          <p className="sub">{t.priv}</p>
          <div className="lab">{t.year}</div>
          <div className="pills">{YEARS.map((y) => <button key={y} className={"pill" + (year === y ? " on" : "")} onClick={() => setYear(y)}>{y}</button>)}</div>
          <label className="chk"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>{t.scope}</span></label>
          {!ok && <div className="warn">{t.warn}</div>}
          <div className="row"><span /><button className="btn" disabled={!ok} onClick={() => setStage(1)}>{t.go}</button></div>
        </div>
      )}

      {(stage === 1 || stage === 2) && (
        <div className="card">
          <div className="dots">{[1, 2, 3].map((n) => <span key={n} className={n <= stage ? "on" : ""} />)}</div>
          <h2>{stage === 1 ? t.s1 : t.s2} · {year}</h2>
          <p className="sub">{stage === 1 ? t.s1d : t.s2d}</p>
          {stage === 1 && (
            <>
              <div className="lab">{t.church}</div>
              <div className="pills">{[[0, t.none], [0.08, "8 %"], [0.09, "9 %"]].map(([s, n]) => <button key={s} className={"pill" + (church === s ? " on" : "")} onClick={() => setChurch(s)}>{n}</button>)}</div>
              <p className="note">{t.ch}</p>
              <div className="lab" />
              {F1.filter((f) => !f[4] || church > 0).map((f) => field(f, "Z. " + f[1]))}
              <p className="note">{t.zn}</p>
              <Nav back={() => setStage(0)} next={() => setStage(2)} disabled={!num(v.brutto) || !num(v.lohnsteuer)} />
            </>
          )}
          {stage === 2 && (
            <>
              {F2.map((f) => field(f, f[1]))}
              <Nav back={() => setStage(1)} next={() => setStage(3)} nextLabel={t.refund + " →"} />
            </>
          )}
        </div>
      )}

      {stage === 3 && out?.err && <div className="card"><div className="warn">{out.err}</div><Nav back={() => setStage(2)} next={() => setStage(0)} nextLabel={t.again} /></div>}

      {stage === 3 && r && (
        <>
          <div className={"hero" + (r.erstattung < 0 ? " due" : "")}>
            <small>{r.erstattung >= 0 ? t.refund : t.due} · {year}</small>
            <strong>{eur(Math.abs(r.erstattung), 2)}</strong>
            <small>{t.note}</small>
          </div>
          <div className="card" style={{ marginBottom: 16 }}>
            <h2>{t.how}</h2>
            <div className="receipt" style={{ marginTop: 10 }}>
              <div><span>{t.gross}</span><span>{eur(num(v.brutto), 2)}</span></div>
              <div><span>− {t.wk}</span><span>{eur(r.werbungskosten.angesetzt)}</span></div>
              <div><span>− {t.vor}</span><span>{eur(r.vorsorgeAnsatz)}</span></div>
              <div><span>− {t.sa}</span><span>{eur(r.sonderausgabenPauschale)}</span></div>
              <div className="t"><span>= {t.zve}</span><span>{eur(r.zvE)}</span></div>
              {r.progressionsSatz && <div><span>Progressionsvorbehalt</span><span>{(r.progressionsSatz * 100).toFixed(2)} %</span></div>}
              <div><span>Einkommensteuer</span><span>{eur(r.einkommensteuer)}</span></div>
              <div><span>Solidaritätszuschlag</span><span>{eur(r.soli, 2)}</span></div>
              {r.kirchensteuer > 0 && <div><span>Kirchensteuer</span><span>{eur(r.kirchensteuer, 2)}</span></div>}
              <div><span>{t.paid}</span><span>{eur(r.gezahlt, 2)}</span></div>
              <div className="t"><span>{t.res}</span><span>{eur(r.erstattung, 2)}</span></div>
            </div>
            {r.warnings.map((w) => <div className="warn" key={w}>{w}</div>)}
          </div>
          <div className="card">
            <h2>{t.elster}</h2>
            <p className="sub">{t.elsterD}</p>
            <table><tbody>{rows.map((x, k) => <tr key={k}><td><small>{x[0]}</small>{x[1]}</td><td>{x[2]}</td></tr>)}</tbody></table>
            <div className="row"><button className="btn ghost" onClick={() => setStage(2)}>{t.back}</button><button className="btn" onClick={copy}>{copied ? t.copied : t.copy}</button></div>
            <p className="note">{t.disc}</p>
            <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => { setV({}); setStage(0); }}>{t.again}</button>
          </div>
        </>
      )}
    </div>
  );
}
