import { LEGAL as L, isDraft } from "./legal.js";

function Impressum() {
  return (
    <>
      <h1>Impressum</h1>
      <h2>Angaben gemäß § 5 DDG</h2>
      <p>{L.name}<br />{L.street}<br />{L.city}<br />{L.country}</p>
      <h2>Kontakt</h2>
      <p>E-Mail: {L.email}{L.phone ? <><br />Telefon: {L.phone}</> : null}</p>
      {L.ustId && <><h2>Umsatzsteuer-ID</h2><p>Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: {L.ustId}</p></>}
      <h2>Keine Steuerberatung</h2>
      <p>
        Dieses Angebot ist eine Rechen- und Ausfüllhilfe. Es stellt keine Steuerberatung und keine geschäftsmäßige Hilfeleistung in Steuersachen im Sinne des Steuerberatungsgesetzes dar.
        Die Berechnungen sind unverbindliche Schätzungen. Maßgeblich ist allein der Steuerbescheid des zuständigen Finanzamts. Für Entscheidungen in Ihrem Einzelfall wenden Sie sich bitte an eine Steuerberaterin, einen Steuerberater oder einen Lohnsteuerhilfeverein.
      </p>
      <h2>Haftung für Inhalte</h2>
      <p>
        Die Inhalte wurden mit Sorgfalt erstellt. Für Richtigkeit, Vollständigkeit und Aktualität wird keine Gewähr übernommen. Steuerrecht und Steuerwerte ändern sich; geprüft wurden die Werte für die angebotenen Veranlagungszeiträume nach bestem Wissen.
        Eine Haftung für Schäden, die aus der Nutzung der Berechnungen entstehen, ist im gesetzlich zulässigen Rahmen ausgeschlossen. Dies gilt nicht für Vorsatz, grobe Fahrlässigkeit sowie Schäden aus der Verletzung von Leben, Körper oder Gesundheit.
      </p>
      <h2>Übersetzungen</h2>
      <p>Die Oberfläche steht in mehreren Sprachen zur Verfügung. Die Übersetzungen dienen dem Verständnis. Maßgeblich sind die deutschen Begriffe der amtlichen Formulare und diese rechtlichen Texte in deutscher Sprache.</p>
    </>
  );
}

function Datenschutz() {
  return (
    <>
      <h1>Datenschutzerklärung</h1>
      <h2>1. Verantwortlicher</h2>
      <p>{L.name}, {L.street}, {L.city}, {L.country}<br />E-Mail: {L.email}</p>

      <h2>2. Kurzfassung</h2>
      <p>
        Es gibt kein Benutzerkonto und keine Registrierung. Alle Angaben, die Sie in die Berechnung eingeben (zum Beispiel Lohnsteuerbescheinigung, Ausgaben, Kinder), werden ausschließlich in Ihrem Browser verarbeitet.
        Sie werden nicht an unseren Server oder an Dritte übertragen und nicht gespeichert. Beim Neuladen oder Schließen der Seite sind sie gelöscht.
      </p>

      <h2>3. Hosting und Server-Logdateien</h2>
      <p>
        Diese Website wird bei Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA, gehostet. Beim Aufruf der Seite verarbeitet der Hosting-Anbieter technisch notwendige Verbindungsdaten
        (IP-Adresse, Datum und Uhrzeit, aufgerufene Adresse, Browser- und Betriebssystemangaben, Referrer-URL), um die Seite auszuliefern und die Sicherheit zu gewährleisten.
        Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am sicheren und effizienten Betrieb der Website).
      </p>
      <p>
        Mit dem Anbieter besteht ein Vertrag zur Auftragsverarbeitung. Eine Übermittlung in die USA stützt sich auf den Angemessenheitsbeschluss der EU-Kommission zum EU-U.S. Data Privacy Framework; Vercel ist nach eigenen Angaben unter diesem Rahmenwerk zertifiziert.
        Die Speicherdauer der Logdaten richtet sich nach den Vorgaben des Anbieters.
      </p>

      <h2>4. Lokale Speicherung im Browser</h2>
      <p>
        Wir speichern ausschließlich Ihre gewählte Sprache im lokalen Speicher Ihres Browsers (Schlüssel „lang“), damit die Seite beim nächsten Besuch in derselben Sprache erscheint.
        Es werden keine Cookies gesetzt. Die Speicherung erfolgt zur Bereitstellung einer von Ihnen ausdrücklich gewählten Funktion (§ 25 Abs. 2 Nr. 2 TDDDG). Sie können den Eintrag jederzeit in Ihren Browsereinstellungen löschen.
      </p>

      <h2>5. Zwischenablage</h2>
      <p>Die Schaltfläche „Kopieren“ legt die Ergebnisse nur auf Ihren Klick in die Zwischenablage Ihres Geräts. Es findet keine Übertragung statt.</p>

      <h2>6. Kein Tracking, keine Einbindung Dritter</h2>
      <p>Es werden keine Analyse- oder Werbedienste, keine Social-Media-Plugins, keine externen Schriftarten und keine externen Skripte eingebunden.</p>

      <h2>7. Kontaktaufnahme</h2>
      <p>
        Wenn Sie uns per E-Mail schreiben, verarbeiten wir Ihre Angaben (E-Mail-Adresse, Inhalt der Nachricht) zur Bearbeitung Ihrer Anfrage. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b oder lit. f DSGVO.
        Wir löschen die Daten, sobald die Anfrage erledigt ist und keine gesetzlichen Aufbewahrungspflichten entgegenstehen.
      </p>

      <h2>8. Ihre Rechte</h2>
      <p>
        Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen (Art. 21).
        Bitte wenden Sie sich dazu an die oben genannte E-Mail-Adresse.
      </p>
      <p>
        Außerdem haben Sie das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO). Zuständig ist unter anderem: {L.aufsicht}.
      </p>

      <h2>9. Stand</h2>
      <p>{L.stand}. Wir passen diese Erklärung an, wenn sich die Website oder die Rechtslage ändert.</p>
    </>
  );
}

export default function Legal({ page }) {
  return (
    <div className="card legal">
      <a className="btn ghost" href="#/" style={{ display: "inline-block", textDecoration: "none", marginBottom: 12 }}>← Steuerkompass</a>
      {isDraft && <div className="warn alert">ENTWURF: Die Angaben in src/legal.js sind noch Platzhalter. Vor der Veröffentlichung ausfüllen.</div>}
      {page === "impressum" ? <Impressum /> : <Datenschutz />}
    </div>
  );
}
