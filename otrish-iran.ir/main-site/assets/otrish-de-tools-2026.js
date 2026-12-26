/* Otrish-neshin – Rechner auf Deutsch: gebündeltes Skript.
   Erzeugt von scripts/de-site/tools_build.py aus: registry-de-1.js, registry-de-2.js, registry-de-3.js, registry-de-4.js, tools-de.js. */
/* Otrish-neshin – Rechner auf Deutsch: Basis, Kategorien und Teil 1 (Aufenthalt & Visum).
   Alle Berechnungen laufen im Browser, ohne Netzwerkanfrage.
   Die Werte beruhen auf den Regeln für 2026 und sind Näherungen; maßgeblich sind die Behörden. */
(function () {
  'use strict';

  var de = function (v) {
    if (typeof v !== 'number' || !isFinite(v)) return String(v == null ? '' : v);
    return Math.round(v).toLocaleString('de-DE');
  };
  var money = function (v) { return de(v) + ' €'; };
  var pct = function (v) { return (Math.round(v * 10) / 10).toLocaleString('de-DE') + ' %'; };
  var iso = function (d) { return d.toISOString().slice(0, 10); };
  var deDate = function (d) {
    try { return new Intl.DateTimeFormat('de-AT', { year: 'numeric', month: 'long', day: 'numeric' }).format(d); } catch (e) { return iso(d); }
  };
  var days = function (a, b) { return Math.round((b - a) / 86400000); };

  var list = [];
  window.OTR_TOOLS = {
    cats: ['Aufenthalt & Visum', 'Steuern & Gehalt', 'Wohnen & Leben', 'Arbeit & Versicherung', 'Deutsch', 'Mobilität', 'Vorlagen & Orientierung'],
    list: list,
    de: de, money: money, pct: pct, deDate: deDate, days: days
  };

  list.push(
    /* ---------------- Aufenthalt & Visum ---------------- */
    {
      slug: 'residence-checklist',
      path: 'aufenthalts-checkliste',
      cat: 'Aufenthalt & Visum',
      icon: 'check',
      title: 'Schritt-für-Schritt-Checkliste Aufenthalt',
      desc: 'Listet die nötigen Unterlagen für den ersten Aufenthaltsantrag je nach Zweck (Arbeit, Studium, Familie) und speichert Ihren Fortschritt.',
      fields: [
        { key: 'purpose', label: 'Zweck des Aufenthalts', type: 'select', options: [['work', 'Arbeit (RWR / Blaue Karte)'], ['study', 'Studium'], ['family', 'Familiennachzug'], ['self', 'Unterhaltsmittel (selbsttragend)']], value: 'work' },
        { key: 'members', label: 'Zahl der Familienmitglieder (ohne Sie selbst)', type: 'number', value: 0, min: 0, max: 6 }
      ],
      run: function (v) {
        var base = ['Unterschriebenes Antragsformular', 'Gültiger Reisepass + Kopien aller Seiten', 'Aktuelles biometrisches Foto (45×35 mm)', 'Gültige Krankenversicherung für Österreich', 'Wohnsitznachweis (Meldezettel oder Mietvertrag)', 'Strafregisterbescheinigung des Herkunftslands (amtliche Übersetzung)'];
        var by = {
          work: ['Arbeitsvertrag oder Stellenangebot (Dienstvertrag)', 'Arbeitgeberbestätigung für das AMS (Arbeitsmarktservice)', 'Abschlusszeugnis und Bewertung (ENIC NARIC)', 'Deutsch- oder Englischkenntnisse passend zum Beruf'],
          study: ['Zulassung der Universität (Zulassungsbescheid)', 'Nachweis der Studiengebühr oder Befreiung', 'Jährliche Unterhaltsmittel (rund 12.000 €)', 'Sprachnachweis (Deutsch oder Englisch)'],
          family: ['Heirats- oder Geburtsurkunde mit amtlicher Übersetzung und Apostille', 'Nachweis ausreichenden Einkommens und Wohnraums des Hauptverdieners', 'Sorgerechtszustimmung für Kinder', 'Aufenthaltstitel des Hauptverdieners'],
          self: ['Nachweis der Unterhaltsmittel (Bankguthaben oder Monatseinkommen)', 'Krankenversicherung mit vollem Schutz', 'Aufenthaltsplan und Wohnsitz', 'Verpflichtung zur Nichtbeschäftigung (bei diesem Aufenthaltstyp)']
        };
        var extra = [];
        for (var i = 0; i < Number(v.members || 0); i++) extra.push('Identitäts- und Versicherungsunterlagen des Familienmitglieds ' + de(i + 1));
        return { checklist: base.concat(by[v.purpose] || []).concat(extra), note: 'Diese Liste ist allgemein; die MA35 in Wien oder die Bezirkshauptmannschaft kann weitere Unterlagen verlangen.' };
      }
    },
    {
      slug: 'rwr-points',
      path: 'rwr-punkte',
      cat: 'Aufenthalt & Visum',
      icon: 'star',
      title: 'Punkte für die Rot-Weiß-Rote Karte (RWR)',
      desc: 'Berechnet Ihre Punkte für die RWR-Karte anhand von Abschluss, Berufserfahrung, Sprache, Alter und Mangelberuf.',
      fields: [
        { key: 'edu', label: 'Höchster Abschluss', type: 'select', options: [['phd', 'Doktorat'], ['master', 'Master'], ['bachelor', 'Bachelor'], ['apprentice', 'Fachkraft / Lehre'], ['school', 'Matura']], value: 'master' },
        { key: 'exp', label: 'Einschlägige Berufserfahrung', type: 'select', options: [['0', 'Weniger als 2 Jahre'], ['2', '2 bis 4 Jahre'], ['5', '5 bis 9 Jahre'], ['10', '10 Jahre und mehr']], value: '5' },
        { key: 'german', label: 'Deutschniveau', type: 'select', options: [['a1', 'A1'], ['a2', 'A2'], ['b1', 'B1'], ['b2', 'B2'], ['c1', 'C1']], value: 'b1' },
        { key: 'english', label: 'Englisch B2 oder besser', type: 'select', options: [['no', 'Nein'], ['yes', 'Ja']], value: 'yes' },
        { key: 'age', label: 'Alter', type: 'select', options: [['1', 'Unter 30'], ['2', '30 bis 35'], ['3', '36 bis 40'], ['4', 'Über 40']], value: '2' },
        { key: 'shortage', label: 'Steht Ihr Beruf auf der Mangelberufsliste?', type: 'select', options: [['no', 'Nein'], ['yes', 'Ja']], value: 'yes' },
        { key: 'austria', label: 'Berufs- oder Studienjahre in Österreich', type: 'select', options: [['no', 'Nein'], ['yes', 'Ja']], value: 'no' }
      ],
      run: function (v) {
        var edu = { phd: 40, master: 35, bachelor: 30, apprentice: 25, school: 20 }[v.edu];
        var exp = { '0': 0, '2': 12, '5': 20, '10': 25 }[v.exp];
        var lang = { a1: 10, a2: 15, b1: 20, b2: 25, c1: 30 }[v.german];
        var age = { '1': 30, '2': 25, '3': 15, '4': 5 }[v.age];
        var total = edu + exp + lang + (v.english === 'yes' ? 10 : 0) + age + (v.shortage === 'yes' ? 30 : 0) + (v.austria === 'yes' ? 10 : 0);
        return {
          rows: [
            ['Abschluss', de(edu)], ['Berufserfahrung', de(exp)], ['Deutsch', de(lang)],
            ['Englisch', de(v.english === 'yes' ? 10 : 0)], ['Alter', de(age)],
            ['Mangelberuf', de(v.shortage === 'yes' ? 30 : 0)], ['Erfahrung in Österreich', de(v.austria === 'yes' ? 10 : 0)]
          ],
          headline: de(total) + ' Punkte',
          verdict: total >= 55 ? 'Über der Mindestgrenze von 55 Punkten – Sie sind für die RWR-Karte qualifiziert.' : 'Unter 55 Punkten; mit besserer Sprache oder höherem Abschluss ausgleichbar.',
          ok: total >= 55,
          note: 'Die Mindestgrenze der RWR-Karte 2026 liegt im Weg „Sonstige Schlüsselkräfte“ bei 55 Punkten; für „Besonders Hochqualifizierte“ sind 70 Punkte nötig.'
        };
      }
    },
    {
      slug: 'graduation-residence',
      path: 'aufenthalt-nach-studium',
      cat: 'Aufenthalt & Visum',
      icon: 'cap',
      title: 'Aufenthalt für Absolventen in Österreich',
      desc: 'Prüft, welcher Aufenthaltsweg nach dem Studium mit Ihrem Abschluss offensteht und welche Frist Sie haben.',
      fields: [
        { key: 'degree', label: 'Abschluss', type: 'select', options: [['bachelor', 'Bachelor'], ['master', 'Master'], ['phd', 'Doktorat']], value: 'master' },
        { key: 'months', label: 'Wie viele Monate seit dem Abschluss?', type: 'number', value: 3, min: 0, max: 36 },
        { key: 'job', label: 'Haben Sie ein Stellenangebot?', type: 'select', options: [['no', 'Nein'], ['yes', 'Ja']], value: 'no' }
      ],
      run: function (v) {
        var paths = [];
        paths.push(v.job === 'yes' ? 'Blaue Karte oder RWR mit Stellenangebot – der schnellste Weg.' : 'Jobseeker-Visum bis zu 12 Monate für die Jobsuche.');
        if (v.degree !== 'bachelor') paths.push('RWR-Karte „Absolvent“ mit 12 Monaten Aufenthalt für die Jobsuche.');
        if (v.months > 12) paths.push('Mehr als 12 Monate vergangen; es muss ein neuer Arbeits- oder Studienweg gewählt werden.');
        return { list: paths, note: 'Der Antrag auf Umstellung des Studienaufenthalts auf Jobsuche muss meist vor Ablauf der Studentenkarte gestellt werden; Verspätung führt zu einer Aufenthaltslücke.' };
      }
    },
    {
      slug: 'residence-deadline',
      path: 'aufenthaltstitel-verlaengern',
      cat: 'Aufenthalt & Visum',
      icon: 'clock',
      title: 'Frist für die Verlängerung des Aufenthaltstitels',
      desc: 'Geben Sie das Ablaufdatum Ihrer Aufenthaltskarte ein und sehen Sie den passenden Zeitpunkt für den Verlängerungsantrag und die verbleibenden Tage.',
      fields: [
        { key: 'expiry', label: 'Ablaufdatum der Aufenthaltskarte', type: 'date', value: '' },
        { key: 'office', label: 'Zuständige Behörde', type: 'select', options: [['ma35', 'MA35 Wien'], ['state', 'Bezirkshauptmannschaft (BH)']], value: 'ma35' }
      ],
      run: function (v) {
        if (!v.expiry) return { note: 'Wählen Sie das Ablaufdatum.' };
        var exp = new Date(v.expiry + 'T12:00:00');
        var now = new Date();
        var left = days(now, exp);
        var start = new Date(exp.getTime() - (v.office === 'ma35' ? 56 : 42) * 86400000);
        return {
          rows: [
            ['Ablauf', deDate(exp)],
            ['Verbleibende Tage', de(left) + ' Tage'],
            ['Bester Antragszeitpunkt', deDate(start)],
            ['Warnung', left < 0 ? 'Karte abgelaufen – sofort handeln' : left < 30 ? 'Weniger als 30 Tage; dringend handeln' : 'Genug Zeit']
          ],
          ok: left >= 30,
          list: ['Verlängerungsformular + biometrisches Foto', 'Einkommens- oder Banknachweis', 'Aktueller Meldezettel', 'Gültige Krankenversicherung', 'Unterlagen zu Änderungen (Job, Heirat, Geburt)'],
          note: 'In Wien werden Verlängerungen ab etwa 8 Wochen vor Ablauf angenommen; in den Bundesländern ab 6 Wochen.'
        };
      }
    },
    {
      slug: 'police-record',
      path: 'strafregisterauszug',
      cat: 'Aufenthalt & Visum',
      icon: 'shield',
      title: 'Strafregisterbescheinigung (Führungszeugnis)',
      desc: 'Berechnet Schritte, Kosten und ungefähre Dauer für die Strafregisterbescheinigung mit einem Zieldatum.',
      fields: [
        { key: 'purpose', label: 'Wofür?', type: 'select', options: [['job', 'Anstellung'], ['residence', 'Aufenthaltsantrag'], ['marriage', 'Heirat'], ['visa', 'Botschaft / Visum']], value: 'residence' },
        { key: 'city', label: 'Stadt', type: 'select', options: [['wien', 'Wien (Magistrat)'], ['other', 'Andere Bundesländer (BH)']], value: 'wien' }
      ],
      run: function (v) {
        var fee = v.city === 'wien' ? 16.8 : 21.0;
        var wait = v.city === 'wien' ? 1 : 3;
        var target = new Date(Date.now() + wait * 86400000);
        return {
          rows: [
            ['Ungefähre Kosten', money(fee)],
            ['Bearbeitungszeit', de(wait) + ' Werktage'],
            ['Ungefähres Fertigstellungsdatum', deDate(target)],
            ['Gültigkeit', v.purpose === 'visa' ? 'Meist 3 Monate' : '90 Tage zur Vorlage']
          ],
          list: ['Lichtbildausweis oder Reisepass', 'Meldezettel (Wohnsitzmeldung)', 'Grund des Antrags (Arbeitgeberschreiben oder Behördenformular)', 'Gebühr vor Ort'],
          note: 'Für Botschaften sind meist amtliche Übersetzung und Apostille nötig; rechnen Sie die Übersetzungszeit separat.'
        };
      }
    },
    {
      slug: 'marriage-divorce',
      path: 'heirat-scheidung',
      cat: 'Aufenthalt & Visum',
      icon: 'heart',
      title: 'Heirat und Scheidung anmelden',
      desc: 'Listet Unterlagen und Schritte für die Anmeldung von Heirat oder Scheidung in Österreich je nach Ihrer Situation.',
      fields: [
        { key: 'kind', label: 'Thema', type: 'select', options: [['marriage', 'Heirat'], ['divorce', 'Scheidung']], value: 'marriage' },
        { key: 'abroad', label: 'Wurde die Urkunde im Iran ausgestellt?', type: 'select', options: [['no', 'Nein'], ['yes', 'Ja']], value: 'yes' }
      ],
      run: function (v) {
        var list = v.kind === 'marriage'
          ? ['Strafregisterbescheinigung für beide Personen', 'Geburtsurkunde mit amtlicher Übersetzung', 'Nachweis des Familienstands (Ledigkeitsbescheinigung)', 'Reisepass und Meldezettel', 'Bei früherer Scheidung: rechtskräftiges Scheidungsurteil']
          : ['Gemeinsamer oder einseitiger Scheidungsantrag', 'Heiratsurkunde', 'Einigung zu Obsorge und Unterhalt (Elternplan)', 'Aufenthalts- und Einkommensnachweis', 'Anwalt für einvernehmliche Scheidung empfohlen'];
        if (v.abroad === 'yes') list.push('Amtliche Übersetzung und Apostille iranischer Urkunden + Bestätigung der Botschaft');
        return { checklist: list, note: 'Iranische Urkunden müssen meist erst bei Justiz bzw. Außenministerium beglaubigt (Apostille) und dann amtlich übersetzt werden.' };
      }
    }
  );
})();

;
/* Otrish-neshin – Rechner auf Deutsch, Teil 2: Steuern & Gehalt, Wohnen & Leben. */
(function () {
  'use strict';
  var T = window.OTR_TOOLS;
  var de = T.de, money = T.money, pct = T.pct, deDate = T.deDate, days = T.days;

  /* Einkommensteuer Österreich 2026 (Stufen) */
  function incomeTax(annual) {
    var b = [[13308, 0], [21617, 0.2], [35836, 0.3], [69166, 0.4], [103072, 0.48], [Infinity, 0.5]];
    var tax = 0, prev = 0;
    for (var i = 0; i < b.length; i++) {
      var top = Math.min(annual, b[i][0]);
      if (top > prev) tax += (top - prev) * b[i][1];
      prev = b[i][0];
      if (annual <= b[i][0]) break;
    }
    return Math.max(0, tax);
  }

  T.list.push(
    /* ---------------- Steuern & Gehalt ---------------- */
    {
      slug: 'brutto-netto',
      path: 'brutto-netto-rechner',
      cat: 'Steuern & Gehalt',
      icon: 'cash',
      title: 'Brutto-Netto-Rechner 2026',
      desc: 'Zieht Sozialversicherung und Steuer vom monatlichen Bruttogehalt ab und zeigt das Netto pro Monat und Jahr (14 Gehälter).',
      fields: [
        { key: 'gross', label: 'Monatliches Bruttogehalt (€)', type: 'number', value: 3600, min: 0, max: 20000, step: 50 },
        { key: 'children', label: 'Kinder unter 18 Jahren', type: 'number', value: 0, min: 0, max: 6 },
        { key: 'pendler', label: 'Pendlerpauschale', type: 'select', options: [['none', 'Keine'], ['small', 'Klein (250 €)'], ['medium', 'Mittel (500 €)'], ['large', 'Groß (750 €)']], value: 'none' }
      ],
      run: function (v) {
        var g = Number(v.gross || 0);
        var sv = Math.min(g, 6450) * 0.1807;
        var taxableMonthly = Math.max(0, g - sv);
        var annual = taxableMonthly * 14;
        var pendler = { none: 0, small: 250, medium: 500, large: 750 }[v.pendler] || 0;
        var bonus = Number(v.children || 0) * 2000;
        var tax = Math.max(0, incomeTax(Math.max(0, annual - pendler)) - bonus);
        var taxMonthly = tax / 14;
        var net = g - sv - taxMonthly;
        return {
          rows: [
            ['Sozialversicherung monatlich', money(sv)],
            ['Steuer monatlich', money(taxMonthly)],
            ['Netto monatlich', money(net)],
            ['Netto 14 Gehälter', money(net * 14)],
            ['Effektiver Steuersatz', pct(annual > 0 ? (tax / annual) * 100 : 0)]
          ],
          headline: money(net),
          verdict: 'Ungefähres Monatsnetto bei 14 Gehältern pro Jahr.',
          ok: true,
          note: 'Näherungsrechnung auf Basis der Steuerstufen 2026 und 18,07 % Sozialversicherung. Der Arbeitnehmeranteil gilt bis 6.450 € pro Monat.'
        };
      }
    },
    {
      slug: 'familienbonus',
      path: 'familienbonus-plus',
      cat: 'Steuern & Gehalt',
      icon: 'family',
      title: 'Familienbonus Plus',
      desc: 'Berechnet den Jahresbetrag und die monatliche Wirkung des Familienbonus Plus für Kinder unter und über 18 Jahren.',
      fields: [
        { key: 'kids', label: 'Kinder unter 18 Jahren', type: 'number', value: 1, min: 0, max: 8 },
        { key: 'adults', label: 'Kinder über 18 Jahre (in Betreuung)', type: 'number', value: 0, min: 0, max: 8 },
        { key: 'share', label: 'Ihr Anteil am Bonus', type: 'select', options: [['100', '100 % (allein)'], ['50', '50 % (zwischen beiden Eltern)']], value: '100' }
      ],
      run: function (v) {
        var raw = Number(v.kids || 0) * 2000 + Number(v.adults || 0) * 700;
        var mine = raw * (Number(v.share) / 100);
        return {
          rows: [
            ['Jahresbonus (gesamt)', money(raw)],
            ['Ihr Anteil pro Jahr', money(mine)],
            ['Wirkung pro Monat', money(mine / 12)],
            ['Wirkung pro Gehalt (14-mal)', money(mine / 14)]
          ],
          headline: money(mine / 12) + ' pro Monat',
          ok: true,
          note: 'Dieser Betrag senkt die Steuer, wird aber nicht bar ausgezahlt; liegt Ihre Steuer darunter, wirkt er nur bis zur Höhe der Steuer.'
        };
      }
    },
    {
      slug: 'freelancer-tax',
      path: 'steuer-freelancer',
      cat: 'Steuern & Gehalt',
      icon: 'briefcase',
      title: 'Steuer für Freelancer und Selbstständige',
      desc: 'Berechnet aus Jahresumsatz und Kosten Gewinn, SVS-Beitrag, ungefähre Steuer und Nettoeinkommen.',
      fields: [
        { key: 'revenue', label: 'Jahresumsatz (€)', type: 'number', value: 48000, min: 0, step: 500 },
        { key: 'costs', label: 'Absetzbare Kosten (€)', type: 'number', value: 8000, min: 0, step: 500 }
      ],
      run: function (v) {
        var profit = Math.max(0, Number(v.revenue || 0) - Number(v.costs || 0));
        var svs = profit * 0.2685;
        var tax = incomeTax(Math.max(0, profit - svs));
        var net = profit - svs - tax;
        return {
          rows: [
            ['Gewinn', money(profit)],
            ['SVS-Beitrag (26,85 %)', money(svs)],
            ['Einkommensteuer', money(tax)],
            ['Netto pro Jahr', money(net)],
            ['Netto pro Monat', money(net / 12)]
          ],
          headline: money(net / 12) + ' pro Monat',
          ok: true,
          note: 'Der SVS-Satz für Selbstständige ist ein Näherungswert und hängt von Beitragsgrundlage und Tätigkeit ab; USt (20 %) wird separat gerechnet.'
        };
      }
    },
    {
      slug: 'property-purchase',
      path: 'immobilienkauf-nebenkosten',
      cat: 'Steuern & Gehalt',
      icon: 'home',
      title: 'Steuern und Nebenkosten beim Immobilienkauf',
      desc: 'Berechnet die Gesamtkosten für Haus oder Wohnung mit Grunderwerbsteuer, Grundbucheintrag, Notar und Maklerprovision.',
      fields: [
        { key: 'price', label: 'Kaufpreis (€)', type: 'number', value: 400000, min: 0, step: 5000 },
        { key: 'broker', label: 'Maklerprovision', type: 'select', options: [['3.6', '3 % + 20 % Steuer'], ['0', 'Ohne Makler']], value: '3.6' }
      ],
      run: function (v) {
        var p = Number(v.price || 0);
        var tax = p * 0.035;
        var land = p * 0.011;
        var notary = Math.max(p * 0.015, 600);
        var broker = p * (Number(v.broker) / 100);
        var extra = tax + land + notary + broker;
        return {
          rows: [
            ['Grunderwerbsteuer (3,5 %)', money(tax)],
            ['Grundbucheintrag (1,1 %)', money(land)],
            ['Notar / Anwalt', money(notary)],
            ['Maklerprovision', money(broker)],
            ['Summe der Nebenkosten', money(extra)],
            ['Gesamtkosten', money(p + extra)]
          ],
          headline: money(extra),
          verdict: 'Rund ' + pct((extra / (p || 1)) * 100) + ' des Kaufpreises.',
          ok: true,
          note: 'Seit 2025 verschiebt das „Bestellerprinzip“ die Provision bei manchen Geschäften auf den Verkäufer; prüfen Sie den Vertrag.'
        };
      }
    },
    {
      slug: 'nova-car',
      path: 'nova-rechner',
      cat: 'Steuern & Gehalt',
      icon: 'car',
      title: 'NoVA – Kfz-Steuer beim Autokauf',
      desc: 'Schätzt die NoVA und die endgültigen Registrierungskosten anhand von Preis, CO₂-Wert und Kraftstoffart.',
      fields: [
        { key: 'price', label: 'Nettopreis des Fahrzeugs (€)', type: 'number', value: 25000, min: 0, step: 500 },
        { key: 'co2', label: 'CO₂ (g/km)', type: 'number', value: 130, min: 0, max: 400 },
        { key: 'fuel', label: 'Kraftstoff', type: 'select', options: [['petrol', 'Benzin'], ['diesel', 'Diesel'], ['hybrid', 'Hybrid'], ['ev', 'Elektro']], value: 'petrol' }
      ],
      run: function (v) {
        var p = Number(v.price || 0);
        var co2 = Number(v.co2 || 0);
        var rate = 0;
        if (v.fuel !== 'ev') {
          var over = Math.max(0, co2 - 115);
          rate = over * (v.fuel === 'diesel' ? 0.2 : 0.15);
          if (v.fuel === 'hybrid') rate *= 0.5;
          rate = Math.min(rate, 60);
        }
        var nova = p * rate / 100;
        return {
          rows: [
            ['Ungefährer NoVA-Satz', pct(rate)],
            ['NoVA-Betrag', money(nova)],
            ['Preis mit NoVA und 20 % USt', money((p + nova) * 1.2)]
          ],
          headline: money(nova),
          ok: true,
          note: 'Elektroautos sind bis zu einer Grenze befreit; die Werte gelten für Neuwagen und die Erstzulassung in Österreich.'
        };
      }
    },
    {
      slug: 'living-compare',
      path: 'lebenshaltungskosten-vergleich',
      cat: 'Steuern & Gehalt',
      icon: 'chart',
      title: 'Lebenshaltungskosten: Wien und Bundesländer',
      desc: 'Vergleicht die monatlichen Lebenshaltungskosten (Miete, Essen, Verkehr, Energie) in mehreren Städten Österreichs.',
      fields: [
        { key: 'size', label: 'Wohnungsgröße (m²)', type: 'number', value: 55, min: 20, max: 200 },
        { key: 'people', label: 'Zahl der Personen', type: 'number', value: 2, min: 1, max: 6 }
      ],
      run: function (v) {
        var size = Number(v.size || 55), people = Number(v.people || 1);
        var cities = [['Wien', 14.5], ['Graz', 13.2], ['Linz', 12.8], ['Salzburg', 16.4], ['Innsbruck', 16.8], ['Klagenfurt', 11.5]];
        var rows = cities.map(function (c) {
          var rent = c[1] * size;
          var food = 320 * people;
          var transit = 51 * people;
          var energy = 130 + size * 0.9;
          return { city: c[0], rent: rent, food: food, transit: transit, energy: energy, total: rent + food + transit + energy };
        });
        return {
          table: rows,
          headline: money(rows[0].total) + ' pro Monat (Wien)',
          ok: true,
          note: 'Die Miete ist ein durchschnittlicher Marktpreis; Gemeindewohnungen und Genossenschaften sind günstiger.'
        };
      }
    },

    /* ---------------- Wohnen & Leben ---------------- */
    {
      slug: 'move-in-cost',
      path: 'einzugskosten',
      cat: 'Wohnen & Leben',
      icon: 'home',
      title: 'Kosten für den Einzug in eine Miete',
      desc: 'Summiert Kaution, Provision, Vorausmiete und erste Umzugskosten, damit Sie wissen, mit welchem Betrag Sie rechnen müssen.',
      fields: [
        { key: 'rent', label: 'Monatsmiete (€)', type: 'number', value: 900, min: 0, step: 50 },
        { key: 'deposit', label: 'Kaution (Anzahl Monatsmieten)', type: 'number', value: 3, min: 1, max: 6 },
        { key: 'broker', label: 'Maklerprovision', type: 'select', options: [['0', 'Keine'], ['1', 'Eine Monatsmiete'], ['2', 'Zwei Monatsmieten']], value: '0' },
        { key: 'furniture', label: 'Umzugskosten (€)', type: 'number', value: 1500, min: 0, step: 100 }
      ],
      run: function (v) {
        var rent = Number(v.rent || 0);
        var dep = rent * Number(v.deposit || 3);
        var br = rent * Number(v.broker || 0) * 1.2;
        var total = rent + dep + br + Number(v.furniture || 0);
        return {
          rows: [
            ['Kaution', money(dep)], ['Provisionskosten (mit Steuer)', money(br)], ['Erste Monatsmiete', money(rent)],
            ['Umzug', money(v.furniture)], ['Nötige Liquidität', money(total)]
          ],
          headline: money(total),
          ok: true,
          note: 'Die Kaution beträgt in Österreich meist drei Bruttomieten und liegt auf einem Treuhandkonto; der Betrag wird zurückgezahlt.'
        };
      }
    },
    {
      slug: 'richtwert-rent',
      path: 'richtwertmiete',
      cat: 'Wohnen & Leben',
      icon: 'key',
      title: 'Zulässige Höchstmiete (Richtwert)',
      desc: 'Berechnet die gesetzliche Höchstmiete einer Altbauwohnung mit Richtwertmietzins, Qualitäts- und Lagezuschlägen.',
      fields: [
        { key: 'state', label: 'Bundesland', type: 'select', options: [['wien', 'Wien (6,67 €/m²)'], ['nw', 'Niederösterreich (6,22)'], ['ooe', 'Oberösterreich (6,65)'], ['stmk', 'Steiermark (8,28)'], ['tirol', 'Tirol (7,98)'], ['salzburg', 'Salzburg (8,95)']], value: 'wien' },
        { key: 'size', label: 'Quadratmeter', type: 'number', value: 60, min: 20, max: 200 },
        { key: 'quality', label: 'Ausstattung (Lift, Balkon, Parkplatz)', type: 'select', options: [['0', 'Einfach'], ['10', 'Mittel (+10 %)'], ['20', 'Hoch (+20 %)']], value: '0' },
        { key: 'location', label: 'Lage', type: 'select', options: [['-10', 'Stadtrand (−10 %)'], ['0', 'Normal'], ['15', 'Zentrum und beste Lage (+15 %)']], value: '0' }
      ],
      run: function (v) {
        var base = { wien: 6.67, nw: 6.22, ooe: 6.65, stmk: 8.28, tirol: 7.98, salzburg: 8.95 }[v.state] || 6.67;
        var size = Number(v.size || 60);
        var factor = 1 + (Number(v.quality || 0) + Number(v.location || 0)) / 100;
        var perM2 = base * factor;
        var rent = perM2 * size;
        return {
          rows: [
            ['Richtwert (Basis)', money(base) + ' / m²'],
            ['Mit Ausstattung und Lage', money(perM2) + ' / m²'],
            ['Höchstmiete netto', money(rent)],
            ['Mit geschätzten Betriebskosten (2,5 €/m²)', money(rent + 2.5 * size)]
          ],
          headline: money(rent),
          ok: true,
          note: 'Gilt für Altbauwohnungen vor 1945 im Vollanwendungsbereich; Neubauten und Genossenschaften folgen anderen Regeln.'
        };
      }
    },
    {
      slug: 'rent-increase',
      path: 'mieterhoehung',
      cat: 'Wohnen & Leben',
      icon: 'chart',
      title: 'Zulässige Mieterhöhung',
      desc: 'Zeigt die zulässige jährliche Erhöhung und die neue Miete je nach Richtwert oder Wertsicherung.',
      fields: [
        { key: 'rent', label: 'Aktuelle Nettomiete (€)', type: 'number', value: 800, min: 0, step: 20 },
        { key: 'type', label: 'Vertragsart', type: 'select', options: [['richtwert', 'Richtwert (Altbau)'], ['kategorie', 'Kategorie / frei'], ['genossenschaft', 'Genossenschaft']], value: 'richtwert' }
      ],
      run: function (v) {
        var rent = Number(v.rent || 0);
        var rate = v.type === 'richtwert' ? 0.05 : v.type === 'genossenschaft' ? 0.04 : 0.03;
        var inc = rent * rate;
        return {
          rows: [
            ['Ungefähre zulässige Erhöhung pro Jahr', money(inc) + ' (' + pct(rate * 100) + ')'],
            ['Neue Miete', money(rent + inc)],
            ['Bei mehr als diesem Betrag', 'Anfechtbar bei der Schlichtungsstelle']
          ],
          headline: money(inc),
          ok: true,
          note: 'Gesetzliche Erhöhungen ändern sich jährlich mit Index und Ministeriumsentscheidung; prüfen Sie das Erhöhungsschreiben mit Datum und Belegen.'
        };
      }
    }
  );
})();

;
/* Otrish-neshin – Rechner auf Deutsch, Teil 3: Arbeit & Versicherung, Deutsch, Mobilität, Vorlagen. */
(function () {
  'use strict';
  var T = window.OTR_TOOLS;
  var de = T.de, money = T.money, pct = T.pct, deDate = T.deDate, days = T.days;

  T.list.push(
    /* ---------------- Arbeit & Versicherung ---------------- */
    {
      slug: 'vacation-pay',
      path: 'urlaubsgeld-weihnachtsgeld',
      cat: 'Arbeit & Versicherung',
      icon: 'gift',
      title: '13. und 14. Gehalt (Urlaubsgeld / Weihnachtsgeld)',
      desc: 'Schätzt die Höhe des 13. und 14. Gehalts anhand der gearbeiteten Monate und des Monatsgehalts.',
      fields: [
        { key: 'monthly', label: 'Monatliches Bruttogehalt (€)', type: 'number', value: 3000, min: 0, step: 50 },
        { key: 'months', label: 'Gearbeitete Monate im Jahr', type: 'number', value: 12, min: 1, max: 12 }
      ],
      run: function (v) {
        var m = Number(v.monthly || 0), months = Number(v.months || 12);
        var share = months / 12;
        var each = m * share;
        var net = each * 0.94;
        return {
          rows: [
            ['13. Gehalt (brutto)', money(each)],
            ['14. Gehalt (brutto)', money(each)],
            ['Summe brutto', money(each * 2)],
            ['Summe netto ungefähr', money(net * 2)]
          ],
          headline: money(each * 2),
          ok: true,
          note: 'Diese beiden Zahlungen sind geringer besteuert (rund 6 %), Sozialversicherung wird aber abgezogen; voller Anspruch nach einem Jahr Arbeit.'
        };
      }
    },
    {
      slug: 'hourly-monthly',
      path: 'stundenlohn-monatsgehalt',
      cat: 'Arbeit & Versicherung',
      icon: 'clock',
      title: 'Stundenlohn und Monatsgehalt umrechnen',
      desc: 'Rechnet Stundenlohn, Wochenstunden sowie Monats- und Jahresgehalt (14 Zahlungen) ineinander um.',
      fields: [
        { key: 'hourly', label: 'Bruttostundenlohn (€)', type: 'number', value: 16, min: 0, step: 0.5 },
        { key: 'hours', label: 'Arbeitsstunden pro Woche', type: 'number', value: 40, min: 1, max: 60 }
      ],
      run: function (v) {
        var hourly = Number(v.hourly || 0), hours = Number(v.hours || 40);
        var monthly = hourly * hours * 4.333;
        return {
          rows: [
            ['Monat (14-mal)', money(monthly)],
            ['Jahr', money(monthly * 14)],
            ['Woche', money(hourly * hours)],
            ['Unter dem Mindestlohn?', hourly < 12.82 ? 'Ja – unter dem Mindestlohn 2026' : 'Nein']
          ],
          headline: money(monthly),
          ok: hourly >= 12.82,
          note: 'Der Mindestlohn 2026 liegt bei rund 12,82 € pro Stunde; Kollektivverträge können höher liegen.'
        };
      }
    },
    {
      slug: 'commute-cost',
      path: 'pendlerkosten',
      cat: 'Arbeit & Versicherung',
      icon: 'route',
      title: 'Pendelkosten und Pendlerpauschale',
      desc: 'Berechnet die monatlichen Fahrtkosten und das Pendlerpauschale anhand der Entfernung.',
      fields: [
        { key: 'km', label: 'Entfernung (einfach, km)', type: 'number', value: 20, min: 1, max: 200 },
        { key: 'mode', label: 'Verkehrsmittel', type: 'select', options: [['car', 'Eigenes Auto'], ['transit', 'Öffentliche Verkehrsmittel']], value: 'car' },
        { key: 'days', label: 'Arbeitstage pro Monat', type: 'number', value: 21, min: 1, max: 31 }
      ],
      run: function (v) {
        var km = Number(v.km || 0), days = Number(v.days || 21);
        var monthlyKm = km * 2 * days;
        var cost = v.mode === 'car' ? monthlyKm * 0.16 : (km > 25 ? 110 : 51);
        var pauschale = km >= 20 ? (km >= 40 ? 1000 : 500) : 0;
        return {
          rows: [
            ['Kilometer pro Monat', de(monthlyKm) + ' km'],
            ['Kosten pro Monat', money(cost)],
            ['Pendlerpauschale pro Jahr (ungefähr)', money(pauschale)],
            ['Monatliche Steuerwirkung', money(pauschale / 12)]
          ],
          headline: money(cost),
          ok: true,
          note: 'Das „große“ Pendlerpauschale hängt von Entfernung und Nutzbarkeit öffentlicher Verkehrsmittel ab und wird in der Steuererklärung geltend gemacht.'
        };
      }
    },
    {
      slug: 'car-insurance',
      path: 'autoversicherung',
      cat: 'Arbeit & Versicherung',
      icon: 'shield',
      title: 'Autoversicherung',
      desc: 'Schätzt die jährliche Kfz-Versicherungsprämie anhand von Motorleistung, unfallfreien Jahren und Stadt.',
      fields: [
        { key: 'kw', label: 'Motorleistung (kW)', type: 'number', value: 90, min: 20, max: 400 },
        { key: 'years', label: 'Unfallfreie Jahre', type: 'number', value: 3, min: 0, max: 20 },
        { key: 'city', label: 'Stadt', type: 'select', options: [['wien', 'Wien'], ['graz', 'Graz'], ['linz', 'Linz'], ['other', 'Kleinstadt']], value: 'wien' }
      ],
      run: function (v) {
        var kw = Number(v.kw || 90), years = Number(v.years || 0);
        var base = { wien: 780, graz: 620, linz: 640, other: 520 }[v.city] || 620;
        var power = kw * 4.2;
        var bonus = Math.min(0.45, years * 0.035);
        var premium = (base + power) * (1 - bonus);
        return {
          rows: [
            ['Ungefähre Jahresprämie', money(premium)],
            ['Pro Monat', money(premium / 12)],
            ['Rabatt für Fahrerfahrung', pct(bonus * 100)],
            ['Hinweis', 'Haftpflicht ist Pflicht; Kasko ist freiwillig']
          ],
          headline: money(premium),
          ok: true,
          note: 'Der echte Preis hängt von Modell, Baujahr, Regionalklasse und Versicherer ab; holen Sie mindestens drei Angebote.'
        };
      }
    },
    {
      slug: 'kita-cost',
      path: 'kindergartenkosten-wien',
      cat: 'Arbeit & Versicherung',
      icon: 'family',
      title: 'Kindergartenkosten in Wien',
      desc: 'Schätzt den monatlichen Elternbeitrag für den Kindergarten anhand von Alter des Kindes, Betreuungsstunden und Haushaltseinkommen.',
      fields: [
        { key: 'age', label: 'Alter des Kindes', type: 'select', options: [['under3', 'Unter 3 Jahre'], ['over3', '3 Jahre und älter']], value: 'over3' },
        { key: 'hours', label: 'Stunden pro Tag', type: 'number', value: 6, min: 4, max: 10 },
        { key: 'income', label: 'Monatliches Haushaltseinkommen (€)', type: 'number', value: 3500, min: 0, step: 100 }
      ],
      run: function (v) {
        var hours = Number(v.hours || 6), income = Number(v.income || 0);
        var freeHours = v.age === 'over3' ? 20 : 0;
        var paid = Math.max(0, hours * 5 - freeHours);
        var base = v.age === 'over3' ? 0 : 4.4 * paid;
        var scale = income > 6000 ? 1.35 : income > 4000 ? 1.15 : 1;
        var monthly = base * scale;
        return {
          rows: [
            ['Kostenlose Stunden pro Woche', de(freeHours) + ' Stunden'],
            ['Kostenpflichtige Stunden pro Woche', de(paid) + ' Stunden'],
            ['Ungefährer Monatsbeitrag', money(monthly)],
            ['Pro Jahr', money(monthly * 12)]
          ],
          headline: money(monthly),
          ok: true,
          note: 'Wien ist für Kinder ab 3 Jahren 20 Stunden pro Woche kostenlos; Essen und Zusatzstunden werden separat gerechnet.'
        };
      }
    },

    /* ---------------- Deutsch ---------------- */
    {
      slug: 'german-level',
      path: 'deutsch-niveau',
      cat: 'Deutsch',
      icon: 'book',
      title: 'Deutschniveau',
      desc: 'Ermittelt mit sechs kurzen Fragen Ihr ungefähres Niveau (A1 bis C1) und welchen Nachweis Sie für den Aufenthalt brauchen.',
      fields: [
        { key: 'q1', label: 'Ich stelle mich und meine Familie vor', type: 'select', options: [['0', 'Nein'], ['1', 'Mit Hilfe'], ['2', 'Leicht']], value: '1' },
        { key: 'q2', label: 'Ich bestelle im Restaurant und beim Einkauf', type: 'select', options: [['0', 'Nein'], ['1', 'Mit Hilfe'], ['2', 'Leicht']], value: '1' },
        { key: 'q3', label: 'Ich verstehe Besprechungen bei der Arbeit', type: 'select', options: [['0', 'Nein'], ['1', 'Teilweise'], ['2', 'Ja']], value: '0' },
        { key: 'q4', label: 'Ich verstehe Nachrichten und Podcasts ohne Untertitel', type: 'select', options: [['0', 'Nein'], ['1', 'Teilweise'], ['2', 'Ja']], value: '0' },
        { key: 'q5', label: 'Ich schreibe Behördenbriefe', type: 'select', options: [['0', 'Nein'], ['1', 'Mit Hilfe'], ['2', 'Leicht']], value: '0' },
        { key: 'q6', label: 'Ich diskutiere über Fachthemen', type: 'select', options: [['0', 'Nein'], ['1', 'Teilweise'], ['2', 'Ja']], value: '0' }
      ],
      run: function (v) {
        var s = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].reduce(function (a, k) { return a + Number(v[k] || 0); }, 0);
        var level = s <= 2 ? 'A1' : s <= 5 ? 'A2' : s <= 8 ? 'B1' : s <= 10 ? 'B2' : 'C1';
        var need = { A1: 'Für den Familiennachzug reicht meist A1.', A2: 'Für die Verlängerung des Aufenthalts und manche Berufe ist A2 nötig.', B1: 'Für Daueraufenthalt und RWR-Karte meist B1.', B2: 'Für die Blaue Karte und Fachberufe ist B2 sicher.', C1: 'Für Pflegeberufe und Rechtsberufe ist C1 nötig.' }[level];
        return {
          rows: [['Ihre Punkte', de(s) + ' von 12'], ['Ungefähres Niveau', level], ['Bedeutung für den Aufenthalt', need]],
          headline: level,
          ok: true,
          note: 'Dies ist ein Selbsttest; für einen offiziellen Nachweis legen Sie eine Prüfung bei ÖIF, ÖSD oder Goethe ab.'
        };
      }
    },
    {
      slug: 'exam-score',
      path: 'oif-pruefung-punkte',
      cat: 'Deutsch',
      icon: 'check',
      title: 'ÖIF-Prüfung: Punkte',
      desc: 'Geben Sie die Punkte der vier Fertigkeiten ein und sehen Sie Bestehen und Gesamtergebnis.',
      fields: [
        { key: 'read', label: 'Lesen (von 25)', type: 'number', value: 18, min: 0, max: 25 },
        { key: 'listen', label: 'Hören (von 25)', type: 'number', value: 18, min: 0, max: 25 },
        { key: 'write', label: 'Schreiben (von 25)', type: 'number', value: 15, min: 0, max: 25 },
        { key: 'speak', label: 'Sprechen (von 25)', type: 'number', value: 16, min: 0, max: 25 }
      ],
      run: function (v) {
        var parts = [['Lesen', Number(v.read || 0)], ['Hören', Number(v.listen || 0)], ['Schreiben', Number(v.write || 0)], ['Sprechen', Number(v.speak || 0)]];
        var total = parts.reduce(function (a, p) { return a + p[1]; }, 0);
        var weak = parts.filter(function (p) { return p[1] < 15; });
        return {
          rows: parts.map(function (p) { return [p[0], de(p[1]) + ' von 25' + (p[1] < 15 ? ' – unter Mindestwert' : '')]; }).concat([['Gesamt', de(total) + ' von 100']]),
          headline: de(total) + ' von 100',
          verdict: total >= 60 && !weak.length ? 'Bestanden – Gesamt- und alle Einzelwerte über der Mindestgrenze.' : 'Nicht bestanden; eine Fertigkeit unter 15 Punkten muss wiederholt werden.',
          ok: total >= 60 && !weak.length,
          note: 'Die Mindestgrenze bei ÖIF liegt meist bei 60 % gesamt und mindestens 15 von 25 in jeder Fertigkeit.'
        };
      }
    },

    /* ---------------- Mobilität ---------------- */
    {
      slug: 'transit-ticket',
      path: 'verkehrsticket',
      cat: 'Mobilität',
      icon: 'bus',
      title: 'Welches Verkehrsticket lohnt sich?',
      desc: 'Findet mit der Zahl der Fahrten pro Woche die günstigste Option aus Einzel-, Wochen-, Monats- und Jahresticket.',
      fields: [
        { key: 'trips', label: 'Fahrten pro Woche', type: 'number', value: 10, min: 1, max: 60 },
        { key: 'zone', label: 'Bereich', type: 'select', options: [['wien', 'Wien (Kernzone)'], ['at', 'Ganz Österreich (Klimaticket)']], value: 'wien' }
      ],
      run: function (v) {
        var trips = Number(v.trips || 0);
        var single = v.zone === 'wien' ? 2.6 : 9;
        var week = v.zone === 'wien' ? 17.1 : 69.9;
        var month = v.zone === 'wien' ? 51 : 179;
        var year = v.zone === 'wien' ? 365 : 1095;
        var opts = [
          ['Einzelticket', trips * 4.33 * single],
          ['Wochenticket', (trips / 5 >= 4 ? 4.33 : 1) * week],
          ['Monatsticket', month],
          ['Jahresticket (monatlich)', year / 12]
        ].sort(function (a, b) { return a[1] - b[1]; });
        return {
          table: opts.map(function (o) { return { city: o[0], rent: o[1], food: 0, transit: 0, energy: 0, total: o[1] }; }),
          headline: opts[0][0] + ' – ' + money(opts[0][1]) + ' pro Monat',
          ok: true,
          note: 'Das Jahresticket für Wien kostet 365 € (1 € pro Tag); das Klimaticket für ganz Österreich 1.095 € pro Jahr.'
        };
      }
    },
    {
      slug: 'license-conversion',
      path: 'fuehrerschein-umtausch',
      cat: 'Mobilität',
      icon: 'car',
      title: 'Iranischen Führerschein umtauschen',
      desc: 'Berechnet die Sechsmonatsfrist für den Führerscheinumtausch ab dem Anmeldedatum und zeigt, ob eine Prüfung nötig ist.',
      fields: [
        { key: 'arrival', label: 'Datum der Wohnsitzmeldung (Meldezettel)', type: 'date', value: '' },
        { key: 'permit', label: 'Aufenthaltstyp', type: 'select', options: [['student', 'Studium'], ['work', 'Arbeit'], ['family', 'Familie'], ['other', 'Sonstiges']], value: 'work' }
      ],
      run: function (v) {
        if (!v.arrival) return { note: 'Wählen Sie das Datum der Wohnsitzmeldung.' };
        var start = new Date(v.arrival + 'T12:00:00');
        var deadline = new Date(start.getTime() + 183 * 86400000);
        var left = days(new Date(), deadline);
        return {
          rows: [
            ['Beginn der Frist', deDate(start)],
            ['Letzter Tag der Frist', deDate(deadline)],
            ['Verbleibende Tage', de(left) + ' Tage'],
            ['Prüfung nötig?', v.permit === 'student' ? 'Ja – Theorie und Praxis' : 'Ja – Theorie und Praxis (Iran steht nicht auf der Ausnahmeliste)']
          ],
          ok: left > 0,
          list: ['Original-Führerschein + amtliche Übersetzung', 'Ärztliches Gutachten', 'Biometrisches Foto', 'Meldezettel', 'Anmeldung in der Fahrschule und Prüfung'],
          note: 'Nach Ablauf der Frist kann der iranische Führerschein nicht mehr umgetauscht werden und Sie müssen die Prüfung von Anfang an ablegen.'
        };
      }
    },

    /* ---------------- Vorlagen & Orientierung ---------------- */
    {
      slug: 'german-letter',
      path: 'brief-generator',
      cat: 'Vorlagen & Orientierung',
      icon: 'book',
      title: 'Deutscher Brief-Generator',
      desc: 'Erstellt einen fertigen deutschen Brief für einen Behördentermin, die Mietkündigung oder eine Wohnungsanfrage, kopierfertig.',
      fields: [
        { key: 'kind', label: 'Briefart', type: 'select', options: [['termin', 'Terminanfrage (Termin)'], ['kuendigung', 'Mietkündigung'], ['wohnung', 'Anfrage für eine Wohnungsbesichtigung']], value: 'termin' },
        { key: 'name', label: 'Vor- und Nachname', type: 'text', value: '' },
        { key: 'address', label: 'Adresse', type: 'text', value: '' },
        { key: 'extra', label: 'Aktenzeichen oder Nummer (optional)', type: 'text', value: '' }
      ],
      run: function (v) {
        var name = v.name || 'Vor- und Nachname';
        var addr = v.address || 'Straße, PLZ Ort';
        var ref = v.extra ? '\nReferenz: ' + v.extra : '';
        var body = {
          termin: 'Sehr geehrte Damen und Herren,\n\nhiermit bitte ich um einen Termin zur Besprechung meines Aufenthaltstitel-Antrags. Ich bin flexibel und kann kurzfristig erscheinen.\n\nMit freundlichen Grüßen',
          kuendigung: 'Sehr geehrte Damen und Herren,\n\nhiermit kündige ich das Mietverhältnis für die Wohnung in ' + addr + ' fristgerecht zum nächstmöglichen Termin. Bitte bestätigen Sie mir die Kündigung und den Übergabetermin schriftlich.\n\nMit freundlichen Grüßen',
          wohnung: 'Sehr geehrte Damen und Herren,\n\nich interessiere mich für die angebotene Wohnung. Ich bin berufstätig, Nichtraucher und kann Gehaltsnachweise sowie eine Bonitätsauskunft vorlegen. Gerne besichtige ich die Wohnung zeitnah.\n\nMit freundlichen Grüßen'
        }[v.kind];
        var text = name + '\n' + addr + ref + '\n\n' + body + '\n' + name;
        return { letter: text, note: 'Tragen Sie Name und Adresse ein; für eine Kündigung wird der Versand per Einschreiben empfohlen.' };
      }
    }
  );
})();

;
/* Otrish-neshin – Rechner auf Deutsch, Teil 4: Orientierung, Aufenthalt, Geld und Alltag. */
(function () {
  'use strict';
  var T = window.OTR_TOOLS;
  var de = T.de, money = T.money, pct = T.pct, deDate = T.deDate, days = T.days;

  T.list.push(
    {
      slug: 'route-check',
      path: 'aufenthaltsweg-finder',
      cat: 'Vorlagen & Orientierung',
      icon: 'star',
      title: 'Welcher Aufenthaltsweg ist für mich offen?',
      desc: 'Schlägt mit fünf Fragen den passenden Weg vor (Blaue Karte, RWR, Studium, Unterhaltsmittel oder Familie).',
      fields: [
        { key: 'degree', label: 'Universitätsabschluss', type: 'select', options: [['yes', 'Ja'], ['no', 'Nein']], value: 'yes' },
        { key: 'job', label: 'Stellenangebot eines österreichischen Arbeitgebers', type: 'select', options: [['yes', 'Ja'], ['no', 'Nein']], value: 'no' },
        { key: 'german', label: 'Deutsch', type: 'select', options: [['b1', 'B1 oder besser'], ['a2', 'A2'], ['a1', 'Weniger als A2']], value: 'a2' },
        { key: 'funds', label: 'Jährliche Unterhaltsmittel (€)', type: 'number', value: 12000, min: 0, step: 1000 },
        { key: 'family', label: 'Haben Sie Ehepartner oder Kind in Österreich?', type: 'select', options: [['yes', 'Ja'], ['no', 'Nein']], value: 'no' }
      ],
      run: function (v) {
        var routes = [];
        if (v.job === 'yes' && v.degree === 'yes') routes.push(['Blaue Karte / RWR mit Stellenangebot', 'Schnellster Weg; braucht Vertrag und bewerteten Abschluss.']);
        if (v.degree === 'yes') routes.push(['RWR-Karte nach Punkten', 'Mit Abschluss und Berufserfahrung; Mindestgrenze 55 Punkte.']);
        if (v.funds >= 12000) routes.push(['Unterhaltsmittel (selbsttragend)', 'Keine Arbeitsberechtigung; geeignet für Pensionisten oder Personen mit eigenem Einkommen.']);
        if (v.family === 'yes') routes.push(['Familiennachzug', 'Braucht Einkommens- und Wohnraumnachweis des Hauptverdieners.']);
        routes.push(['Studium', 'Zulassung + Unterhaltsmittel; danach Umstieg auf Arbeit.']);
        return {
          list: routes.map(function (r) { return r[0] + ' – ' + r[1]; }),
          headline: routes[0][0],
          note: 'Das ist ein erster Vorschlag; der echte Fall hängt von Unterlagen, Vorgeschichte und Entscheidung der Behörde ab.'
        };
      }
    },
    {
      slug: 'permanent-residence',
      path: 'daueraufenthalt-staatsbuergerschaft',
      cat: 'Aufenthalt & Visum',
      icon: 'clock',
      title: 'Daueraufenthalt und Staatsbürgerschaft in Österreich',
      desc: 'Berechnet ab dem Datum des ersten Aufenthaltstitels, wann Sie für Daueraufenthalt-EU und Staatsbürgerschaft in Frage kommen.',
      fields: [
        { key: 'start', label: 'Ausstellungsdatum des ersten Aufenthaltstitels', type: 'date', value: '' },
        { key: 'german', label: 'Deutschniveau', type: 'select', options: [['b1', 'B1 oder besser'], ['a2', 'A2'], ['a1', 'Weniger als A2']], value: 'b1' }
      ],
      run: function (v) {
        if (!v.start) return { note: 'Wählen Sie das Datum des ersten Aufenthaltstitels.' };
        var start = new Date(v.start + 'T12:00:00');
        var now = new Date();
        var years = (now - start) / (365.25 * 86400000);
        var dau = new Date(start.getTime() + 5 * 365.25 * 86400000);
        var cit = new Date(start.getTime() + 10 * 365.25 * 86400000);
        return {
          rows: [
            ['Ihre Aufenthaltsjahre', (Math.round(years * 10) / 10).toLocaleString('de-DE') + ' Jahre'],
            ['Daueraufenthalt möglich ab', deDate(dau) + (years >= 5 ? ' – erreicht' : '')],
            ['Staatsbürgerschaft möglich ab', deDate(cit) + (years >= 10 ? ' – erreicht' : '')],
            ['Sprachnachweis', v.german === 'b1' ? 'B1 vorhanden – ausreichend' : 'Für Daueraufenthalt ist meist B1 nötig']
          ],
          headline: (Math.round(years * 10) / 10).toLocaleString('de-DE') + ' Jahre Aufenthalt',
          ok: true,
          list: ['5 Jahre durchgehender Aufenthalt + B1 + stabiles Einkommen für Daueraufenthalt-EU', '10 Jahre Aufenthalt + Sprach- und Staatsbürgerschaftsprüfung für die Staatsbürgerschaft', 'Strafregister und Verwaltungsübertretungen werden geprüft', 'Für in Österreich geborene Kinder gelten eigene Regeln'],
          note: 'Lange Lücken im Aufenthalt oder zu lange Auslandsaufenthalte verschieben die Zählung der Jahre.'
        };
      }
    },
    {
      slug: 'financial-proof',
      path: 'unterhaltsmittel',
      cat: 'Aufenthalt & Visum',
      icon: 'cash',
      title: 'Unterhaltsmittel berechnen',
      desc: 'Berechnet den Jahresbetrag und das nötige Kontoguthaben für den selbsttragenden Aufenthalt je nach Zahl der Familienmitglieder.',
      fields: [
        { key: 'adults', label: 'Erwachsene', type: 'number', value: 1, min: 1, max: 6 },
        { key: 'kids', label: 'Kinder unter 18 Jahren', type: 'number', value: 0, min: 0, max: 6 }
      ],
      run: function (v) {
        var a = Number(v.adults || 1), k = Number(v.kids || 0);
        var monthly = 1000 + (a - 1) * 500 + k * 250;
        return {
          rows: [
            ['Nötiger Monatsbetrag', money(monthly)],
            ['Jahresbetrag', money(monthly * 12)],
            ['Mindest-Kontostand für den Antrag', money(monthly * 12 * 1.1)],
            ['Pro weitere Person', money(500) + ' Erwachsener / ' + money(250) + ' Kind']
          ],
          headline: money(monthly * 12),
          ok: true,
          note: 'Die Behörde verlangt meist Umsätze oder Guthaben für 12 Monate; den genauen Wert erfragen Sie bei MA35 oder der Botschaft. Die offiziellen Richtsätze 2026 (ASVG) liegen für Alleinstehende bei rund 1.308 € pro Monat.'
        };
      }
    },
    {
      slug: 'migration-budget',
      path: 'migrationsbudget',
      cat: 'Steuern & Gehalt',
      icon: 'chart',
      title: 'Gesamtbudget für die Migration',
      desc: 'Summiert die Kosten des gesamten Wegs – von Übersetzung und Visum bis Flug und erstem Monat in Österreich.',
      fields: [
        { key: 'visa', label: 'Visumtyp', type: 'select', options: [['work', 'Arbeit (150 €)'], ['study', 'Studium (150 €)'], ['family', 'Familie (150 €)'], ['self', 'Selbsterhalt (150 €)']], value: 'work' },
        { key: 'docs', label: 'Zahl der Urkunden für Übersetzung und Apostille', type: 'number', value: 6, min: 0, max: 30 },
        { key: 'flight', label: 'Flug (€)', type: 'number', value: 450, min: 0, step: 50 },
        { key: 'rent', label: 'Miete und Kaution im ersten Monat (€)', type: 'number', value: 2700, min: 0, step: 100 }
      ],
      run: function (v) {
        var visa = 150;
        var docs = Number(v.docs || 0) * 45;
        var flight = Number(v.flight || 0);
        var rent = Number(v.rent || 0);
        var live = 900 + 300;
        var total = visa + docs + flight + rent + live;
        return {
          rows: [
            ['Visum und Botschaftsgebühr', money(visa)],
            ['Beglaubigte Übersetzung und Apostille', money(docs)],
            ['Flug', money(flight)],
            ['Kaution und erste Miete', money(rent)],
            ['Erster Monat zum Leben', money(live)],
            ['Summe', money(total)]
          ],
          headline: money(total),
          ok: true,
          note: 'Die Übersetzung kostet pro Urkunde rund 45 € und Apostille bzw. Beglaubigung wird separat gerechnet; der Flugpreis schwankt.'
        };
      }
    },
    {
      slug: 'overtime-pay',
      path: 'ueberstunden',
      cat: 'Arbeit & Versicherung',
      icon: 'clock',
      title: 'Überstunden',
      desc: 'Berechnet den monatlichen Betrag bei 1,5-fachem Satz oder Überstunden an Feiertagen.',
      fields: [
        { key: 'hourly', label: 'Stundenlohn (€)', type: 'number', value: 16, min: 0, step: 0.5 },
        { key: 'hours', label: 'Überstunden pro Monat', type: 'number', value: 10, min: 0, max: 80 },
        { key: 'rate', label: 'Art der Überstunde', type: 'select', options: [['1.5', 'Normal (1,5-fach)'], ['2', 'Feiertag und Nacht (2-fach)']], value: '1.5' },
        { key: 'taxfree', label: 'Steuerfreistellung 86 € geltend machen (nur 2026)', type: 'select', options: [['1', 'Ja'], ['0', 'Nein']], value: '1' }
      ],
      run: function (v) {
        var h = Number(v.hourly || 0), n = Number(v.hours || 0), r = Number(v.rate || 1.5);
        var gross = h * r * n;
        var free = v.taxfree === '1' ? Math.min(86, gross) : 0;
        var net = (gross - free) * 0.82 + free;
        return {
          rows: [
            ['Bruttobetrag der Überstunden', money(gross)],
            ['Steuerfreier Teil (bis 86 €)', money(free)],
            ['Geschätztes Netto', money(net)],
            ['Satz pro Stunde', money(h * r)]
          ],
          headline: money(gross),
          ok: true,
          note: 'Überstunden werden in Österreich meist mit dem 1,5-fachen und an gesetzlichen Feiertagen mit dem 2-fachen Satz bezahlt; prüfen Sie den Kollektivvertrag.'
        };
      }
    },
    {
      slug: 'grade-convert',
      path: 'notenumrechnung',
      cat: 'Vorlagen & Orientierung',
      icon: 'cap',
      title: 'Notenumrechnung auf die österreichische Skala',
      desc: 'Rechnet den iranischen Notendurchschnitt (von 20) in die österreichische Skala von 1 bis 5 und den entsprechenden Prozentsatz um.',
      fields: [
        { key: 'gpa', label: 'Notendurchschnitt (von 20)', type: 'number', value: 16, min: 0, max: 20, step: 0.25 }
      ],
      run: function (v) {
        var g = Math.max(0, Math.min(20, Number(v.gpa || 0)));
        var p = (g / 20) * 100;
        var at = p >= 90 ? 1 : p >= 80 ? 2 : p >= 70 ? 3 : p >= 60 ? 4 : 5;
        var word = { 1: 'Sehr gut', 2: 'Gut', 3: 'Befriedigend', 4: 'Genügend', 5: 'Nicht genügend' }[at];
        return {
          rows: [['Entsprechender Prozentsatz', p.toLocaleString('de-DE') + ' %'], ['Österreichische Note', at + ' (' + word + ')'], ['Note 14 (von 20)', 'Untere Bestehensgrenze an vielen Universitäten']],
          headline: at + ' / 5',
          ok: at <= 3,
          note: 'Universitäten haben oft eigene offizielle Umrechnungstabellen; dies ist eine Näherung.'
        };
      }
    },
    {
      slug: 'gmbh-cost',
      path: 'gmbh-gruendungskosten',
      cat: 'Steuern & Gehalt',
      icon: 'briefcase',
      title: 'Kosten für die GmbH-Gründung',
      desc: 'Berechnet nötiges Kapital, Bareinlage und Gründungskosten einer GmbH in Österreich.',
      fields: [
        { key: 'capital', label: 'Stammkapital (€)', type: 'number', value: 35000, min: 35000, step: 1000 },
        { key: 'founders', label: 'Zahl der Gründer', type: 'number', value: 1, min: 1, max: 5 }
      ],
      run: function (v) {
        var c = Number(v.capital || 35000);
        var cash = c / 2;
        var notary = 1200 + c * 0.01;
        var court = 60;
        var total = cash + notary + court;
        return {
          rows: [
            ['Mindestkapital', money(c)],
            ['Nötige Bareinlage bei Gründung', money(cash)],
            ['Notar und Beratung', money(notary)],
            ['Gerichtsgebühr', money(court)],
            ['Anfängliche Liquidität', money(total)]
          ],
          headline: money(total),
          ok: true,
          note: 'Das Mindeststammkapital einer GmbH in Österreich beträgt 35.000 €, die Hälfte wird bar eingezahlt; Firmenbuchgebühr, Stempel und Versicherung kommen separat.'
        };
      }
    },
    {
      slug: 'study-cost',
      path: 'studienkosten',
      cat: 'Wohnen & Leben',
      icon: 'cap',
      title: 'Studienkosten in Österreich',
      desc: 'Berechnet Studiengebühr, Miete, Versicherung und Lebensmittel für ein Studienjahr in Österreich je nach Universität und Wohnform.',
      fields: [
        { key: 'uni', label: 'Universitätstyp', type: 'select', options: [['public', 'Öffentlich (727 € pro Semester)'], ['private', 'Privat (9.000 € pro Jahr)']], value: 'public' },
        { key: 'housing', label: 'Wohnform', type: 'select', options: [['dorm', 'Studentenheim'], ['flat', 'WG-Zimmer'], ['alone', 'Eigene Wohnung']], value: 'dorm' },
        { key: 'city', label: 'Stadt', type: 'select', options: [['wien', 'Wien'], ['graz', 'Graz'], ['linz', 'Linz'], ['other', 'Kleinstadt']], value: 'wien' }
      ],
      run: function (v) {
        var tuition = v.uni === 'public' ? 726.72 * 2 : 9000;
        var rentBase = { dorm: 350, flat: 430, alone: 650 }[v.housing] || 400;
        var cityF = { wien: 1, graz: 0.92, linz: 0.9, other: 0.8 }[v.city] || 1;
        var rent = rentBase * cityF * 12;
        var ins = 75.5 * 12;
        var food = 320 * 12;
        var other = 120 * 12;
        var total = tuition + rent + ins + food + other;
        return {
          rows: [
            ['Studiengebühr pro Jahr', money(tuition)],
            ['Miete (12 Monate)', money(rent)],
            ['Studentenversicherung', money(ins)],
            ['Lebensmittel', money(food)],
            ['Sonstiges und Verkehr', money(other)],
            ['Summe pro Jahr', money(total)],
            ['Pro Monat', money(total / 12)]
          ],
          headline: money(total),
          ok: true,
          note: 'EU-Studierende sind von der Gebühr befreit; 727 € pro Semester gilt für Studierende aus anderen Ländern. Studentenheime von ÖAD/ÖJAB sind die günstigste Option.'
        };
      }
    },
    {
      slug: 'health-insurance',
      path: 'krankenversicherung-kosten',
      cat: 'Arbeit & Versicherung',
      icon: 'shield',
      title: 'Kosten der Krankenversicherung',
      desc: 'Berechnet den monatlichen Krankenversicherungsbeitrag für Studierende, Selbstständige oder die Selbstversicherung.',
      fields: [
        { key: 'type', label: 'Versicherungsart', type: 'select', options: [['student', 'Studium (75,5 €)'], ['self', 'Selbstversicherung'], ['family', 'Mitversicherung bei der Familie']], value: 'student' },
        { key: 'income', label: 'Monatliches Einkommen (für Selbstversicherung)', type: 'number', value: 1200, min: 0, step: 50 }
      ],
      run: function (v) {
        var monthly = v.type === 'student' ? 75.5 : v.type === 'family' ? 0 : Math.max(1200, Number(v.income || 0)) * 0.2685;
        return {
          rows: [
            ['Monatsbeitrag', money(monthly)],
            ['Pro Jahr', money(monthly * 12)],
            ['Leistungen', v.type === 'family' ? 'Kostenlos mit dem Hauptversicherten' : 'Behandlung, Spital, Medikamente und Basis-Zahnbehandlung']
          ],
          headline: money(monthly),
          ok: true,
          note: 'Die Selbstversicherung hat 2026 eine Basis von rund 537 €, davon werden 26,85 % bezahlt; den genauen Wert erfragen Sie bei der ÖGK.'
        };
      }
    },
    {
      slug: 'loan-mortgage',
      path: 'kreditrechner',
      cat: 'Wohnen & Leben',
      icon: 'home',
      title: 'Kredit- und Hypothekenrechner',
      desc: 'Berechnet Monatsrate, Gesamtrückzahlung und Zinsen eines Hypothekarkredits anhand von Betrag, Zinssatz und Laufzeit.',
      fields: [
        { key: 'amount', label: 'Kreditbetrag (€)', type: 'number', value: 250000, min: 5000, step: 5000 },
        { key: 'rate', label: 'Jahreszinssatz (%)', type: 'number', value: 4, min: 0.1, max: 15, step: 0.1 },
        { key: 'years', label: 'Laufzeit (Jahre)', type: 'number', value: 25, min: 1, max: 40 }
      ],
      run: function (v) {
        var p = Number(v.amount || 0), r = Number(v.rate || 0) / 100 / 12, n = Number(v.years || 0) * 12;
        var pay = r > 0 ? p * r / (1 - Math.pow(1 + r, -n)) : p / n;
        var total = pay * n;
        return {
          rows: [
            ['Monatsrate', money(pay)],
            ['Gesamtrückzahlung', money(total)],
            ['Zinsen gesamt', money(total - p)],
            ['Zinsanteil am Kredit', pct(((total - p) / (p || 1)) * 100)]
          ],
          headline: money(pay),
          ok: true,
          note: 'Zinssätze in Österreich sind meist variabel oder nur kurz fix; Grundbucheintrag und Kreditversicherung kommen separat.'
        };
      }
    },
    {
      slug: 'vacation-days',
      path: 'urlaubsanspruch',
      cat: 'Arbeit & Versicherung',
      icon: 'gift',
      title: 'Urlaubsanspruch und Resturlaub',
      desc: 'Berechnet den Jahresurlaub nach Arbeitstagen pro Woche und Beschäftigungsdauer und zeigt den Restanspruch.',
      fields: [
        { key: 'week', label: 'Arbeitstage pro Woche', type: 'select', options: [['5', '5 Tage (25 Urlaubstage)'], ['6', '6 Tage (30 Urlaubstage)']], value: '5' },
        { key: 'months', label: 'Gearbeitete Monate im laufenden Jahr', type: 'number', value: 12, min: 1, max: 12 },
        { key: 'used', label: 'Genommene Tage', type: 'number', value: 5, min: 0, max: 40 }
      ],
      run: function (v) {
        var yearly = v.week === '6' ? 30 : 25;
        var ent = yearly * Number(v.months || 12) / 12;
        var left = Math.max(0, ent - Number(v.used || 0));
        return {
          rows: [
            ['Anspruch dieses Jahr', (Math.round(ent * 10) / 10).toLocaleString('de-DE') + ' Tage'],
            ['Genommen', de(v.used) + ' Tage'],
            ['Restanspruch', (Math.round(left * 10) / 10).toLocaleString('de-DE') + ' Tage'],
            ['Gesetzliches Minimum', yearly + ' Arbeitstage pro Jahr']
          ],
          headline: (Math.round(left * 10) / 10).toLocaleString('de-DE') + ' Tage',
          ok: true,
          note: 'Fünf Wochen Urlaub sind in Österreich das gesetzliche Minimum; manche Kollektivverträge geben mehr. Nicht genommener Urlaub ist bis 2 Jahre übertragbar.'
        };
      }
    },
    {
      slug: 'cpi-raise',
      path: 'gehaltsanpassung-inflation',
      cat: 'Arbeit & Versicherung',
      icon: 'chart',
      title: 'Gehaltsanpassung an die Inflation',
      desc: 'Misst die Kaufkraft des aktuellen Gehalts mit den Inflationsraten der letzten Jahre und zeigt das heutige Äquivalent.',
      fields: [
        { key: 'salary', label: 'Monatsnetto bei Beginn (€)', type: 'number', value: 2500, min: 0, step: 50 },
        { key: 'years', label: 'Vor wie vielen Jahren?', type: 'number', value: 3, min: 1, max: 15 },
        { key: 'inflation', label: 'Jährliche Inflation (%)', type: 'number', value: 3.5, min: 0, max: 20, step: 0.1 }
      ],
      run: function (v) {
        var s = Number(v.salary || 0), y = Number(v.years || 1), inf = Number(v.inflation || 0) / 100;
        var needed = s * Math.pow(1 + inf, y);
        return {
          rows: [
            ['Gehalt damals', money(s)],
            ['Heutiges Äquivalent zum Kaufkrafterhalt', money(needed)],
            ['Monatliche Differenz', money(needed - s)],
            ['Nötige Erhöhung in Prozent', pct((needed / (s || 1) - 1) * 100)]
          ],
          headline: money(needed),
          ok: true,
          note: 'Die Inflation in Österreich lag in den letzten Jahren bei rund 3 bis 4 Prozent; für genaue Vergleiche den VPI verwenden.'
        };
      }
    },
    {
      slug: 'car-yearly-cost',
      path: 'autokosten-jaehrlich',
      cat: 'Mobilität',
      icon: 'car',
      title: 'Jährliche Autokosten',
      desc: 'Summiert Benzin, Versicherung, Steuer, Service und Reifen, damit Sie wissen, was ein Auto pro Jahr kostet.',
      fields: [
        { key: 'km', label: 'Kilometer pro Jahr', type: 'number', value: 12000, min: 1000, step: 500 },
        { key: 'cons', label: 'Verbrauch (Liter pro 100 km)', type: 'number', value: 6.5, min: 2, max: 20, step: 0.1 },
        { key: 'price', label: 'Kraftstoffpreis (€/Liter)', type: 'number', value: 1.62, min: 0.5, max: 4, step: 0.01 },
        { key: 'insurance', label: 'Jahresversicherung (€)', type: 'number', value: 900, min: 0, step: 50 }
      ],
      run: function (v) {
        var km = Number(v.km || 0), L = km / 100 * Number(v.cons || 0), fuel = L * Number(v.price || 0);
        var tax = 260, service = 450, tires = 300, park = 240;
        var ins = Number(v.insurance || 0);
        var total = fuel + ins + tax + service + tires + park;
        return {
          rows: [
            ['Kraftstoff (' + de(L) + ' Liter)', money(fuel)],
            ['Versicherung', money(ins)],
            ['Kfz- und Motorsteuer', money(tax)],
            ['Service und Reparatur', money(service)],
            ['Reifen', money(tires)],
            ['Parken', money(park)],
            ['Summe pro Jahr', money(total)],
            ['Kosten pro Kilometer', money(total / (km || 1))]
          ],
          headline: money(total),
          ok: true,
          note: 'Die motorbezogene Versicherungssteuer hängt von der Motorleistung ab; Service- und Parkkosten sind Durchschnittswerte für Wien.'
        };
      }
    }
  );
})();

;
/* Otrish-neshin – Rechner auf Deutsch: Hub-Liste und Rechner-Widget. */
(function () {
  'use strict';

  var R = window.OTR_TOOLS;
  if (!R) return;
  var TOOLS = R.list;
  var bySlug = {};
  TOOLS.forEach(function (t) { bySlug[t.slug] = t; if (t.path) bySlug[t.path] = t; });

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function nf(v) {
    return Number(v).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  }
  function urlFor(t) {
    return '/de/tools/' + encodeURI(t.path || t.slug) + '/';
  }

  /* ---------------- Hub ---------------- */
  function buildHub(host) {
    var state = { cat: 'Alle', q: '' };
    var controls = el('div', 'dt-hub-controls');
    var chips = el('div', 'dt-cats');
    var search = el('div', 'dt-search',
      '<input type="search" placeholder="Suchen: z. B. Aufenthalt, Steuer, Versicherung …" aria-label="Rechner suchen">');
    var count = el('div', 'dt-count');
    var grid = el('div', 'dt-groups');
    controls.append(chips, search, count);
    host.append(controls, grid);

    function renderChips() {
      chips.innerHTML = '';
      ['Alle'].concat(R.cats).forEach(function (c) {
        var b = el('button', 'dt-cat', esc(c));
        b.type = 'button';
        b.setAttribute('aria-pressed', state.cat === c ? 'true' : 'false');
        b.addEventListener('click', function () { state.cat = c; renderChips(); renderCards(); });
        chips.appendChild(b);
      });
    }

    function cardFor(t) {
      var a = el('a', 'dt-card');
      a.href = urlFor(t);
      a.setAttribute('data-cat', t.cat);
      a.innerHTML =
        '<span class="dt-chip">' + esc(t.cat) + '</span>' +
        '<h3>' + esc(t.title) + '</h3><p>' + esc(t.desc) + '</p>' +
        '<b>Zum Rechner →</b>';
      return a;
    }

    function renderCards() {
      var q = state.q.trim().toLowerCase();
      var list = TOOLS.filter(function (t) {
        var okCat = state.cat === 'Alle' || t.cat === state.cat;
        var okQ = !q || (t.title + ' ' + t.desc + ' ' + t.cat).toLowerCase().indexOf(q) > -1;
        return okCat && okQ;
      });
      count.textContent = list.length.toLocaleString('de-DE') + ' Rechner verfügbar';
      grid.innerHTML = '';
      if (!list.length) {
        grid.innerHTML = '<p style="color:#5b6a70;font-size:14px">Kein Rechner für diesen Suchbegriff gefunden.</p>';
        return;
      }
      var cats = state.cat === 'Alle' ? R.cats.filter(function (c) {
        return list.some(function (t) { return t.cat === c; });
      }) : [state.cat];
      cats.forEach(function (cat) {
        var items = list.filter(function (t) { return t.cat === cat; });
        if (!items.length) return;
        var sec = el('section', 'dt-group');
        sec.appendChild(el('div', 'dt-group-head', '<h2>' + esc(cat) + '</h2><span>' +
          items.length.toLocaleString('de-DE') + ' Rechner</span>'));
        var row = el('div', 'dt-grid');
        items.forEach(function (t) { row.appendChild(cardFor(t)); });
        sec.appendChild(row);
        grid.appendChild(sec);
      });
    }

    search.querySelector('input').addEventListener('input', function (e) {
      state.q = e.target.value;
      renderCards();
    });
    renderChips();
    renderCards();
    var fb = document.getElementById('dt-tools-fallback');
    if (fb) fb.remove();
  }

  /* ---------------- Einzelner Rechner ---------------- */
  function buildTool(host, slug) {
    var tool = bySlug[slug];
    if (!tool) { host.textContent = 'Rechner nicht gefunden.'; return; }

    var storeKey = 'otr-de-tool-' + slug;
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch (e) { saved = {}; }

    var form = el('div', 'dt-fields');
    var out = el('div', 'dt-out');
    var values = {};

    tool.fields.forEach(function (f) {
      var wrap = el('div', 'dt-field');
      var id = 'f-' + f.key;
      var label = '<label for="' + id + '">' + esc(f.label) + '</label>';
      var input;
      if (f.type === 'select') {
        input = document.createElement('select');
        f.options.forEach(function (o) {
          var op = document.createElement('option');
          op.value = o[0]; op.textContent = o[1];
          input.appendChild(op);
        });
        input.value = f.value;
      } else {
        input = document.createElement('input');
        input.type = f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text';
        if (f.min != null) input.min = f.min;
        if (f.max != null) input.max = f.max;
        if (f.step != null) input.step = f.step;
        if (f.type === 'number') input.setAttribute('inputmode', 'decimal');
        input.value = f.value == null ? '' : f.value;
      }
      input.id = id;
      values[f.key] = input.value;
      input.addEventListener('input', function () { values[f.key] = input.value; compute(); });
      input.addEventListener('change', function () { values[f.key] = input.value; compute(); });
      wrap.innerHTML = label;
      wrap.appendChild(input);
      form.appendChild(wrap);
    });

    function saveChecks() {
      try { localStorage.setItem(storeKey, JSON.stringify(saved)); } catch (e) {}
    }

    function compute() {
      var res = {};
      try { res = tool.run(values) || {}; } catch (e) { res = { note: 'Die Berechnung ist mit diesen Angaben nicht möglich.' }; }
      out.innerHTML = '';

      if (res.headline) {
        out.appendChild(el('div', 'dt-out__head', '<b>' + esc(res.headline) + '</b>' +
          (res.verdict ? '<span>' + esc(res.verdict) + '</span>' : '')));
      } else if (res.verdict) {
        out.appendChild(el('div', 'dt-verdict ' + (res.ok ? '' : 'dt-verdict--no'), esc(res.verdict)));
      }

      if (res.rows && res.rows.length) {
        var rows = el('div', 'dt-rows');
        res.rows.forEach(function (r) {
          rows.appendChild(el('div', 'dt-row', '<span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b>'));
        });
        out.appendChild(rows);
      }

      if (res.table && res.table.length) {
        var t = el('table', 'dt-table');
        t.innerHTML = '<thead><tr><th>Option</th><th>Kosten pro Monat (€)</th></tr></thead><tbody>' +
          res.table.map(function (r) {
            return '<tr><td>' + esc(r.city) + '</td><td>' + nf(Math.round(r.total)) + '</td></tr>';
          }).join('') + '</tbody>';
        out.appendChild(t);
      }

      if (res.list && res.list.length) {
        var ul = el('ul', 'dt-list');
        res.list.forEach(function (x) { ul.appendChild(el('li', null, esc(x))); });
        out.appendChild(ul);
      }

      if (res.checklist && res.checklist.length) {
        var done = res.checklist.filter(function (x) { return saved[x]; }).length;
        out.appendChild(el('div', 'dt-count', done.toLocaleString('de-DE') + ' von ' +
          res.checklist.length.toLocaleString('de-DE') + ' erledigt'));
        out.appendChild(el('div', 'dt-progress', '<i style="width:' +
          Math.round((done / res.checklist.length) * 100) + '%"></i>'));
        var box = el('div');
        res.checklist.forEach(function (x) {
          var row = el('label', 'dt-check');
          var cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !!saved[x];
          var sp = el('span', saved[x] ? 'done' : '', esc(x));
          cb.addEventListener('change', function () {
            if (cb.checked) saved[x] = 1; else delete saved[x];
            sp.className = cb.checked ? 'done' : '';
            saveChecks();
            compute();
          });
          row.appendChild(cb); row.appendChild(sp);
          box.appendChild(row);
        });
        out.appendChild(box);
        var toolsBar = el('div', 'dt-copy');
        var pr = el('button', null, 'Liste drucken');
        pr.type = 'button';
        pr.addEventListener('click', function () { window.print(); });
        toolsBar.appendChild(pr);
        out.appendChild(toolsBar);
      }

      if (res.letter) {
        var ta = document.createElement('textarea');
        ta.rows = 12; ta.value = res.letter; ta.readOnly = true;
        ta.className = 'dt-letter';
        ta.setAttribute('aria-label', 'Fertiger Brieftext');
        out.appendChild(ta);
        var bar2 = el('div', 'dt-copy');
        var cp = el('button', null, 'Text kopieren');
        cp.type = 'button';
        cp.addEventListener('click', function () {
          ta.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(ta.value).then(function () { cp.textContent = 'Kopiert ✓'; }, function () {});
          }
          if (ok) cp.textContent = 'Kopiert ✓';
        });
        bar2.appendChild(cp);
        out.appendChild(bar2);
      }

      if (res.note) out.appendChild(el('div', 'dt-note', esc(res.note)));
      if (res.warn) out.appendChild(el('div', 'dt-warn', esc(res.warn)));
    }

    host.appendChild(form);
    host.appendChild(out);
    compute();

    var links = document.getElementById('otr-links');
    if (links) {
      links.innerHTML = '<a href="/de/tools/">Alle 38 Rechner</a>' +
        '<a href="/de/leistungen/">Leistungen auf Deutsch</a>';
    }
  }

  function boot() {
    var hub = document.getElementById('otr-hub');
    if (hub) buildHub(hub);
    var tool = document.getElementById('otr-tool');
    if (tool) buildTool(tool, tool.getAttribute('data-slug'));
    var num = document.getElementById('otr-count-all');
    if (num) num.textContent = TOOLS.length.toLocaleString('de-DE');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

