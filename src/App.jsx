import { useEffect, useMemo, useRef, useState } from "react";
import Tesseract from "tesseract.js";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;

const STORAGE_KEY = "vergi_app_draft_v1";

const DEFAULT_VALUES = {
  brutto: "55000",
  lohnsteuer: "8200",
  homeofficeDays: "60",
  commuteKm: "15",
  commuteDays: "140",
  workEquipment: "400",
  sonderausgaben: "150",
  vorsorgeaufwand: "200",
  childCount: "1",
  childcareCost: "1800",
};

const DEFAULT_OPTIONAL = {
  extraEmployerIncome: "0",
  lohnersatz: "0",
  movingCost: "0",
  householdHandwerker: "0",
};

const TRANSLATIONS = {
  tr: {
    title: "Almanya Vergi İadesi Asistanı",
    subtitle: "Adım adım yanıtla, canlı iade tahminini ve ELSTER doldurma listesini gör.",
    draftSaved: "Taslak otomatik kaydedildi",
    resetDraft: "Taslağı Sıfırla",
    refundLabel: "Tahmini Vergi İadesi",
    deductionShort: "Kesinti",
    paidTaxShort: "Ödenen Lohnsteuer",
    docTitle: "Lohnsteuerbescheinigung (Yıllık Maaş & Vergi Belgesi)",
    docDesc: "PDF veya görsel (JPG/PNG) seç; Gemini Vision (veya yedek OCR) ile 3. ve 4. satır tutarları okunup onayına sunulur.",
    selectFile: "Belge Seç (PDF / Görsel)",
    fillSample: "Örnek Belgeyi Doldur",
    pdfRendering: "PDF sayfası görsele dönüştürülüyor...",
    aiScanning: "Gemini Vision belgedeki satırları okuyor...",
    ocrRunning: (pct) => `Yerel OCR taranıyor... %${pct}`,
    ocrDoneAi: "Gemini Vision ile tarama tamamlandı. Bulunan tutarları onaylayıp formlara aktarabilirsin.",
    ocrDoneLocal: "Yerel OCR taraması tamamlandı. Bulunan tutarları onaylayıp formlara aktarabilirsin.",
    ocrError: "Belgeden tutar otomatik okunamadı; tutarları aşağıdan manuel girebilirsin.",
    ocrConfirmPrompt: (brutto, tax) =>
      `Belgeden Brüt Maaş (3. satır): ${brutto} ve Kesilen Lohnsteuer (4. satır): ${tax} bulundu. Formlara aktarayım mı?`,
    ocrApplyBtn: "Evet, Formlara Aktar",
    ocrDismissBtn: "Hayır, Kapat",
    sampleFileName: "Ornek_Lohnsteuerbescheinigung_2025.pdf",
    sampleStatus: "Örnek belge verileri Brüt 58.400 € ve Lohnsteuer 9.450 € olarak aktarıldı.",
    stepCounter: (cur, total) => `Adım ${cur} / ${total}`,
    progressLabel: (pct) => `%${pct} Tamamlandı`,
    showAll: "Tüm Soruları Tek Ekranda Göster",
    singleStep: "Tek Soru Moduna Dön",
    elsterMatch: "ELSTER Karşılığı",
    back: "← Geri",
    next: "İleri →",
    optTitle: "Opsiyonel / Nadir Durumlar (İsteğe Bağlı)",
    optDesc: "İş değişikliği/ek işveren, Kurzarbeit/Elterngeld, taşınma gideri veya usta/ev hizmetleri varsa açabilirsin.",
    openOpt: "Opsiyonel Alanları Aç",
    closeOpt: "Opsiyonel Alanları Gizle",
    optExtraEmployer: "Ek İşveren / İş Değişikliği Brüt Maaşı (€)",
    optExtraEmployerHint: "Yıl içinde ikinci bir işverenden veya farklı Lohnsteuerbescheinigung ile gelir varsa",
    optLohnersatz: "Kurzarbeitergeld / Elterngeld / Krankengeld (€)",
    optLohnersatzHint: "Vergisiz ödenek varsa (Progressionsvorbehalt)",
    optMoving: "İş Amaçlı Taşınma Giderleri / Umzugskosten (€)",
    optHandwerker: "Ev Hizmetleri & Usta İşçiliği / § 35a EStG (€)",
    optHandwerkerHint: "Faturalı ve banka ödemeli işçilik tutarı",
    aiTitle: "AI Vergi Asistanı",
    aiWelcome: "Merhaba! Ana adımları, opsiyonel nadir durumları (taşınma, usta/ev hizmetleri, Kurzarbeit/Elterngeld, ek işveren) sorabilir veya tutar söyleyerek alanları güncelleyebilirsin.",
    aiPlaceholder: "Örn: Taşınma gideri 1200 euro veya Kreş gideri 2400 euro",
    askBtn: "Sor",
    elsterSummaryTitle: "ELSTER Kopya Kağıdı (Satır Satır Doldurma Özeti)",
    copyBtn: "Listeyi Kopyala",
    copiedBtn: "Kopyalandı ✓",
    colArea: "ELSTER Alanı",
    colDesc: "Açıklama",
    colVal: "Yazılacak Değer",
    disclaimerTitle: "Yasal Bilgilendirme (Rehberlik Amacıyladır)",
    disclaimerText: "Bu uygulama yalnızca bilgilendirme, tahmini hesaplama ve ELSTER form satır eşleştirmesi amacıyla hazırlanmıştır; resmi mali müşavirlik (Steuerberatung) veya hukuki/vergi danışmanlığı yerine geçmez. Resmi beyan öncesinde güncel vergi kurallarını ve belgelerini kontrol et.",
    steps: [
      {
        key: "brutto",
        title: "1. Yıllık Brüt Maaşın",
        question: "Lohnsteuerbescheinigung belgendeki yıllık brüt maaşın (Bruttoarbeitslohn, genelde 3. satır) kaç €?",
        hint: "Vergi matrahı ve iade hesabının temelini oluşturur.",
        elsterRef: "Anlage N — Sayfa 1, Satır 6 (Bruttoarbeitslohn)",
      },
      {
        key: "lohnsteuer",
        title: "2. Yıl İçinde Kesilen Gelir Vergisi (Lohnsteuer)",
        question: "Lohnsteuerbescheinigung belgendeki kesilen Lohnsteuer (genelde 4. satır) toplamı kaç €?",
        hint: "İade alabilmenin temel şartı yıl içinde peşin vergi ödenmiş olmasıdır; tahmini iade bu tutarı aşamaz.",
        elsterRef: "Anlage N — Sayfa 1, Satır 7 (Einbehaltene Lohnsteuer)",
      },
      {
        key: "homeofficeDays",
        title: "3. Homeoffice Gün Sayısı",
        question: "Geçen yıl evden kaç gün çalıştın?",
        hint: "Günlük 6 € sabit gider kesintisi hesaplanır (yıllık 1.260 € üst sınır).",
        elsterRef: "Anlage N — Sayfa 2, Satır 45 (Tagespauschale / Homeoffice)",
      },
      {
        key: "commuteKm",
        title: "4. İşe Tek Yön Mesafe",
        question: "Evin ile iş yerin arasındaki tek yön mesafe kaç km?",
        hint: "En kısa veya uygun tek yön güzergah üzerinden hesaplanır.",
        elsterRef: "Anlage N — Sayfa 2, Satır 35 (Entfernungspauschale - km)",
      },
      {
        key: "commuteDays",
        title: "5. İşe Gittiğin Gün Sayısı",
        question: "Geçen yıl fiilen işe kaç gün gittin?",
        hint: "Mesafe × gün sayısı × 0,30 € (veya ilgili km kademesi) olarak gider yazılır.",
        elsterRef: "Anlage N — Sayfa 2, Satır 35 (Entfernungspauschale - gün)",
      },
      {
        key: "workEquipment",
        title: "6. Mesleki Giderler / Ekipman",
        question: "İşin için bilgisayar, monitör, masa veya mesleki ekipman/kurs harcaması yaptın mı? Toplam kaç €?",
        hint: "Werbungskosten kapsamında giderlere eklenir.",
        elsterRef: "Anlage N — Sayfa 2, Satır 47-52 (Arbeitsmittel / Fortbildung)",
      },
      {
        key: "sonderausgaben",
        title: "7. Özel Giderler (Sonderausgaben)",
        question: "Yıl içinde bağış veya özel gider kapsamında düşülebilecek (örneğin Spenden / özel gider) tutar kaç €?",
        hint: "Sonderausgaben kapsamında vergi matrahını azaltmaya yardımcı olur.",
        elsterRef: "Mantelbogen / Sonderausgaben — Spenden & Sonstige",
      },
      {
        key: "vorsorgeaufwand",
        title: "8. Ek Sigorta / Vorsorgeaufwand",
        question: "Maaş bordrosu dışında ek sigorta veya emeklilik/sağlık katkısı (Vorsorgeaufwand) ödedin mi? Toplam kaç €?",
        hint: "Sigorta ve emeklilik/sağlık katkıları Vorsorgeaufwand bölümünde değerlendirilir.",
        elsterRef: "Anlage Vorsorgeaufwand — Ek Sigorta / Katkılar",
      },
      {
        key: "childCount",
        title: "9a. Çocuk Sayısı (Anlage Kind)",
        question: "Bakmakla yükümlü olduğun çocuk sayısı kaç?",
        hint: "Her çocuk için ayrı Anlage Kind formu açılır ve Kindergeld / Kinderfreibetrag kontrolü yapılır.",
        elsterRef: "Anlage Kind — Çocuk Bilgileri (Çocuk başına ayrı form)",
      },
      {
        key: "childcareCost",
        title: "9b. Çocuk Bakım / Kreş Giderleri",
        question: "Çocuk bakım / kreş (Kinderbetreuungskosten) için yıl içinde ödediğin toplam tutar kaç €?",
        hint: "Çocuk bakım giderlerinin belirli bir oranı (örneğin %80'i) gider olarak dikkate alınabilir.",
        elsterRef: "Anlage Kind — Kinderbetreuungskosten (Çocuk Bakım Giderleri)",
      },
    ],
  },
  en: {
    title: "Germany Tax Refund Assistant",
    subtitle: "Answer step by step, see your live refund estimate and ELSTER cheat sheet.",
    draftSaved: "Draft auto-saved",
    resetDraft: "Reset Draft",
    refundLabel: "Estimated Tax Refund",
    deductionShort: "Deductions",
    paidTaxShort: "Paid Lohnsteuer",
    docTitle: "Lohnsteuerbescheinigung (Annual Wage & Tax Statement)",
    docDesc: "Select a PDF or image (JPG/PNG); Gemini Vision (or fallback OCR) extracts lines 3 and 4 for confirmation.",
    selectFile: "Select File (PDF / Image)",
    fillSample: "Load Sample Slip",
    pdfRendering: "Rendering PDF page to image...",
    aiScanning: "Gemini Vision is reading document lines...",
    ocrRunning: (pct) => `Running local OCR... ${pct}%`,
    ocrDoneAi: "Gemini Vision scan complete. Confirm detected amounts to fill the form.",
    ocrDoneLocal: "Local OCR scan complete. Confirm detected amounts to fill the form.",
    ocrError: "Could not reliably extract figures; enter values manually below.",
    ocrConfirmPrompt: (brutto, tax) =>
      `Found Gross Salary (Line 3): ${brutto} and Withheld Lohnsteuer (Line 4): ${tax}. Apply them to the form?`,
    ocrApplyBtn: "Yes, Apply to Form",
    ocrDismissBtn: "No, Dismiss",
    sampleFileName: "Sample_Lohnsteuerbescheinigung_2025.pdf",
    sampleStatus: "Sample slip values loaded: Gross 58,400 € and Lohnsteuer 9,450 €.",
    stepCounter: (cur, total) => `Step ${cur} / ${total}`,
    progressLabel: (pct) => `${pct}% Completed`,
    showAll: "Show All Questions on One Screen",
    singleStep: "Back to Step-by-Step Mode",
    elsterMatch: "ELSTER Mapping",
    back: "← Back",
    next: "Next →",
    optTitle: "Optional / Special Cases",
    optDesc: "Open if you had a job change/extra employer, Kurzarbeit/Elterngeld, moving costs, or household/craft services.",
    openOpt: "Show Optional Fields",
    closeOpt: "Hide Optional Fields",
    optExtraEmployer: "Extra Employer / Job Change Gross Salary (€)",
    optExtraEmployerHint: "If you had income from a second employer or separate Lohnsteuerbescheinigung",
    optLohnersatz: "Kurzarbeitergeld / Elterngeld / Krankengeld (€)",
    optLohnersatzHint: "Tax-exempt benefits subject to Progressionsvorbehalt",
    optMoving: "Work-Related Moving Costs / Umzugskosten (€)",
    optHandwerker: "Household & Craft Services / § 35a EStG (€)",
    optHandwerkerHint: "Invoiced labor paid via bank transfer",
    aiTitle: "AI Tax Assistant",
    aiWelcome: "Hi! Ask about main steps or special cases (moving, household/crafts, Kurzarbeit/Elterngeld, extra employer) or enter an amount to update fields.",
    aiPlaceholder: "e.g., Moving cost 1200 euro or Childcare 2400 euro",
    askBtn: "Ask",
    elsterSummaryTitle: "ELSTER Cheat Sheet (Line-by-Line Summary)",
    copyBtn: "Copy List",
    copiedBtn: "Copied ✓",
    colArea: "ELSTER Field",
    colDesc: "Description",
    colVal: "Value to Enter",
    disclaimerTitle: "Legal Notice (Guidance Only)",
    disclaimerText: "This tool is provided for informational guidance, refund estimation, and ELSTER line mapping only; it does not constitute formal tax advice (Steuerberatung) or legal representation.",
    steps: [
      {
        key: "brutto",
        title: "1. Annual Gross Salary",
        question: "What is your annual gross salary (Bruttoarbeitslohn, usually line 3) on your Lohnsteuerbescheinigung in €?",
        hint: "Forms the basis for taxable income and refund estimation.",
        elsterRef: "Anlage N — Page 1, Line 6 (Bruttoarbeitslohn)",
      },
      {
        key: "lohnsteuer",
        title: "2. Withheld Income Tax (Lohnsteuer)",
        question: "What is your withheld Lohnsteuer (usually line 4) on your Lohnsteuerbescheinigung in €?",
        hint: "A refund requires tax paid during the year; estimated refund cannot exceed this amount.",
        elsterRef: "Anlage N — Page 1, Line 7 (Einbehaltene Lohnsteuer)",
      },
      {
        key: "homeofficeDays",
        title: "3. Homeoffice Days",
        question: "How many days did you work from home last year?",
        hint: "Calculated at 6 € per day (up to 1,260 € annual cap).",
        elsterRef: "Anlage N — Page 2, Line 45 (Tagespauschale / Homeoffice)",
      },
      {
        key: "commuteKm",
        title: "4. One-Way Commute Distance",
        question: "How many kilometers is your one-way commute between home and work?",
        hint: "Calculated based on the shortest or appropriate one-way route.",
        elsterRef: "Anlage N — Page 2, Line 35 (Entfernungspauschale - km)",
      },
      {
        key: "commuteDays",
        title: "5. Commute Days",
        question: "How many days did you physically commute to work last year?",
        hint: "Calculated as distance × days × 0.30 € (or applicable distance rate).",
        elsterRef: "Anlage N — Page 2, Line 35 (Entfernungspauschale - days)",
      },
      {
        key: "workEquipment",
        title: "6. Work Equipment / Expenses",
        question: "Did you buy work equipment, laptop, monitor, desk, or pay for work courses/books? Total in €?",
        hint: "Included under Werbungskosten (employee expenses).",
        elsterRef: "Anlage N — Page 2, Lines 47-52 (Arbeitsmittel / Fortbildung)",
      },
      {
        key: "sonderausgaben",
        title: "7. Special Expenses (Sonderausgaben)",
        question: "How much did you pay in donations or eligible special expenses (Sonderausgaben) in €?",
        hint: "Helps reduce taxable income under Sonderausgaben.",
        elsterRef: "Mantelbogen / Sonderausgaben — Spenden & Sonstige",
      },
      {
        key: "vorsorgeaufwand",
        title: "8. Additional Insurance / Vorsorgeaufwand",
        question: "Did you pay additional insurance or pension/health contributions outside payroll in €?",
        hint: "Evaluated under Anlage Vorsorgeaufwand.",
        elsterRef: "Anlage Vorsorgeaufwand — Additional Insurance / Contributions",
      },
      {
        key: "childCount",
        title: "9a. Number of Children (Anlage Kind)",
        question: "How many children do you have eligible for child tax consideration?",
        hint: "A separate Anlage Kind is used per child for Kindergeld / Kinderfreibetrag checks.",
        elsterRef: "Anlage Kind — Child Details (Separate form per child)",
      },
      {
        key: "childcareCost",
        title: "9b. Childcare / Kita Costs",
        question: "How much did you spend on childcare / Kita (Kinderbetreuungskosten) last year in €?",
        hint: "An eligible share (e.g., 80%) of childcare costs can be considered.",
        elsterRef: "Anlage Kind — Kinderbetreuungskosten (Childcare Expenses)",
      },
    ],
  },
  de: {
    title: "Steuererstattungs-Assistent Deutschland",
    subtitle: "Schritt für Schritt ausfüllen, voraussichtliche Erstattung und ELSTER-Spickzettel sehen.",
    draftSaved: "Entwurf automatisch gespeichert",
    resetDraft: "Entwurf zurücksetzen",
    refundLabel: "Geschätzte Steuererstattung",
    deductionShort: "Abzüge",
    paidTaxShort: "Gezahlte Lohnsteuer",
    docTitle: "Lohnsteuerbescheinigung (Elektronische Lohnsteuerbescheinigung)",
    docDesc: "PDF oder Bild (JPG/PNG) wählen; Gemini Vision (oder Fallback-OCR) erkennt Zeile 3 und 4 zur Bestätigung.",
    selectFile: "Beleg wählen (PDF / Bild)",
    fillSample: "Beispielbeleg laden",
    pdfRendering: "PDF-Seite wird in ein Bild gerendert...",
    aiScanning: "Gemini Vision liest die Belegzeilen...",
    ocrRunning: (pct) => `Lokale OCR läuft... ${pct}%`,
    ocrDoneAi: "Gemini-Vision-Scan abgeschlossen. Erkannte Beträge bestätigen und übernehmen.",
    ocrDoneLocal: "Lokaler OCR-Scan abgeschlossen. Erkannte Beträge bestätigen und übernehmen.",
    ocrError: "Keine klaren Beträge erkannt; Werte unten manuell eintragen.",
    ocrConfirmPrompt: (brutto, tax) =>
      `Bruttoarbeitslohn (Zeile 3): ${brutto} und Einbehaltene Lohnsteuer (Zeile 4): ${tax} gefunden. Soll ich diese übernehmen?`,
    ocrApplyBtn: "Ja, übernehmen",
    ocrDismissBtn: "Nein, schließen",
    sampleFileName: "Beispiel_Lohnsteuerbescheinigung_2025.pdf",
    sampleStatus: "Beispieldaten geladen: Brutto 58.400 € und Lohnsteuer 9.450 €.",
    stepCounter: (cur, total) => `Schritt ${cur} / ${total}`,
    progressLabel: (pct) => `${pct}% Abgeschlossen`,
    showAll: "Alle Fragen auf einer Seite anzeigen",
    singleStep: "Zur Schritt-für-Schritt-Ansicht",
    elsterMatch: "ELSTER-Zuordnung",
    back: "← Zurück",
    next: "Weiter →",
    optTitle: "Optional / Besondere Fälle",
    optDesc: "Öffnen bei Arbeitgeberwechsel/Zweitjob, Kurzarbeit/Elterngeld, Umzugskosten oder Haushalts-/Handwerkerleistungen.",
    openOpt: "Optionale Felder öffnen",
    closeOpt: "Optionale Felder ausblenden",
    optExtraEmployer: "Zusätzlicher Arbeitgeber / Wechsel Bruttolohn (€)",
    optExtraEmployerHint: "Bei Einkommen aus einem weiteren Arbeitsverhältnis oder weiterer Lohnsteuerbescheinigung",
    optLohnersatz: "Kurzarbeitergeld / Elterngeld / Krankengeld (€)",
    optLohnersatzHint: "Steuerfreie Lohnersatzleistungen (Progressionsvorbehalt)",
    optMoving: "Beruflich veranlasste Umzugskosten (€)",
    optHandwerker: "Haushaltsnahe Dienstleistungen & Handwerker / § 35a EStG (€)",
    optHandwerkerHint: "Rechnung und unbare Zahlung für Arbeitskosten",
    aiTitle: "KI-Steuerassistent",
    aiWelcome: "Hallo! Stelle Fragen zu Hauptschritten oder Sonderfällen (Umzug, Handwerker/Haushalt, Kurzarbeit/Elterngeld, Zweitjob) oder nenne Beträge zum Aktualisieren.",
    aiPlaceholder: "z. B. Umzugskosten 1200 Euro oder Kita 2400 Euro",
    askBtn: "Fragen",
    elsterSummaryTitle: "ELSTER-Spickzettel (Zeilenübersicht)",
    copyBtn: "Liste kopieren",
    copiedBtn: "Kopiert ✓",
    colArea: "ELSTER-Bereich",
    colDesc: "Beschreibung",
    colVal: "Einzutragender Wert",
    disclaimerTitle: "Rechtlicher Hinweis (Nur Orientierungshilfe)",
    disclaimerText: "Diese Anwendung dient ausschließlich zur Orientierung, Schätzung und ELSTER-Zeilenzuordnung und ersetzt keine Steuerberatung (§ 2 StBerG) oder Rechtsberatung.",
    steps: [
      {
        key: "brutto",
        title: "1. Jährlicher Bruttoarbeitslohn",
        question: "Wie hoch ist dein Bruttoarbeitslohn (meist Zeile 3) auf der Lohnsteuerbescheinigung in €?",
        hint: "Grundlage für Einkommensteuerberechnung und Erstattungsschätzung.",
        elsterRef: "Anlage N — Seite 1, Zeile 6 (Bruttoarbeitslohn)",
      },
      {
        key: "lohnsteuer",
        title: "2. Einbehaltene Lohnsteuer",
        question: "Wie hoch ist die einbehaltene Lohnsteuer (meist Zeile 4) auf der Lohnsteuerbescheinigung in €?",
        hint: "Eine Erstattung setzt gezahlte Steuer voraus und ist durch diesen Betrag begrenzt.",
        elsterRef: "Anlage N — Seite 1, Zeile 7 (Einbehaltene Lohnsteuer)",
      },
      {
        key: "homeofficeDays",
        title: "3. Homeoffice-Tage",
        question: "An wie vielen Tagen hast du im letzten Jahr im Homeoffice gearbeitet?",
        hint: "6 € Tagespauschale pro Tag (bis maximal 1.260 € pro Jahr).",
        elsterRef: "Anlage N — Seite 2, Zeile 45 (Tagespauschale / Homeoffice)",
      },
      {
        key: "commuteKm",
        title: "4. Einfache Entfernung (km)",
        question: "Wie viele Kilometer beträgt die einfache Strecke zwischen Wohnung und Arbeitsstätte?",
        hint: "Maßgeblich ist die kürzeste oder verkehrsgünstigste Straßenverbindung.",
        elsterRef: "Anlage N — Seite 2, Zeile 35 (Entfernungspauschale - km)",
      },
      {
        key: "commuteDays",
        title: "5. Arbeitstage (Fahrten zur Arbeit)",
        question: "An wie vielen Tagen bist du im letzten Jahr tatsächlich zur Arbeitsstätte gefahren?",
        hint: "Berechnet aus Entfernung × Tagen × 0,30 € (bzw. entsprechender Pauschale).",
        elsterRef: "Anlage N — Seite 2, Zeile 35 (Entfernungspauschale - Tage)",
      },
      {
        key: "workEquipment",
        title: "6. Arbeitsmittel / Werbungskosten",
        question: "Hast du Arbeitsmittel (Laptop, Monitor, Schreibtisch) oder Fortbildungen bezahlt? Gesamtbetrag in €?",
        hint: "Wird als Werbungskosten berücksichtigt.",
        elsterRef: "Anlage N — Seite 2, Zeilen 47-52 (Arbeitsmittel / Fortbildung)",
      },
      {
        key: "sonderausgaben",
        title: "7. Sonderausgaben",
        question: "Wie hoch sind Spenden oder sonstige Sonderausgaben im Jahr in €?",
        hint: "Kann das zu versteuernde Einkommen mindern.",
        elsterRef: "Mantelbogen / Sonderausgaben — Spenden & Sonstige",
      },
      {
        key: "vorsorgeaufwand",
        title: "8. Vorsorgeaufwand / Zusatzversicherungen",
        question: "Welche zusätzlichen Versicherungs- oder Vorsorgeaufwendungen außerhalb des Lohns sind in € angefallen?",
        hint: "Wird in der Anlage Vorsorgeaufwand erfasst.",
        elsterRef: "Anlage Vorsorgeaufwand — Versicherungen / Vorsorge",
      },
      {
        key: "childCount",
        title: "9a. Anzahl Kinder (Anlage Kind)",
        question: "Für wie viele Kinder besteht Anspruch auf steuerliche Berücksichtigung?",
        hint: "Für jedes Kind wird eine eigene Anlage Kind ausgefüllt (Kindergeld / Kinderfreibetrag).",
        elsterRef: "Anlage Kind — Kinderangaben (Je Kind eine Anlage)",
      },
      {
        key: "childcareCost",
        title: "9b. Kinderbetreuungskosten / Kita",
        question: "Wie hoch waren deine Kinderbetreuungskosten (z. B. Kita/Betreuung) im Jahr in €?",
        hint: "Ein anrechenbarer Anteil (z. B. 80 %) kann als Sonderausgabe berücksichtigt werden.",
        elsterRef: "Anlage Kind — Kinderbetreuungskosten",
      },
    ],
  },
};

const headingStyle = {
  color: "#0f172a",
};

const cardStyle = {
  border: "1px solid #e5e7eb",
  borderRadius: 16,
  padding: 20,
  backgroundColor: "#ffffff",
  color: "#111827",
  boxShadow: "0 4px 16px rgba(15, 23, 42, 0.05)",
};

const lightInputStyle = {
  padding: 10,
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  backgroundColor: "#ffffff",
  color: "#111827",
  colorScheme: "light",
};

function loadInitialDraft() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function toNum(val) {
  const n = Number(String(val ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function sanitizeDigitsInput(raw) {
  return String(raw ?? "").replace(/[^\d]/g, "");
}

function parseGermanDecimalAmount(raw) {
  if (!raw) return null;
  const cleaned = raw
    .replace(/€/g, "")
    .replace(/\s+/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

async function renderPdfFirstPageToBlob(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2.0 });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);

  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Canvas toBlob failed"));
    }, "image/png");
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function extractWithGeminiVision(imageBlob) {
  const base64Data = await blobToBase64(imageBlob);
  const mimeType = imageBlob.type || "image/png";

  const response = await fetch("/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mimeType,
      base64Data,
    }),
  });

  if (!response.ok) {
    throw new Error(`Proxy HTTP ${response.status}`);
  }

  const parsed = await response.json();

  const brutto =
    typeof parsed?.brutto === "number" && Number.isFinite(parsed.brutto) && parsed.brutto >= 500
      ? Math.round(parsed.brutto)
      : null;
  const lohnsteuer =
    typeof parsed?.lohnsteuer === "number" && Number.isFinite(parsed.lohnsteuer) && parsed.lohnsteuer >= 0
      ? Math.round(parsed.lohnsteuer)
      : null;

  return { brutto, lohnsteuer };
}

function extractSlipFiguresFromText(ocrText) {
  const lines = ocrText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let brutto = null;
  let lohnsteuer = null;
  const allCurrencyAmounts = [];

  for (const line of lines) {
    const decimalMatches = line.match(/\d{1,3}(?:[.\s]\d{3})*,\d{2}\b/g) || [];
    const amounts = decimalMatches
      .map(parseGermanDecimalAmount)
      .filter((n) => n !== null && n >= 100);

    for (const amt of amounts) {
      allCurrencyAmounts.push(amt);
    }

    const lower = line.toLowerCase();

    if (
      brutto === null &&
      (lower.includes("bruttoarbeitslohn") || lower.includes("brutto")) &&
      amounts.length > 0
    ) {
      brutto = Math.max(...amounts);
    }

    if (
      lohnsteuer === null &&
      (lower.includes("einbehaltene lohnsteuer") || lower.includes("lohnsteuer")) &&
      !lower.includes("bescheinigung") &&
      amounts.length > 0
    ) {
      lohnsteuer = amounts[amounts.length - 1];
    }
  }

  if (brutto === null && allCurrencyAmounts.length > 0) {
    brutto = Math.max(...allCurrencyAmounts);
  }

  if (lohnsteuer === null && brutto !== null) {
    const smaller = allCurrencyAmounts.filter((a) => a < brutto && a >= 500);
    if (smaller.length > 0) {
      lohnsteuer = Math.max(...smaller);
    }
  }

  return { brutto, lohnsteuer };
}

function extractNumber(text) {
  const match = text.replace(/\./g, "").match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  return Number(match[1].replace(",", "."));
}

function buildAssistantReply(promptText, currentStep, numValues, numOptional, estimatedRefund, lang, employmentProfile, onApplyValue, onApplyOptional) {
  const q = promptText.toLowerCase();
  const num = extractNumber(promptText);

  if (lang === "en") {
    if (q.includes("elterngeld") || q.includes("kurzarbeit") || q.includes("benefit")) {
      if (num !== null && num >= 0) {
        onApplyOptional("lohnersatz", String(Math.round(num)));
        return `Updated tax-exempt benefit amount to ${num.toLocaleString("en-US")} € (subject to Progressionsvorbehalt).`;
      }
      return "Benefits like Elterngeld or Kurzarbeitergeld are tax-exempt themselves, but can affect your tax rate on remaining income (Progressionsvorbehalt) and may trigger filing obligations.";
    }
    if (q.includes("moving") || q.includes("umzug")) {
      if (num !== null && num >= 0) {
        onApplyOptional("movingCost", String(Math.round(num)));
        return `Updated moving costs (Umzugskosten) to ${num.toLocaleString("en-US")} €.`;
      }
      return "Work-related moving costs or moves shortening commute times significantly can often be claimed under Werbungskosten.";
    }
    return `You are currently on "${currentStep.title}". ${currentStep.hint} ELSTER mapping: ${currentStep.elsterRef}. Current estimated refund: +${estimatedRefund.toLocaleString("en-US")} €.`;
  }

  if (lang === "de") {
    if (q.includes("elterngeld") || q.includes("kurzarbeit") || q.includes("leistung")) {
      if (num !== null && num >= 0) {
        onApplyOptional("lohnersatz", String(Math.round(num)));
        return `Lohnersatzleistungen auf ${num.toLocaleString("de-DE")} € aktualisiert (Progressionsvorbehalt).`;
      }
      return "Elterngeld, Kurzarbeitergeld oder Krankengeld sind zwar steuerfrei, unterliegen aber dem Progressionsvorbehalt und können eine Abgabepflicht auslösen.";
    }
    if (q.includes("umzug")) {
      if (num !== null && num >= 0) {
        onApplyOptional("movingCost", String(Math.round(num)));
        return `Umzugskosten auf ${num.toLocaleString("de-DE")} € aktualisiert.`;
      }
      return "Beruflich veranlasste Umzüge oder deutliche Verkürzungen des Arbeitswegs können als Werbungskosten berücksichtigt werden.";
    }
    return `Du befindest dich bei "${currentStep.title}". ${currentStep.hint} ELSTER-Zuordnung: ${currentStep.elsterRef}. Geschätzte Erstattung: +${estimatedRefund.toLocaleString("de-DE")} €.`;
  }

  if (q.includes("kurzarbeit") || q.includes("elterngeld") || q.includes("progressionsvorbehalt") || q.includes("ödenek")) {
    if (num !== null && num >= 0) {
      onApplyOptional("lohnersatz", String(Math.round(num)));
      return `Vergisiz ödenek / Lohnersatz tutarını ${num.toLocaleString("de-DE")} € olarak güncelledim. Bu tutar doğrudan vergi kesmez ama artan oranlı dilim etkisinde (Progressionsvorbehalt) dikkate alınır.`;
    }
    return "Kurzarbeitergeld, Elterngeld veya Krankengeld gibi ödemeler vergiden muaf olsa da kalan gelirin vergi dilimini etkileyebilir (Progressionsvorbehalt) ve bazı durumlarda beyanname verme zorunluluğu doğurabilir.";
  }

  if (
    q.includes("eür") ||
    q.includes("serbest") ||
    q.includes("freelance") ||
    q.includes("gewerbe") ||
    q.includes("ek gelir") ||
    q.includes("yan gelir") ||
    q.includes("neben") ||
    q.includes("beyan")
  ) {
    if (employmentProfile === "selfEmployed") {
      return "Serbest çalışan / ek gelir profilinde (ELSTER: EÜR + Anlage S serbest meslek veya Anlage G ticari kazanç) gelir-gider farkı üzerinden net kazanç (Gewinn) hesaplanır. İşle ilgili faturalı giderler (ekipman, yazılım, ulaşım, ofis/çalışma alanı) kazancı düşürür; ayrıca ek gelir tutarını 'Ek İşveren / İş Değişikliği' veya AI'a 'Ek gelir 3000 euro' yazarak notlandırabilirsin.";
    }
    if (employmentProfile === "both") {
      return "Hibrit profilde (Maaşlı + Ek gelir) hem Lohnsteuerbescheinigung (Anlage N) hem de serbest/ek kazançların (EÜR + Anlage S / Anlage G) birlikte değerlendirilir. Yan gelirin belirli sınırları aşması veya ek gelir/ödenek durumları vergi beyannamesi verme zorunluluğu (Pflichtveranlagung) doğurabilir.";
    }
  }
  if (q.includes("taşınma") || q.includes("umzug")) {
    if (num !== null && num >= 0) {
      onApplyOptional("movingCost", String(Math.round(num)));
      return `Taşınma giderini (Umzugskosten) ${num.toLocaleString("de-DE")} € olarak güncelledim (ELSTER: Anlage N — Werbungskosten).`;
    }
    return "İş nedeniyle veya işe gidiş süresini ciddi ölçüde kısaltmak için yapılan taşınmalarda nakliye ve taşınma masrafları (Umzugskosten) çalışan gideri olarak dikkate alınabilir.";
  }

  if (q.includes("usta") || q.includes("handwerker") || q.includes("ev hizmet") || q.includes("temizlik")) {
    if (num !== null && num >= 0) {
      onApplyOptional("householdHandwerker", String(Math.round(num)));
      return `Ev hizmetleri / usta işçiliği tutarını ${num.toLocaleString("de-DE")} € olarak güncelledim (ELSTER: § 35a EStG).`;
    }
    return "Evde yapılan temizlik/bakım veya usta/tadilat işlerinde faturalı ve banka ödemeli işçilik tutarlarının belirli bir kısmı (§ 35a EStG) doğrudan vergiden düşülebilir.";
  }

  if (q.includes("iş değişik") || q.includes("ikinci iş") || q.includes("ek işveren")) {
    if (num !== null && num >= 0) {
      onApplyOptional("extraEmployerIncome", String(Math.round(num)));
      return `Ek işveren / ikinci maaş brüt tutarını ${num.toLocaleString("de-DE")} € olarak güncelledim (ELSTER: ek Anlage N).`;
    }
    return "Aynı yıl içinde birden fazla işverenden maaş aldıysan veya Steuerklasse 6 uygulandıysa her Lohnsteuerbescheinigung için ayrı Anlage N kaydı girilmesi gerekir.";
  }

  if (q.includes("çocuk") || q.includes("kreş") || q.includes("kind") || q.includes("bakım")) {
    if (num !== null && (q.includes("kreş") || q.includes("bakım") || q.includes("euro") || q.includes("€"))) {
      onApplyValue("childcareCost", String(Math.round(num)));
      return `Çocuk bakım / kreş giderini ${num.toLocaleString("de-DE")} € olarak güncelledim (ELSTER: Anlage Kind — Kinderbetreuungskosten).`;
    }
    if (num !== null && num >= 0 && num <= 15 && q.includes("çocuk")) {
      onApplyValue("childCount", String(Math.round(num)));
      return `Çocuk sayısını ${num} olarak güncelledim (ELSTER: her çocuk için ayrı Anlage Kind).`;
    }
    return "Çocuk bilgileri ve kreş/bakım giderleri ELSTER'de Anlage Kind üzerinden girilir. Çocuk bakım giderlerinde (Kinderbetreuungskosten) uygun koşullarda harcamanın %80'i gider olarak dikkate alınabilir.";
  }

  if (q.includes("sonderausgaben") || q.includes("bağış") || q.includes("özel gider")) {
    if (num !== null && num >= 0) {
      onApplyValue("sonderausgaben", String(Math.round(num)));
      return `Özel gider (Sonderausgaben) tutarını ${num.toLocaleString("de-DE")} € olarak güncelledim.`;
    }
    return "Sonderausgaben (özel giderler), bağışlar (Spenden) ve belirli kişisel giderleri kapsar. Vergi matrahını düşürerek iadeye katkı sağlar.";
  }

  if (q.includes("vorsorge") || q.includes("sigorta")) {
    if (num !== null && num >= 0) {
      onApplyValue("vorsorgeaufwand", String(Math.round(num)));
      return `Ek sigorta / Vorsorgeaufwand tutarını ${num.toLocaleString("de-DE")} € olarak güncelledim (ELSTER: Anlage Vorsorgeaufwand).`;
    }
    return "Vorsorgeaufwand, yaşlılık, sağlık ve bakım sigortalarına ilişkin katkıların yer aldığı ELSTER bölümüdür.";
  }

  if (q.includes("eş") || q.includes("birlikte") || q.includes("ortak") || q.includes("zusammen")) {
    return "Evli çiftler Almanya'da beyannameyi ayrı ayrı (Einzelveranlagung) veya birlikte/ortak (Zusammenveranlagung) verebilir. Gelir farkı varsa çoğu zaman ortak beyanname (Ehegattensplitting) avantajlı olabilir. ELSTER'de ana formda (Mantelbogen) ortak değerlendirme seçeneği işaretlenir ve her iki eşin gelir/gider formları eklenir.";
  }

  if (q.includes("lohnsteuer") || q.includes("kesilen vergi") || q.includes("peşin vergi")) {
    if (num !== null && num >= 0) {
      onApplyValue("lohnsteuer", String(Math.round(num)));
      return `Kesilen Lohnsteuer tutarını ${num.toLocaleString("de-DE")} € olarak güncelledim (ELSTER: Anlage N Sayfa 1, Satır 7).`;
    }
    return `Lohnsteuerbescheinigung belgesinde genellikle 4. satırda yer alan Lohnsteuer, yıl içinde maaşından kesilen gelir vergisidir. Gider kesintileri üzerinden hesaplanan vergi avantajı en fazla ödediğin ${numValues.lohnsteuer.toLocaleString("de-DE")} € tutarında iade üretir; şu anki tahmini iade +${estimatedRefund.toLocaleString("de-DE")} € görünüyor.`;
  }

  if (q.includes("homeoffice") || q.includes("evden")) {
    if (num !== null && num >= 0 && num <= 366) {
      onApplyValue("homeofficeDays", String(Math.round(num)));
      const deduction = Math.min(num * 6, 1260);
      return `Evden çalışma gün sayını ${num} gün olarak güncelledim! Bu değerle ${deduction} € homeoffice gideri hesaplandı (ELSTER: Anlage N Sayfa 2, Satır 45).`;
    }
    const currentDeduction = Math.min(numValues.homeofficeDays * 6, 1260);
    return `Homeoffice (Tagespauschale) için evden çalıştığın her gün 6 € gider yazılır (yıllık üst sınır 1.260 €). Şu anki ${numValues.homeofficeDays} günün için ${currentDeduction} € kesinti hesaplandı. ELSTER'de Anlage N Sayfa 2, Satır 45 alanına girilir.`;
  }

  if (q.includes("yol") || q.includes("km") || q.includes("entfernung") || q.includes("işe gidiş")) {
    if (num !== null && num > 0 && num < 500 && q.includes("km")) {
      onApplyValue("commuteKm", String(Math.round(num)));
      return `İşe tek yön mesafeyi ${num} km olarak güncelledim (ELSTER: Anlage N Sayfa 2, Satır 35).`;
    }
    const currentCommute = Math.round(numValues.commuteKm * 0.3 * numValues.commuteDays);
    return `İşe gidiş geliş gideri (Entfernungspauschale) tek yön mesafe × işe gidiş günü × 0,30 € mantığıyla hesaplanır. Mevcut değerlerinle (${numValues.commuteKm} km × ${numValues.commuteDays} gün) yaklaşık ${currentCommute} € gider oluşuyor. ELSTER'de Anlage N Sayfa 2, Satır 35 alanında yer alır.`;
  }

  if (q.includes("bilgisayar") || q.includes("ekipman") || q.includes("monitör") || q.includes("werbungskosten")) {
    if (num !== null && num >= 0) {
      onApplyValue("workEquipment", String(Math.round(num)));
      return `Mesleki ekipman giderini ${num} € olarak güncelledim (ELSTER: Anlage N Sayfa 2, Satır 47-52).`;
    }
    return "İşin için aldığın bilgisayar, monitör, çalışma masası veya mesleki kurs/kitap harcamaları Werbungskosten (çalışan giderleri) kapsamında düşülebilir. ELSTER'de Anlage N Sayfa 2, Satır 47-52 (Arbeitsmittel) bölümüne yazılır.";
  }

  if (q.includes("lohnsteuerbescheinigung") || q.includes("brüt") || q.includes("maaş")) {
    if (num !== null && num >= 1000) {
      onApplyValue("brutto", String(Math.round(num)));
      return `Yıllık brüt maaşını ${num.toLocaleString("de-DE")} € olarak güncelledim (ELSTER: Anlage N Sayfa 1, Satır 6).`;
    }
    return "Yıl sonunda işvereninden aldığın Lohnsteuerbescheinigung belgesindeki Bruttoarbeitslohn (genellikle 3. satır) yıllık brüt maaşındır. ELSTER'de Anlage N Sayfa 1, Satır 6 ile eşleşir.";
  }

const profileLabel =
    employmentProfile === "selfEmployed"
      ? "Serbest / Ek gelir"
      : employmentProfile === "both"
        ? "Maaşlı + Ek gelir"
        : "Maaşlı çalışan";

  const profileNote =
    employmentProfile === "selfEmployed"
      ? 'Serbest/ek gelir için "EÜR", "Anlage S / G" veya "Ek gelir 2500 euro" diye sorabilirsin.'
      : employmentProfile === "both"
        ? 'Hibrit profil için maaş adımlarının yanı sıra "Ek gelir 2500 euro", "Taşınma gideri 1200 euro" veya "Kurzarbeit 1500 euro" yazabilirsin.'
        : 'Nadir durumlar için "Taşınma gideri 1200 euro", "Usta gideri 800 euro" veya "Kurzarbeit 1500 euro" da yazabilirsin.';

  return `Profilin: ${profileLabel}. Şu an "${currentStep.title}" adımındasın. ${currentStep.hint} ELSTER karşılığı: ${currentStep.elsterRef}. ${profileNote} (opsiyonel ek gelir: ${numOptional.extraEmployerIncome.toLocaleString("de-DE")} €).`;
}

export default function App() {
  const initialDraft = loadInitialDraft();

const [hasChosenLang, setHasChosenLang] = useState(
    Boolean(initialDraft?.hasChosenLang)
  );
  const [lang, setLang] = useState(initialDraft?.lang || "tr");
  const t = TRANSLATIONS[lang] || TRANSLATIONS.tr;

  const [employmentProfile, setEmploymentProfile] = useState(
    initialDraft?.employmentProfile || null
  );  

  const [stepIndex, setStepIndex] = useState(
    typeof initialDraft?.stepIndex === "number" ? initialDraft.stepIndex : 0
  );
  const [showAllQuestions, setShowAllQuestions] = useState(false);
  const [wizardStage, setWizardStage] = useState("questions"); // "questions" | "optional" | "summary"
  const [showOptionalSection, setShowOptionalSection] = useState(
    Boolean(initialDraft?.showOptionalSection)
  );
  const [aiQuestion, setAiQuestion] = useState("");
  const [copied, setCopied] = useState(false);

  const [ocrState, setOcrState] = useState({
    loading: false,
    stage: "",
    progress: 0,
    fileName: "",
    statusMsg: "",
    isError: false,
    detectedBrutto: null,
    detectedLohnsteuer: null,
  });

  const [aiMessages, setAiMessages] = useState([
    {
      role: "assistant",
      text: (TRANSLATIONS[initialDraft?.lang] || TRANSLATIONS.tr).aiWelcome,
    },
  ]);

const [values, setValues] = useState({
    ...DEFAULT_VALUES,
    ...(initialDraft?.values || {}),
  });

  const [optionalValues, setOptionalValues] = useState({
    ...DEFAULT_OPTIONAL,
    ...(initialDraft?.optionalValues || {}),
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          hasChosenLang,
          lang,
          employmentProfile,
          stepIndex,
          showOptionalSection,
          values,
          optionalValues,
        })
      );
    } catch {
      // Storage kotaları veya özel modda sessizce geç
    }
  }, [
    hasChosenLang,
    lang,
    employmentProfile,
    stepIndex,
    showOptionalSection,
    values,
    optionalValues,
  ]);
  const isSyncingFromHashRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const parseHashState = () => {
      const raw = window.location.hash.replace(/^#/, "");
      if (!raw.startsWith("v=")) return null;
      try {
        const parsed = JSON.parse(decodeURIComponent(raw.slice(2)));
        if (!parsed || typeof parsed !== "object") return null;
        return parsed;
      } catch {
        return null;
      }
    };

    const handleHashChange = () => {
      const state = parseHashState();
      if (!state) return;
      isSyncingFromHashRef.current = true;
      if (typeof state.hasChosenLang === "boolean") {
        setHasChosenLang(state.hasChosenLang);
      }
      setEmploymentProfile(state.employmentProfile ?? null);
      setWizardStage(state.wizardStage || "questions");
      setStepIndex(typeof state.stepIndex === "number" ? state.stepIndex : 0);
      setTimeout(() => {
        isSyncingFromHashRef.current = false;
      }, 0);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !hasChosenLang) return;
    if (isSyncingFromHashRef.current) return;

    const payload = encodeURIComponent(
      JSON.stringify({
        hasChosenLang,
        employmentProfile,
        wizardStage,
        stepIndex,
      })
    );
    const nextHash = `#v=${payload}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }, [hasChosenLang, employmentProfile, wizardStage, stepIndex]);

  const handleResetDraft = () => {
    setHasChosenLang(false);
    setEmploymentProfile(null);
    setStepIndex(0);
    setShowOptionalSection(false);
    setWizardStage("questions");
    setValues({ ...DEFAULT_VALUES });
    setOptionalValues({ ...DEFAULT_OPTIONAL });
    setOcrState({
      loading: false,
      stage: "",
      progress: 0,
      fileName: "",
      statusMsg: "",
      isError: false,
      detectedBrutto: null,
      detectedLohnsteuer: null,
    });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sessizce geç
    }
  };

  const handleLangChange = (nextLang) => {
    setLang(nextLang);
    setAiMessages((prev) =>
      prev.length === 1 && prev[0].role === "assistant"
        ? [{ role: "assistant", text: TRANSLATIONS[nextLang].aiWelcome }]
        : prev
    );
  };

  const updateValue = (key, rawVal) => {
    const cleaned = sanitizeDigitsInput(rawVal);
    setValues((prev) => ({ ...prev, [key]: cleaned }));
  };

  const updateOptionalValue = (key, rawVal) => {
    const cleaned = sanitizeDigitsInput(rawVal);
    setOptionalValues((prev) => ({ ...prev, [key]: cleaned }));
  };

  const numValues = {
    brutto: toNum(values.brutto),
    lohnsteuer: toNum(values.lohnsteuer),
    homeofficeDays: toNum(values.homeofficeDays),
    commuteKm: toNum(values.commuteKm),
    commuteDays: toNum(values.commuteDays),
    workEquipment: toNum(values.workEquipment),
    sonderausgaben: toNum(values.sonderausgaben),
    vorsorgeaufwand: toNum(values.vorsorgeaufwand),
    childCount: toNum(values.childCount),
    childcareCost: toNum(values.childcareCost),
  };

  const numOptional = {
    extraEmployerIncome: toNum(optionalValues.extraEmployerIncome),
    lohnersatz: toNum(optionalValues.lohnersatz),
    movingCost: toNum(optionalValues.movingCost),
    householdHandwerker: toNum(optionalValues.householdHandwerker),
  };

  const applySampleSlip = () => {
    setValues((prev) => ({
      ...prev,
      brutto: "58400",
      lohnsteuer: "9450",
    }));
    setOcrState({
      loading: false,
      stage: "",
      progress: 100,
      fileName: t.sampleFileName,
      statusMsg: t.sampleStatus,
      isError: false,
      detectedBrutto: null,
      detectedLohnsteuer: null,
    });
  };

  const handleFileScan = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    setOcrState({
      loading: true,
      stage: isPdf ? "pdf" : "ai",
      progress: 0,
      fileName: file.name,
      statusMsg: "",
      isError: false,
      detectedBrutto: null,
      detectedLohnsteuer: null,
    });

    try {
      const targetImage = isPdf ? await renderPdfFirstPageToBlob(file) : file;

      let extracted = null;
      let usedAi = false;

      setOcrState((prev) => ({ ...prev, stage: "ai" }));
      try {
        extracted = await extractWithGeminiVision(targetImage);
        usedAi = Boolean(extracted && (extracted.brutto !== null || extracted.lohnsteuer !== null));
      } catch {
        extracted = null;
      }

      if (!usedAi) {
        setOcrState((prev) => ({ ...prev, stage: "ocr", progress: 0 }));
        const result = await Tesseract.recognize(targetImage, "deu+eng", {
          logger: (m) => {
            if (m.status === "recognizing text" && typeof m.progress === "number") {
              setOcrState((prev) => ({
                ...prev,
                progress: Math.round(m.progress * 100),
              }));
            }
          },
        });
        extracted = extractSlipFiguresFromText(result.data.text || "");
      }

      const brutto = extracted?.brutto ?? null;
      const lohnsteuer = extracted?.lohnsteuer ?? null;
      const foundAny = brutto !== null || lohnsteuer !== null;

      setOcrState({
        loading: false,
        stage: "",
        progress: 100,
        fileName: file.name,
        statusMsg: foundAny ? (usedAi ? t.ocrDoneAi : t.ocrDoneLocal) : t.ocrError,
        isError: !foundAny,
        detectedBrutto: brutto,
        detectedLohnsteuer: lohnsteuer,
      });
    } catch {
      setOcrState({
        loading: false,
        stage: "",
        progress: 0,
        fileName: file.name,
        statusMsg: t.ocrError,
        isError: true,
        detectedBrutto: null,
        detectedLohnsteuer: null,
      });
    } finally {
      e.target.value = "";
    }
  };

  const applyDetectedOcrValues = () => {
    setValues((prev) => ({
      ...prev,
      brutto: ocrState.detectedBrutto !== null ? String(ocrState.detectedBrutto) : prev.brutto,
      lohnsteuer: ocrState.detectedLohnsteuer !== null ? String(ocrState.detectedLohnsteuer) : prev.lohnsteuer,
    }));
    setOcrState((prev) => ({
      ...prev,
      detectedBrutto: null,
      detectedLohnsteuer: null,
    }));
  };

  const dismissOcrBox = () => {
    setOcrState((prev) => ({
      ...prev,
      detectedBrutto: null,
      detectedLohnsteuer: null,
    }));
  };

  const homeofficeDeduction = Math.min(numValues.homeofficeDays * 6, 1260);
  const commuteDeduction = numValues.commuteKm * 0.3 * numValues.commuteDays;
  const childcareDeduction = Math.round(numValues.childcareCost * 0.8);
  const handwerkerCredit = Math.round(numOptional.householdHandwerker * 0.2);

  const totalDeduction =
    homeofficeDeduction +
    commuteDeduction +
    numValues.workEquipment +
    numValues.sonderausgaben +
    numValues.vorsorgeaufwand +
    childcareDeduction +
    numOptional.movingCost;

  const rawTaxSaving = Math.round(totalDeduction * 0.3) + handwerkerCredit;
  const estimatedRefund = Math.max(0, Math.min(rawTaxSaving, numValues.lohnsteuer));

const activeSteps = useMemo(() => {
    return t.steps.map((step, index) => {
      if (employmentProfile === "selfEmployed") {
        if (index === 0) {
          return {
            ...step,
            title: "Serbest / Ticari Yıllık Kazanç veya Ciro",
            question:
              "Serbest meslek veya ticari faaliyetinden (EÜR / Anlage S veya Anlage G) yıllık kazancın veya ciron kaç €?",
            hint: "Gelir-gider (EÜR) hesabındaki kazanç/hasılat tutarını girebilirsin; gider kalemlerini sonraki adımlarda veya AI Asistan'da ekleyebilirsin.",
            elsterRef: "EÜR + Anlage S / Anlage G",
          };
        }
        if (index === 1) {
          return {
            ...step,
            title: "Ödenen Peşin Vergi / Kesinti (Vorauszahlungen)",
            question:
              "İlgili vergi yılı için ödediğin peşin gelir vergisi (Einkommensteuer-Vorauszahlung) veya stopaj/kesinti toplamı kaç €?",
            hint: "Serbest/ticari kazançta mahsup edilecek peşin vergi veya kesinti tutarını gir (yoksa 0 yazabilirsin).",
            elsterRef: "Mantelbogen / EÜR — Peşin Vergi & Kesintiler",
          };
        }
        if (index === 2) {
          return {
            ...step,
            title: "İş / Çalışma Alanı ve Evden Çalışma Giderleri (EÜR)",
            question:
              "Serbest veya ticari faaliyetin için çalışma odası/evden çalışma (Homeoffice-Pauschale) veya iş yeri giderin ne kadar €?",
            hint: "Gelir-gider (EÜR) hesabında düşülebilecek çalışma alanı / evden çalışma giderini yazabilirsin.",
            elsterRef: "EÜR — Betriebsausgaben / Anlage S-G",
          };
        }
        if (index === 3) {
          return {
            ...step,
            title: "İş / Müşteri Ulaşım Mesafesi (km)",
            question:
              "Düzenli iş yeri veya müşteri ziyaretleri için tek yön ulaşım mesafen kaç km? (Yoksa 0 girebilirsin.)",
            hint: "İş amaçlı yolculuklar ve düzenli faaliyet yeri giderleri EÜR kapsamında değerlendirilir.",
            elsterRef: "EÜR — Fahrtkosten / Reisekosten",
          };
        }
        if (index === 4) {
          return {
            ...step,
            title: "İş / Seyahat Gün Sayısı",
            question:
              "Yıl içinde iş yeri veya müşteri ziyaretine gittiğin toplam gün sayısı kaç?",
            hint: "Ulaşım ve seyahat gideri hesabı için gün sayısını gir (yoksa 0 yaz).",
            elsterRef: "EÜR — Fahrtkosten / Reisekosten",
          };
        }
        if (index === 5) {
          return {
            ...step,
            title: "İş / Ticari Ekipman, Yazılım ve Cihaz Gideri (EÜR)",
            question:
              "Serbest meslek veya ticari faaliyetin için aldığın bilgisayar, telefon, yazılım veya mesleki ekipman tutarı kaç €?",
            hint: "EÜR hesabında Betriebsausgaben (veya GWG / amortisman) kapsamında değerlendirilecek mesleki alımları yazabilirsin.",
            elsterRef: "EÜR — Betriebsausgaben / Anlage S-G",
          };
        }
        if (index === 6) {
          return {
            ...step,
            title: "Özel Giderler, Sağlık ve Emeklilik Sigortaları",
            question:
              "Serbest/ticari faaliyetin yanında sağlık sigortası (Krankenversicherung), bakım sigortası veya özel sigorta/özel gider (Sonderausgaben / Vorsorgeaufwendungen) toplamın kaç €?",
            hint: "Serbest çalışanlarda sağlık ve bakım sigortası primleri vergi matrahında önemli yer tutar; varsa diğer özel giderleri de ekleyebilirsin.",
            elsterRef: "Mantelbogen — Sonderausgaben / Vorsorgeaufwendungen",
          };
        }
        if (index === 7) {
          return {
            ...step,
            title: "Çocuk / Aile ve Olağanüstü Giderler",
            question:
              "Çocuk yardımı/bakım/kreş (Betreuungskosten / Anlage Kind) veya olağanüstü gider (Außergewöhnliche Belastungen) kapsamında dikkate alınacak tutar var mı?",
            hint: "Varsa ilgili çocuk/aile veya sağlık/bakım gideri bilgisini gir; yoksa 0 bırakarak sonraki adıma geçebilirsin.",
            elsterRef: "Anlage Kind + Mantelbogen (Außergewöhnliche Belastungen)",
          };
        }
        if (index === 8) {
          return {
            ...step,
            title: "Ek Giderler / Bağış / Opsiyonel Kontrol",
            question:
              "Bağış/yardım, mesleki dernek/aidat veya opsiyonel ekranda eklemek istediğin başka bir kalem var mı?",
            hint: "İstersen 0 bırakarak devam edebilir ya da ek kalemleri sonraki opsiyonel adımda ve ELSTER özetinde detaylandırabilirsin.",
            elsterRef: "Mantelbogen + EÜR — Özet & Opsiyonel",
          };
        }
        if (index === 9) {
          return {
            ...step,
            title: "ELSTER Beyanname Özeti ve Son Kontrol",
            question:
              "Serbest/ticari kazanç (EÜR / Anlage S-G) ve genel/özel gider (Mantelbogen) bilgilerin hazır mı?",
            hint: "Tüm adımları tamamladığında sonuç özeti üzerinden opsiyonel ekranı ve ELSTER final ekranını kontrol edebilirsin.",
            elsterRef: "ELSTER Final — EÜR + Anlage S-G + Mantelbogen",
          };
        }
      }

      if (employmentProfile === "both") {
        if (index === 0) {
          return {
            ...step,
            title: "Maaşlı Brüt + Ek / Serbest Kazanç",
            question:
              "Hibrit profilde ana Lohnsteuerbescheinigung brüt maaşın kaç €? (Ek/serbest gelirini AI Asistan veya Opsiyonel adımlarda ekleyebilirsin.)",
            hint: "Hem maaş (Anlage N) hem de serbest/ek kazanç (EÜR / Anlage S-G) birlikte değerlendirilir.",
            elsterRef: "Anlage N + EÜR / Anlage S-G",
          };
        }
        if (index === 1) {
          return {
            ...step,
            title: "Kesilen Lohnsteuer / Peşin Vergi",
            question:
              "Maaş bordro/belgesindeki kesilen Lohnsteuer (ve varsa ek peşin vergi) toplamı kaç €?",
            hint: "İade veya ek ödeme hesabında ana referans kesilen vergi tutarıdır.",
            elsterRef: "Anlage N — Sayfa 1, Satır 7 + EÜR/Vorauszahlung",
          };
        }
        if (index === 2) {
          return {
            ...step,
            title: "Homeoffice / Çalışma Gideri (Maaş & Ek Gelir)",
            question:
              "Evden çalışma (Homeoffice-Pauschale) veya serbest/ek işinle ilgili çalışma giderin ne kadar €?",
            hint: "Maaşlı işte evden çalışma günlerini ve varsa serbest/ek faaliyetteki çalışma giderini birlikte dikkate alabilirsin.",
            elsterRef: "Anlage N — Werbungskosten + EÜR / Anlage S-G",
          };
        }
        if (index === 3) {
          return {
            ...step,
            title: "İşe ve Müşteriye Ulaşım Mesafesi (km)",
            question:
              "Maaşlı iş yerine (veya düzenli ek iş noktasına) tek yön ulaşım mesafen kaç km?",
            hint: "Maaşlı iş için Entfernungspauschale (Anlage N), ek/serbest iş yolculukları için EÜR gideri uygulanır.",
            elsterRef: "Anlage N (Entfernungspauschale) + EÜR",
          };
        }
        if (index === 4) {
          return {
            ...step,
            title: "İş Yerine / Sahaya Gidilen Gün Sayısı",
            question:
              "Yıl içinde iş yerine veya saha/müşteri ziyaretine gittiğin toplam gün sayısı kaç?",
            hint: "Evden çalıştığın günleri hariç tutarak fiilen gittiğin gün sayısını yaz.",
            elsterRef: "Anlage N + EÜR — Fahrtkosten",
          };
        }
        if (index === 5) {
          return {
            ...step,
            title: "Mesleki Ekipman / Yazılım / Cihaz Gideri",
            question:
              "Maaşlı işin veya serbest/ek faaliyetin için aldığın bilgisayar, telefon, yazılım veya mesleki ekipman tutarı kaç €?",
            hint: "Hem maaşlı işte (Anlage N — Arbeitsmittel) hem de serbest/ek gelirde (EÜR — Betriebsausgaben) kullanılan mesleki giderleri yazabilirsin.",
            elsterRef: "Anlage N (Arbeitsmittel) + EÜR (Betriebsausgaben)",
          };
        }
        if (index === 6) {
          return {
            ...step,
            title: "Özel Giderler, Sağlık ve Sigorta Kesintileri",
            question:
              "Sağlık sigortası (Krankenversicherung), bakım sigortası veya diğer özel gider/sigorta (Sonderausgaben / Vorsorgeaufwendungen) toplamın kaç €?",
            hint: "Hem maaş bordrosundaki zorunlu kesintileri hem de varsa ek özel sigorta/özel gider kalemlerini dikkate alabilirsin.",
            elsterRef: "Anlage N + Mantelbogen — Vorsorgeaufwendungen / Sonderausgaben",
          };
        }
        if (index === 7) {
          return {
            ...step,
            title: "Çocuk / Aile ve Olağanüstü Giderler",
            question:
              "Çocuk yardımı/bakım/kreş (Betreuungskosten / Anlage Kind) veya olağanüstü gider (Außergewöhnliche Belastungen) kapsamında dikkate alınacak tutar var mı?",
            hint: "Varsa ilgili çocuk/aile veya sağlık/bakım gideri bilgisini gir; yoksa 0 bırakarak sonraki adıma geçebilirsin.",
            elsterRef: "Anlage Kind + Mantelbogen (Außergewöhnliche Belastungen)",
          };
        }
        if (index === 8) {
          return {
            ...step,
            title: "Ek Giderler / Bağış / Opsiyonel Kontrol",
            question:
              "Bağış/yardım, mesleki dernek/aidat veya opsiyonel ekranda eklemek istediğin başka bir kalem var mı?",
            hint: "İstersen 0 bırakarak devam edebilir ya da ek kalemleri sonraki opsiyonel adımda ve ELSTER özetinde detaylandırabilirsin.",
            elsterRef: "Mantelbogen + Anlage N / EÜR — Özet & Opsiyonel",
          };
        }
        if (index === 9) {
          return {
            ...step,
            title: "ELSTER Beyanname Özeti ve Son Kontrol",
            question:
              "Maaş (Anlage N), serbest/ek faaliyet (EÜR / Anlage S-G) ve genel/özel gider (Mantelbogen) bilgilerin hazır mı?",
            hint: "Tüm adımları tamamladığında sonuç özeti üzerinden opsiyonel ekranı ve ELSTER final ekranını kontrol edebilirsin.",
            elsterRef: "ELSTER Final — Anlage N + EÜR + Mantelbogen",
          };
        }
      }

      return step;
    });
  }, [t.steps, employmentProfile]);

  const currentStep = activeSteps[stepIndex] || activeSteps[0];
  const progressPct = Math.round(((stepIndex + 1) / activeSteps.length) * 100);

  const handleAskAi = (e) => {
    e.preventDefault();
    const trimmed = aiQuestion.trim();
    if (!trimmed) return;

const reply = buildAssistantReply(
      trimmed,
      currentStep,
      numValues,
      numOptional,
      estimatedRefund,
      lang,
      employmentProfile,
      updateValue,
      updateOptionalValue
    );
    setAiMessages((prev) => [
      ...prev,
      { role: "user", text: trimmed },
      { role: "assistant", text: reply },
    ]);
    setAiQuestion("");
  };

  const elsterRows = [
    {
      form: "Anlage N (Seite 1, Zeile 6)",
      label: "Bruttoarbeitslohn",
      value: `${numValues.brutto.toLocaleString("de-DE")} €`,
    },
    {
      form: "Anlage N (Seite 1, Zeile 7)",
      label: "Einbehaltene Lohnsteuer",
      value: `${numValues.lohnsteuer.toLocaleString("de-DE")} €`,
    },
    {
      form: "Anlage N (Seite 2, Zeile 35)",
      label: `Entfernungspauschale (${numValues.commuteDays} × ${numValues.commuteKm} km)`,
      value: `${Math.round(commuteDeduction).toLocaleString("de-DE")} €`,
    },
    {
      form: "Anlage N (Seite 2, Zeile 45)",
      label: `Tagespauschale / Homeoffice (${numValues.homeofficeDays})`,
      value: `${Math.round(homeofficeDeduction).toLocaleString("de-DE")} €`,
    },
    {
      form: "Anlage N (Seite 2, Zeilen 47-52)",
      label: "Arbeitsmittel / Equipment",
      value: `${numValues.workEquipment.toLocaleString("de-DE")} €`,
    },
    {
      form: "Mantelbogen / Sonderausgaben",
      label: "Sonderausgaben / Spenden",
      value: `${numValues.sonderausgaben.toLocaleString("de-DE")} €`,
    },
    {
      form: "Anlage Vorsorgeaufwand",
      label: "Vorsorgeaufwand",
      value: `${numValues.vorsorgeaufwand.toLocaleString("de-DE")} €`,
    },
    {
      form: "Anlage Kind",
      label: `${numValues.childCount} | Kita (${childcareDeduction.toLocaleString("de-DE")} €)`,
      value: `${numValues.childcareCost.toLocaleString("de-DE")} €`,
    },
  ];

  if (numOptional.extraEmployerIncome > 0) {
    elsterRows.push({
      form: "Weitere Anlage N",
      label: "Zusätzlicher Arbeitgeber / Wechsel",
      value: `${numOptional.extraEmployerIncome.toLocaleString("de-DE")} €`,
    });
  }

  if (numOptional.lohnersatz > 0) {
    elsterRows.push({
      form: "Mantelbogen (Progressionsvorbehalt)",
      label: "Lohnersatzleistungen",
      value: `${numOptional.lohnersatz.toLocaleString("de-DE")} €`,
    });
  }

  if (numOptional.movingCost > 0) {
    elsterRows.push({
      form: "Anlage N — Werbungskosten",
      label: "Umzugskosten",
      value: `${numOptional.movingCost.toLocaleString("de-DE")} €`,
    });
  }

  if (numOptional.householdHandwerker > 0) {
    elsterRows.push({
      form: "Mantelbogen — § 35a EStG",
      label: `Haushalt / Handwerker (${handwerkerCredit.toLocaleString("de-DE")} €)`,
      value: `${numOptional.householdHandwerker.toLocaleString("de-DE")} €`,
    });
  }

  const handleCopySummary = async () => {
    const text = [
      `${t.refundLabel}: +${estimatedRefund.toLocaleString("de-DE")} € (${t.deductionShort}: ${Math.round(totalDeduction).toLocaleString("de-DE")} €)`,
      ...elsterRows.map((r) => `- ${r.form} | ${r.label}: ${r.value}`),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const hasDetectedBox =
    ocrState.detectedBrutto !== null || ocrState.detectedLohnsteuer !== null;

  const bruttoDisplay =
    ocrState.detectedBrutto !== null ? `${ocrState.detectedBrutto.toLocaleString("de-DE")} €` : "—";
  const taxDisplay =
    ocrState.detectedLohnsteuer !== null ? `${ocrState.detectedLohnsteuer.toLocaleString("de-DE")} €` : "—";

  const loadingMessage =
    ocrState.stage === "pdf"
      ? t.pdfRendering
      : ocrState.stage === "ai"
        ? t.aiScanning
        : t.ocrRunning(ocrState.progress);
const langItems = [
    { code: "tr", label: "Türkçe (TR)" },
    { code: "en", label: "English (EN)" },
    { code: "de", label: "Deutsch (DE)" },
  ];
  if (!hasChosenLang) {
    const welcomeCards = [
      {
        code: "tr",
        badge: "TR",
        title: "Türkçe",
        desc: "Almanya vergi iadesi tahmini ve ELSTER rehberi",
      },
      {
        code: "en",
        badge: "EN",
        title: "English",
        desc: "German tax refund estimator & ELSTER checklist",
      },
      {
        code: "de",
        badge: "DE",
        title: "Deutsch",
        desc: "Steuerrückerstattung schätzen & ELSTER-Übersicht",
      },
    ];

    return (
      <div
        style={{
          minHeight: "100vh",
          background:
            "radial-gradient(circle at top right, rgba(5, 150, 105, 0.08), transparent 42%), linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%)",
          padding: "36px 16px",
          fontFamily: "Inter, system-ui, -apple-system, sans-serif",
          color: "#0f172a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ width: "100%", maxWidth: 760 }}>
          <div
            style={{
              background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
              color: "#ffffff",
              borderRadius: 20,
              padding: "28px 32px",
              boxShadow: "0 20px 45px -20px rgba(15, 23, 42, 0.45)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12,
                fontWeight: 600,
                color: "#6ee7b7",
                backgroundColor: "rgba(5, 150, 105, 0.16)",
                border: "1px solid rgba(110, 231, 183, 0.28)",
                padding: "5px 12px",
                borderRadius: 999,
              }}
            >
              <span>●</span>
              <span>FINTECH TAX SUITE · DE</span>
            </div>

            <h1
              style={{
                margin: "14px 0 6px",
                fontSize: 28,
                fontWeight: 800,
                letterSpacing: "-0.025em",
                lineHeight: 1.2,
              }}
            >
              Almanya Vergi İadesi Asistanı
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: 14,
                color: "#cbd5e1",
                lineHeight: 1.55,
                maxWidth: 560,
              }}
            >
              Devam etmek için tercih ettiğin dili seç — tüm adımlar, belge
              tarama rehberi ve ELSTER özet tablosu seçtiğin dilde açılır.
            </p>
          </div>

          <div
            style={{
              marginTop: 18,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 14,
            }}
          >
            {welcomeCards.map((item) => {
              const isSelected = lang === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setLang(item.code);
                    setHasChosenLang(true);
                  }}
                  style={{
                    textAlign: "left",
                    backgroundColor: "#ffffff",
                    border: isSelected
                      ? "2px solid #059669"
                      : "1px solid #e2e8f0",
                    borderRadius: 16,
                    padding: "20px 18px",
                    cursor: "pointer",
                    boxShadow: "0 8px 24px -12px rgba(15, 23, 42, 0.12)",
                    transition: "transform 0.15s ease, border-color 0.15s ease",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#059669",
                        backgroundColor: "#ecfdf5",
                        border: "1px solid #a7f3d0",
                        padding: "4px 10px",
                        borderRadius: 999,
                      }}
                    >
                      {item.badge}
                    </span>
                    <span
                      style={{
                        fontSize: 16,
                        color: "#0f172a",
                        fontWeight: 700,
                      }}
                    >
                      →
                    </span>
                  </div>

                  <div
                    style={{
                      marginTop: 14,
                      fontSize: 17,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    {item.title}
                  </div>
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 13,
                      color: "#475569",
                      lineHeight: 1.45,
                    }}
                  >
                    {item.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (!employmentProfile) {
    const profileCopy = {
      tr: {
        tag: "ADIM 1 · ÇALIŞMA PROFİLİ",
        changeLang: "← Dil Seçimi",
        title: "Seni nasıl tanımlayalım?",
        subtitle:
          "Profiline göre yalnızca senin için anlamlı belge, kesinti ve beyan adımlarını öne çıkarırız.",
        items: [
          {
            id: "employee",
            badge: "ANGESTELLTE/R",
            title: "Maaşlı çalışan",
            desc: "Lohnsteuerbescheinigung ile yıllık gelir/stopaj, ev ofisi, işe gidiş yolu ve iş giderleri.",
          },
          {
            id: "selfEmployed",
            badge: "FREELANCE / GEWERBE",
            title: "Serbest çalışan / Ek gelir",
            desc: "Serbest meslek veya ticari faaliyet gelir/giderleri ve bireysel beyan akışı.",
          },
          {
            id: "both",
            badge: "HİBRİT PROFİL",
            title: "Maaşlı + Ek gelir",
            desc: "Hem bordrolu iş geliri hem de serbest çalışma / ek kazanç kalemlerinin birlikte değerlendirilmesi.",
          },
        ],
      },
      en: {
        tag: "STEP 1 · WORK PROFILE",
        changeLang: "← Language",
        title: "How should we set up your return?",
        subtitle:
          "We tailor your flow so you only see relevant documents, deductions, and steps.",
        items: [
          {
            id: "employee",
            badge: "EMPLOYED",
            title: "Employee",
            desc: "Lohnsteuerbescheinigung income & tax withheld, home office, commute, and work expenses.",
          },
          {
            id: "selfEmployed",
            badge: "SELF-EMPLOYED",
            title: "Self-employed / Side income",
            desc: "Freelance or business income and expenses with dedicated filing guidance.",
          },
          {
            id: "both",
            badge: "HYBRID",
            title: "Employee + Side income",
            desc: "Combined view for salaried employment alongside freelance or secondary income.",
          },
        ],
      },
      de: {
        tag: "SCHRITT 1 · PROFILWAHL",
        changeLang: "← Sprache",
        title: "Wie bist du steuerlich aktiv?",
        subtitle:
          "Wir passen den Ablauf an dein Profil an, damit nur passende Punkte erscheinen.",
        items: [
          {
            id: "employee",
            badge: "ANGESTELLT",
            title: "Angestellte/r",
            desc: "Lohnsteuerbescheinigung, Homeoffice, Pendlerpauschale und Werbungskosten.",
          },
          {
            id: "selfEmployed",
            badge: "SELBSTSTÄNDIG",
            title: "Selbstständig / Nebeneinkünfte",
            desc: "Freiberufliche oder gewerbliche Einnahmen und Ausgaben im Überblick.",
          },
          {
            id: "both",
            badge: "KOMBINIERT",
            title: "Angestellt + Nebeneinkünfte",
            desc: "Kombination aus Gehalt und zusätzlicher selbstständiger Tätigkeit.",
          },
        ],
      },
    };

    const p = profileCopy[lang] || profileCopy.tr;

    return (
      <div
        style={{
          minHeight: "100vh",
          background:
            "radial-gradient(circle at top right, rgba(5, 150, 105, 0.08), transparent 42%), linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%)",
          padding: "36px 16px",
          fontFamily: "Inter, system-ui, -apple-system, sans-serif",
          color: "#0f172a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ width: "100%", maxWidth: 820 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 14,
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "#059669",
                backgroundColor: "#ecfdf5",
                border: "1px solid #a7f3d0",
                padding: "5px 12px",
                borderRadius: 999,
              }}
            >
              {p.tag}
            </span>

            <button
              type="button"
              onClick={() => setHasChosenLang(false)}
              style={{
                padding: "7px 12px",
                borderRadius: 10,
                border: "1px solid #cbd5e1",
                backgroundColor: "#ffffff",
                color: "#0f172a",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {p.changeLang}
            </button>
          </div>

          <div
            style={{
              background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
              color: "#ffffff",
              borderRadius: 20,
              padding: "26px 30px",
              boxShadow: "0 20px 45px -20px rgba(15, 23, 42, 0.45)",
            }}
          >
            <h1
              style={{
                margin: 0,
                fontSize: 26,
                fontWeight: 800,
                letterSpacing: "-0.02em",
              }}
            >
              {p.title}
            </h1>
            <p
              style={{
                margin: "8px 0 0",
                fontSize: 14,
                color: "#cbd5e1",
                lineHeight: 1.5,
              }}
            >
              {p.subtitle}
            </p>
          </div>

          <div
            style={{
              marginTop: 18,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: 14,
            }}
          >
            {p.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setEmploymentProfile(item.id);
                  setStepIndex(0);
                  setWizardStage("questions");
                }}
                style={{
                  textAlign: "left",
                  backgroundColor: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 16,
                  padding: "20px 18px",
                  cursor: "pointer",
                  boxShadow: "0 8px 24px -12px rgba(15, 23, 42, 0.12)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <span
                    style={{
                      display: "inline-block",
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: "0.04em",
                      color: "#0f172a",
                      backgroundColor: "#f1f5f9",
                      border: "1px solid #e2e8f0",
                      padding: "4px 9px",
                      borderRadius: 8,
                    }}
                  >
                    {item.badge}
                  </span>

                  <div
                    style={{
                      marginTop: 12,
                      fontSize: 17,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    {item.title}
                  </div>
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 13,
                      color: "#475569",
                      lineHeight: 1.5,
                    }}
                  >
                    {item.desc}
                  </div>
                </div>

                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#059669",
                  }}
                >
                  Seç ve devam et →
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%)",
        padding: "28px 16px",
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        color: "#0f172a",
      }}
    >
      <div style={{ maxWidth: 780, margin: "0 auto", display: "grid", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
         <div
            style={{
              display: "inline-flex",
              borderRadius: 10,
              overflow: "hidden",
              border: "1px solid #cbd5e1",
            }}
          >
            {langItems.map((item) => {
              const active = lang === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => handleLangChange(item.code)}
                  style={{
                    padding: "8px 14px",
                    border: "none",
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: active ? 700 : 500,
                    backgroundColor: active ? "#1d4ed8" : "#ffffff",
                    color: active ? "#ffffff" : "#0f172a",
                    transition: "background-color 0.15s ease",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {(() => {
              const profileLabels = {
                tr: {
                  employee: "Maaşlı çalışan",
                  selfEmployed: "Serbest / Ek gelir",
                  both: "Maaşlı + Ek gelir",
                  change: "Profili değiştir",
                },
                en: {
                  employee: "Employee",
                  selfEmployed: "Self-employed / Side",
                  both: "Employee + Side",
                  change: "Change profile",
                },
                de: {
                  employee: "Angestellt",
                  selfEmployed: "Selbstständig / Neben",
                  both: "Angestellt + Neben",
                  change: "Profil ändern",
                },
              };
              const pl = profileLabels[lang] || profileLabels.tr;
              const activeLabel =
                pl[employmentProfile] || pl.employee;

              return (
                <>
                  <span
                    style={{
                      fontSize: 12,
                      color: "#1e293b",
                      backgroundColor: "#e2e8f0",
                      border: "1px solid #cbd5e1",
                      padding: "5px 10px",
                      borderRadius: 999,
                      fontWeight: 700,
                    }}
                  >
                    {activeLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEmploymentProfile(null)}
                    style={{
                      fontSize: 12,
                      color: "#0f172a",
                      backgroundColor: "#ffffff",
                      border: "1px solid #cbd5e1",
                      padding: "5px 10px",
                      borderRadius: 999,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {pl.change}
                  </button>
                </>
              );
            })()}
            <span
              style={{
                fontSize: 12,
                color: "#047857",
                backgroundColor: "#ecfdf5",
                border: "1px solid #a7f3d0",
                padding: "5px 10px",
                borderRadius: 999,
                fontWeight: 600,
              }}
            >
              {t.draftSaved}
            </span>

            <button
              type="button"
              onClick={handleResetDraft}
              style={{
                padding: "8px 12px",
                cursor: "pointer",
                borderRadius: 10,
                border: "1px solid #e2e8f0",
                backgroundColor: "#ffffff",
                color: "#b91c1c",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {t.resetDraft}
            </button>

            <button
              type="button"
              onClick={() => setShowAllQuestions((prev) => !prev)}
              style={{
                padding: "8px 14px",
                cursor: "pointer",
                borderRadius: 10,
                border: "1px solid #cbd5e1",
                backgroundColor: "#f8fafc",
                color: "#0f172a",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {showAllQuestions ? t.singleStep : t.showAll}
            </button>
          </div>
        </div>


<div
          style={{
            ...cardStyle,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 20,
            flexWrap: "wrap",
          }}
        >
          <div style={{ maxWidth: 460 }}>
            <h1
              style={{
                ...headingStyle,
                margin: 0,
                fontSize: 26,
                letterSpacing: "-0.02em",
                color: "#0f172a",
              }}
            >
              {t.title}
            </h1>
            <p
              style={{
                margin: "6px 0 0",
                color: "#475569",
                fontSize: 14,
                lineHeight: 1.5,
              }}
            >
              {t.subtitle}
            </p>
          </div>

          <div
            className="tabular-nums"
            style={{
              background: "linear-gradient(135deg, #ecfdf5 0%, #dcfce7 100%)",
              border: "1px solid #86efac",
              borderRadius: 14,
              padding: "14px 20px",
              minWidth: 230,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: "#166534" }}>
              {t.refundLabel}
            </div>
            <div
              style={{
                fontSize: 32,
                fontWeight: 800,
                color: "#15803d",
                marginTop: 2,
                lineHeight: 1.15,
              }}
            >
              {estimatedRefund >= 0 ? "+" : ""}
              {estimatedRefund.toLocaleString("de-DE")} €
            </div>
            <div
              style={{
                fontSize: 12,
                color: "#334155",
                marginTop: 6,
                display: "flex",
                flexDirection: "column",
                gap: 2,
              }}
            >
              <div>
                {t.deductionShort}:{" "}
                <strong>{Math.round(totalDeduction).toLocaleString("de-DE")} €</strong>
              </div>
              <div>
                Lohnsteuer:{" "}
                <strong>{numValues.lohnsteuer.toLocaleString("de-DE")} €</strong>
              </div>
            </div>
          </div>
        </div>
        {(() => {
            const profileFocus = {
              tr: {
                employee: {
                  badge: "MAAŞLI ODAK",
                  text: "Lohnsteuerbescheinigung (Brüt & Lohnsteuer) ile işe gidiş yolu, ev ofisi ve iş ekipmanı kesintileri öne çıkarılır.",
                  action: null,
                },
                selfEmployed: {
                  badge: "SERBEST / EK GELİR",
                  text: "Serbest meslek veya ticari faaliyet / ek gelir kalemleri ve opsiyonel alanlar için hızlı erişim aktif.",
                  action: "Ek / Opsiyonel Alanları Göster",
                },
                both: {
                  badge: "HİBRİT ODAK",
                  text: "Bordrolu maaş verileri ile ek işveren / ek gelir ve nadir durum kalemleri birlikte ele alınır.",
                  action: "Ek / Opsiyonel Alanları Göster",
                },
              },
              en: {
                employee: {
                  badge: "EMPLOYEE FOCUS",
                  text: "Focused on Lohnsteuerbescheinigung figures alongside commute, home office, and work equipment deductions.",
                  action: null,
                },
                selfEmployed: {
                  badge: "SIDE / SELF-EMPLOYED",
                  text: "Tailored for side or self-employed income items with quick access to optional fields.",
                  action: "Show Optional / Extra Fields",
                },
                both: {
                  badge: "HYBRID FOCUS",
                  text: "Combines salaried employment figures with additional employer, side income, and special cases.",
                  action: "Show Optional / Extra Fields",
                },
              },
              de: {
                employee: {
                  badge: "FOKUS ANGESTELLT",
                  text: "Schwerpunkt auf Lohnsteuerbescheinigung sowie Pendlerpauschale, Homeoffice und Arbeitsmitteln.",
                  action: null,
                },
                selfEmployed: {
                  badge: "FOKUS NEBENEINKÜNFTE",
                  text: "Ausgelegt auf zusätzliche Einkünfte mit direktem Zugriff auf optionale Angaben.",
                  action: "Optionale Felder anzeigen",
                },
                both: {
                  badge: "FOKUS KOMBINIERT",
                  text: "Verbindet Gehaltsdaten aus Angestelltentätigkeit mit zusätzlichen Einkünften und Sonderfällen.",
                  action: "Optionale Felder anzeigen",
                },
              },
            };

            const activeKey = employmentProfile || "employee";
            const langPack = profileFocus[lang] || profileFocus.tr;
            const info = langPack[activeKey] || langPack.employee;

            return (
              <div
                style={{
                  ...cardStyle,
                  padding: "14px 18px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #cbd5e1",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                    flex: "1 1 360px",
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: "0.04em",
                      color: activeKey === "employee" ? "#047857" : "#1d4ed8",
                      backgroundColor:
                        activeKey === "employee" ? "#ecfdf5" : "#eff6ff",
                      border:
                        activeKey === "employee"
                          ? "1px solid #a7f3d0"
                          : "1px solid #bfdbfe",
                      padding: "4px 10px",
                      borderRadius: 999,
                    }}
                  >
                    {info.badge}
                  </span>
                  <span
                    style={{
                      fontSize: 13,
                      color: "#334155",
                      lineHeight: 1.45,
                    }}
                  >
                    {info.text}
                  </span>
                </div>

                {info.action && !showOptionalSection && (
                  <button
                    type="button"
                    onClick={() => setShowOptionalSection(true)}
                    style={{
                      padding: "7px 12px",
                      borderRadius: 10,
                      border: "1px solid #93c5fd",
                      backgroundColor: "#ffffff",
                      color: "#1d4ed8",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {info.action}
                  </button>
                )}
              </div>
            );
          })()}

<div style={cardStyle}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong
                style={{
                  ...headingStyle,
                  fontSize: 15,
                  color: "#0f172a",
                }}
              >
                {t.docTitle}
              </strong>
              <div
                style={{
                  fontSize: 13,
                  color: "#475569",
                  marginTop: 3,
                  lineHeight: 1.45,
                }}
              >
                {t.docDesc}
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <label
                style={{
                  padding: "9px 14px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#0f172a",
                  cursor: ocrState.loading ? "wait" : "pointer",
                  fontSize: 13,
                  fontWeight: 600,
                  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
                }}
              >
                {t.selectFile}
                <input
                  type="file"
                  accept="image/*,application/pdf,.pdf"
                  disabled={ocrState.loading}
                  onChange={handleFileScan}
                  style={{ display: "none" }}
                />
              </label>

              <button
                type="button"
                disabled={ocrState.loading}
                onClick={applySampleSlip}
                style={{
                  padding: "9px 14px",
                  borderRadius: 10,
                  border: "none",
                  backgroundColor: "#1d4ed8",
                  color: "#ffffff",
                  cursor: ocrState.loading ? "wait" : "pointer",
                  fontSize: 13,
                  fontWeight: 600,
                  boxShadow: "0 1px 2px rgba(29, 78, 216, 0.25)",
                }}
              >
                {t.fillSample}
              </button>
            </div>
          </div>

          {ocrState.loading && (
            <div
              className="tabular-nums"
              style={{
                marginTop: 12,
                fontSize: 13,
                fontWeight: 600,
                color: "#1d4ed8",
                backgroundColor: "#eff6ff",
                border: "1px solid #bfdbfe",
                padding: "9px 12px",
                borderRadius: 10,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {loadingMessage} ({ocrState.fileName})
            </div>
          )}

          {!ocrState.loading && ocrState.statusMsg && (
            <div
              className="tabular-nums"
              style={{
                marginTop: 12,
                fontSize: 12,
                color: ocrState.isError ? "#92400e" : "#065f46",
                backgroundColor: ocrState.isError ? "#fffbeb" : "#ecfdf5",
                border: `1px solid ${ocrState.isError ? "#fde68a" : "#a7f3d0"}`,
                padding: "9px 12px",
                borderRadius: 10,
                lineHeight: 1.45,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <strong>{ocrState.fileName}:</strong> {ocrState.statusMsg}
            </div>
          )}


          {hasDetectedBox && (
            <div
              style={{
                marginTop: 12,
                padding: 14,
                borderRadius: 12,
                backgroundColor: "#f0f9ff",
                border: "1px solid #bae6fd",
                display: "grid",
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13, color: "#0f172a", lineHeight: 1.45 }}>
                {t.ocrConfirmPrompt(bruttoDisplay, taxDisplay)}
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={applyDetectedOcrValues}
                  style={{
                    padding: "7px 14px",
                    borderRadius: 8,
                    border: "none",
                    backgroundColor: "#0284c7",
                    color: "#ffffff",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {t.ocrApplyBtn}
                </button>
                <button
                  type="button"
                  onClick={dismissOcrBox}
                  style={{
                    padding: "7px 12px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#111827",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {t.ocrDismissBtn}
                </button>
              </div>
            </div>
          )}
          </div>
        </div>



{showAllQuestions ? (
          <div style={cardStyle}>
            {t.steps.map((s) => (
              <label key={s.key} style={{ display: "block", marginBottom: 14, fontSize: 14 }}>
                <strong>{s.title}</strong> — {s.question}
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={values[s.key]}
                  onChange={(e) => updateValue(s.key, e.target.value)}
                  style={{ ...lightInputStyle, display: "block", width: "100%", marginTop: 6, boxSizing: "border-box" }}
                />
              </label>
            ))}
          </div>
        ) : wizardStage === "questions" ? (
          <>
            <div style={{ ...cardStyle, padding: 24 }}>
              <div style={{ fontSize: 13, color: "#2563eb", fontWeight: 700 }}>{currentStep.title}</div>
              <h2 style={{ ...headingStyle, margin: "8px 0", fontSize: 20, lineHeight: 1.35 }}>{currentStep.question}</h2>
              <p style={{ margin: "0 0 16px", fontSize: 14, color: "#475569", lineHeight: 1.5 }}>{currentStep.hint}</p>

              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={values[currentStep.key]}
                onChange={(e) => updateValue(currentStep.key, e.target.value)}
                style={{ ...lightInputStyle, width: "100%", padding: 12, fontSize: 18, fontWeight: 600, boxSizing: "border-box" }}
              />

<div
              style={{
                marginTop: 12,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                backgroundColor: "#f1f5f9",
                border: "1px solid #cbd5e1",
                borderRadius: 10,
                padding: "6px 10px",
                fontSize: 12,
                color: "#334155",
              }}
            >
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: "0.04em",
                  color: "#1e3a8a",
                  backgroundColor: "#dbeafe",
                  border: "1px solid #93c5fd",
                  padding: "2px 7px",
                  borderRadius: 999,
                }}
              >
                ELSTER
              </span>
              <span>
                {t.elsterMatch}: <strong style={{ color: "#0f172a" }}>{currentStep.elsterRef}</strong>
              </span>
            </div>

              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 22 }}>
                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  style={{
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#111827",
                    fontWeight: 600,
                    cursor: stepIndex === 0 ? "not-allowed" : "pointer",
                    opacity: stepIndex === 0 ? 0.5 : 1,
                  }}
                >
                  {t.back}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (stepIndex < t.steps.length - 1) {
                      setStepIndex((i) => i + 1);
                    } else {
                      setWizardStage("optional");
                    }
                  }}
                  style={{
                    padding: "10px 20px",
                    borderRadius: 10,
                    border: "none",
                    backgroundColor: "#059669",
                    color: "#ffffff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {stepIndex === t.steps.length - 1
                    ? lang === "en"
                      ? "Continue to Optional Cases →"
                      : lang === "de"
                        ? "Weiter zu Sonderfällen →"
                        : "Opsiyonel Durumlara Geç →"
                    : t.next}
                </button>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: "#334155" }}>
                  {t.stepCounter(stepIndex + 1, t.steps.length)}
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#059669" }}>
                  {t.progressLabel(progressPct)}
                </span>
              </div>

              <div
                style={{
                  width: "100%",
                  height: 10,
                  backgroundColor: "#e2e8f0",
                  borderRadius: 999,
                  overflow: "hidden",
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    width: `${progressPct}%`,
                    height: "100%",
                    background: "linear-gradient(90deg, #0f172a 0%, #059669 100%)",
                    borderRadius: 999,
                    transition: "width 0.25s ease",
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {t.steps.map((s, idx) => {
                  const isCurrent = idx === stepIndex;
                  const isDone = idx < stepIndex;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => {
                        setWizardStage("questions");
                        setStepIndex(idx);
                      }}
                      title={s.title}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 999,
                        border: isCurrent ? "1px solid #059669" : "1px solid #e2e8f0",
                        backgroundColor: isCurrent ? "#059669" : isDone ? "#dcfce7" : "#f8fafc",
                        color: isCurrent ? "#ffffff" : isDone ? "#166534" : "#475569",
                        fontSize: 12,
                        fontWeight: isCurrent || isDone ? 700 : 500,
                        cursor: "pointer",
                      }}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : wizardStage === "optional" ? (
          <div style={{ ...cardStyle, backgroundColor: "#fffbeb", borderColor: "#fde68a", padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <strong style={{ ...headingStyle, fontSize: 17 }}>{t.optTitle}</strong>
                <div style={{ fontSize: 13, color: "#475569", marginTop: 4 }}>{t.optDesc}</div>
              </div>

              <button
                type="button"
                onClick={() => setShowOptionalSection((prev) => !prev)}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: "1px solid #d97706",
                  backgroundColor: "#ffffff",
                  color: "#92400e",
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {showOptionalSection ? t.closeOpt : t.openOpt}
              </button>
            </div>

            {showOptionalSection && (
              <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
                {employmentProfile !== "selfEmployed" && (
<>
                <label style={{ display: "block", fontSize: 14 }}>
                  <strong>{t.optExtraEmployer}</strong> — {t.optExtraEmployerHint}
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={optionalValues.extraEmployerIncome}
                    onChange={(e) => updateOptionalValue("extraEmployerIncome", e.target.value)}
                    style={{ ...lightInputStyle, display: "block", width: "100%", marginTop: 6, boxSizing: "border-box" }}
                  />
                </label>

                <label style={{ display: "block", fontSize: 14 }}>
                  <strong>{t.optLohnersatz}</strong> — {t.optLohnersatzHint}
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={optionalValues.lohnersatz}
                    onChange={(e) => updateOptionalValue("lohnersatz", e.target.value)}
                    style={{ ...lightInputStyle, display: "block", width: "100%", marginTop: 6, boxSizing: "border-box" }}
                  />
                </label>
                </>
                      )}

                <label style={{ display: "block", fontSize: 14 }}>
                  <strong>{t.optMoving}</strong>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={optionalValues.movingCost}
                    onChange={(e) => updateOptionalValue("movingCost", e.target.value)}
                    style={{ ...lightInputStyle, display: "block", width: "100%", marginTop: 6, boxSizing: "border-box" }}
                  />
                </label>

                <label style={{ display: "block", fontSize: 14 }}>
                  <strong>{t.optHandwerker}</strong> — {t.optHandwerkerHint}
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={optionalValues.householdHandwerker}
                    onChange={(e) => updateOptionalValue("householdHandwerker", e.target.value)}
                    style={{ ...lightInputStyle, display: "block", width: "100%", marginTop: 6, boxSizing: "border-box" }}
                  />
                </label>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginTop: 22 }}>
              <button
                type="button"
                onClick={() => {
                  setStepIndex(t.steps.length - 1);
                  setWizardStage("questions");
                }}
                style={{
                  padding: "10px 18px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#111827",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {t.back}
              </button>

              <button
                type="button"
                onClick={() => setWizardStage("summary")}
                style={{
                  padding: "10px 20px",
                  borderRadius: 10,
                  border: "none",
                  backgroundColor: "#059669",
                  color: "#ffffff",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {lang === "en"
                  ? "Show ELSTER Cheat Sheet →"
                  : lang === "de"
                    ? "ELSTER-Spickzettel anzeigen →"
                    : "ELSTER Kopya Kağıdını Göster →"}
              </button>
            </div>
          </div>
        ) : (
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <h3 style={{ ...headingStyle, margin: 0, fontSize: 17 }}>{t.elsterSummaryTitle}</h3>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setWizardStage("optional")}
                  style={{
                    padding: "7px 13px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#0f172a",
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {t.back}
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  style={{
                    padding: "7px 13px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#f8fafc",
                    color: "#111827",
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {copied ? t.copiedBtn : t.copyBtn}
                </button>
              </div>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #e2e8f0", textAlign: "left", color: "#334155" }}>
                  <th style={{ padding: "9px 6px" }}>{t.colArea}</th>
                  <th style={{ padding: "9px 6px" }}>{t.colDesc}</th>
                  <th style={{ padding: "9px 6px", textAlign: "right" }}>{t.colVal}</th>
                </tr>
              </thead>
              <tbody>
                {elsterRows.map((row) => (
                  <tr key={row.form} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "11px 6px", fontWeight: 700, color: "#0f172a" }}>{row.form}</td>
                    <td style={{ padding: "11px 6px", color: "#475569" }}>{row.label}</td>
                    <td style={{ padding: "11px 6px", textAlign: "right", fontWeight: 700, color: "#0f172a" }}>{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 14,
            padding: "14px 18px",
            backgroundColor: "#f8fafc",
            color: "#475569",
            fontSize: 12,
            lineHeight: 1.5,
          }}
        >
          <strong style={{ color: "#0f172a" }}>{t.disclaimerTitle}:</strong> {t.disclaimerText}
        </div>
      </div>
);

}