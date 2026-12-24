// Meine Reise (W63): zeigt daten/reise.json. Texte kommen nur als Text auf die
// Seite, nie als HTML. Woher eine Zahl stammt, ist der Seite egal: Downloads und
// Umsatz können später aus den Stores kommen, ohne dass sich hier etwas ändert.
(function () {
  "use strict";
  var NAMEN = {
    apps: ["Apps", "App"], spiele: ["Spiele", "Spiel"], issues: ["Erledigte Issues", "Erledigtes Issue"],
    versionen: ["Versionen", "Version"], sessions: ["App-Sessions", "App-Session"],
    stunden: ["Stunden", "Stunde"], tokens: ["Tokens", "Token"], downloads: ["Downloads", "Download"], umsatz: ["Umsatz", "Umsatz"],
    kosten: ["Kosten", "Kosten"]
  };
  var ARTEN = { claude: "Claude", entwicklerkonten: "Entwicklerkonten", geraete: "Geräte", domains: "Domains" };
  var GELD = { umsatz: true, kosten: true };
  var KANAELE = { test: "Test", store: "Stores" };
  var TESTPHASE = "Testphase, nur iPhone";
  var FEHLT = "nicht eingetragen";

  function el(name, klasse, text) {
    var e = document.createElement(name);
    if (klasse) e.className = klasse;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function id(name) { return document.getElementById(name); }
  function format(optionen) { return new Intl.NumberFormat("de-DE", optionen); }
  var ganz = format({ maximumFractionDigits: 1 });
  var euro = format({ style: "currency", currency: "EUR" });
  var euroGanz = format({ style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  var kurz = format({ notation: "compact", maximumFractionDigits: 1 });
  var dollar = format({ style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });

  function wertText(zahl, wert) {
    if (zahl === "tokens") return kurz.format(wert);
    if (GELD[zahl]) return (wert % 100 ? euro : euroGanz).format(wert / 100);
    // Eine Schätzung auf die Kommastelle genau wäre zu viel versprochen.
    return ganz.format(zahl === "stunden" ? Math.round(wert) : wert);
  }
  function tag(text) {
    var t = text.split("-");
    return t[2] + "." + t[1] + "." + t[0];
  }
  function monatName(monat, kurz) {
    var t = monat.split("-");
    return new Date(Number(t[0]), Number(t[1]) - 1, 1)
      .toLocaleDateString("de-DE", { month: kurz ? "short" : "long", year: "numeric" });
  }
  function anteilText(anteil) {
    if (anteil <= 0) return "0 %";
    if (anteil >= 1) return "100 %";
    if (anteil < 0.001) return "unter 0,1 %";
    // Abrunden: 100 % steht erst da, wenn das Ziel erreicht ist.
    var p = anteil * 100;
    return ganz.format(p < 10 ? Math.floor(p * 10) / 10 : Math.floor(p)) + " %";
  }

  // Eine Säule: Wert oben, Füllung bis zum nächsten Ziel, darunter Name und Anteil.
  function saeule(liste, zahl, name, wert, stufe, zusatz, belohnung) {
    var li = el("li");
    li.append(el("span", "wert", wert === null ? "–" : wertText(zahl, wert)));
    var bahn = el("div", "saeule");
    bahn.setAttribute("aria-hidden", "true");
    var fuellung = el("span");
    fuellung.style.height = wert ? "max(3px, " + wert / stufe * 100 + "%)" : "0";
    bahn.append(fuellung);
    li.append(bahn, el("span", "name", name));
    li.append(el("span", "leise", wert === null ? FEHLT
      : anteilText(wert / stufe) + " von " + wertText(zahl, stufe)));
    if (belohnung) li.append(el("span", "", "🎁 " + belohnung));
    zusatz.forEach(function (text) { li.append(el("span", "leise", text)); });
    liste.append(li);
  }

  function kachel(liste, ebene, titel, wert, zusatz, reihen) {
    var k = el("div", "kachel");
    k.append(el(ebene, "", titel), el("p", "wert", wert));
    if (zusatz) k.append(el("p", "hinweis", zusatz));
    var ul = el("ul");
    reihen.forEach(function (r) {
      var li = el("li");
      li.append(el("span", "", r[0]), el("span", "leise", r[1]));
      ul.append(li);
    });
    if (reihen.length) k.append(ul);
    liste.append(k);
  }

  function apps(d) {
    var alle = d.projekte.filter(function (p) { return p.stand; });
    var fertig = alle.filter(function (p) { return p.stand === "store"; });
    var offen = alle.filter(function (p) { return p.stand !== "store"; });
    function art(p) { return p.art === "spiel" ? "Spiel" : "App"; }
    kachel(id("apps"), "h3", "In den App Stores", ganz.format(fertig.length),
      fertig.length ? (d.beispiel ? "Beispiel" : "") : "Noch keine. Das kommt.",
      fertig.map(function (p) { return [p.name, art(p) + " · seit " + tag(p.store_seit)]; }));
    kachel(id("apps"), "h3", "In Entwicklung", ganz.format(offen.length), "",
      offen.map(function (p) {
        return [p.name, art(p) + " · " + (p.stand === "test" ? "bei Testern" : "in Arbeit")];
      }));
  }

  function zahlen(d, monat) {
    function von(z) { return monat ? z.monate[monat] : z.gesamt; }
    id("erklaerung").textContent = monat
      ? "Die Säulen zeigen, was " + monatName(monat) + " zum nächsten Ziel beigetragen hat."
      : "Jede Säule wächst bis zum nächsten Ziel. Ist es geschafft, zählt das nächstgrößere.";
    var liste = id("zahlen");
    liste.replaceChildren();
    ["downloads", "umsatz", "kosten"].forEach(function (k) {
      var z = d.zahlen[k];
      var wert = von(z);
      var zusatz = [];
      if (k === "downloads") Object.keys(KANAELE).forEach(function (a) {
        var w = von(d.downloads_arten[a]);
        zusatz.push(KANAELE[a] + ": " + (w === null ? "–" : wertText(k, w)));
      });
      if (d.beispiel && wert !== null) zusatz.push("Beispiel");
      var ziel = d.ziele.filter(function (g) { return g.zahl === k && g.ziel === z.stufe; })[0];
      saeule(liste, k, NAMEN[k][0], wert, z.stufe, zusatz, ziel && ziel.belohnung);
    });
    var arten = id("kosten");
    arten.replaceChildren();
    var kosten = von(d.zahlen.kosten);
    kachel(arten, "h3", "Kosten nach Art", kosten === null ? FEHLT : wertText("kosten", kosten),
      d.beispiel && kosten !== null ? "Beispiel" : "",
      Object.keys(ARTEN).map(function (a) { return [ARTEN[a], von(d.kosten_arten[a])]; })
        .sort(function (x, y) { return (y[1] || 0) - (x[1] || 0); })
        .map(function (r) { return [r[0], r[1] === null ? FEHLT : wertText("kosten", r[1])]; }));
    var kacheln = id("kacheln");
    kacheln.replaceChildren();
    ["issues", "versionen", "sessions", "stunden", "tokens"].forEach(function (k) {
      var z = d.zahlen[k];
      var wert = von(z);
      var zusatz = [];
      if (k === "sessions") zusatz.push(TESTPHASE);
      if (z.geschaetzt) zusatz.push("geschätzt");
      if (z.seit && (!monat || z.seit.slice(0, 7) === monat)) zusatz.push("seit " + tag(z.seit));
      if (k === "sessions" && !monat && d.sessions_ohne_monat) {
        zusatz.push("davon " + ganz.format(d.sessions_ohne_monat) + " keinem Monat zugeordnet");
      }
      if (k === "tokens" && wert) {
        zusatz.push(wertText(k, von(d.tokens_geschrieben)) + " davon von Claude geschrieben",
          "Gegenwert nach API-Preisen rund " + dollar.format(von(d.tokens_wert) / 100) + " (geschätzt)");
      }
      var reihen = d.projekte.map(function (p) { return [p.name, von(p.zahlen[k])]; })
        .filter(function (r) { return r[1]; })
        .sort(function (x, y) { return y[1] - x[1]; })
        .map(function (r) { return [r[0], wertText(k, r[1])]; });
      kachel(kacheln, "h4", NAMEN[k][0], wert === null ? "keine Daten" : wertText(k, wert),
        wert === null ? "" : zusatz.join(" · "), reihen);
    });
  }

  function monatsTabelle(d) {
    var kopf = el("tr");
    ["", "Gesamt"].concat(d.monate.slice().reverse().map(function (m) { return monatName(m, true); }))
      .forEach(function (text) {
        var th = el(text ? "th" : "td", "", text);
        if (text) th.scope = "col";
        kopf.append(th);
      });
    id("monate").tHead.append(kopf);
    function reihe(name, zahl, z) {
      var tr = el("tr");
      var th = el("th", "", name);
      th.scope = "row";
      tr.append(th);
      [z.gesamt].concat(d.monate.slice().reverse().map(function (m) { return z.monate[m]; }))
        .forEach(function (w) { tr.append(el("td", w === null ? "fehlt" : "", w === null ? "–" : wertText(zahl, w))); });
      id("monate").tBodies[0].append(tr);
    }
    Object.keys(NAMEN).forEach(function (k) {
      reihe(NAMEN[k][0] + (d.zahlen[k].geschaetzt ? " (geschätzt)" : k === "sessions" ? " (" + TESTPHASE + ")" : ""), k, d.zahlen[k]);
    });
    reihe("Downloads im Test", "downloads", d.downloads_arten.test);
    reihe("Downloads App Stores", "downloads", d.downloads_arten.store);
    Object.keys(ARTEN).forEach(function (a) { reihe("Kosten " + ARTEN[a], "kosten", d.kosten_arten[a]); });
  }

  function ziele(d) {
    var liste = id("ziele");
    if (!d.ziele.length) {
      liste.replaceWith(el("p", "hinweis", "Noch keine eigenen Ziele eingetragen. Bis dahin gelten die Stufen 100, 1.000, 10.000 …"));
      return;
    }
    d.ziele.forEach(function (z) {
      var li = el("li");
      var text = el("div");
      var name = GELD[z.zahl] ? NAMEN[z.zahl][0] : NAMEN[z.zahl][z.ziel === 1 ? 1 : 0];
      text.append(el("strong", "", wertText(z.zahl, z.ziel) + " " + name));
      if (z.belohnung) text.append(el("span", "", "🎁 " + z.belohnung));
      text.append(el("span", "leise", z.erreicht ? "Erreicht am " + tag(z.erreicht)
        : z.ziel === d.zahlen[z.zahl].stufe ? "Als Nächstes dran" : "Kommt danach"));
      li.append(el("span", "zeichen", z.erreicht ? "✓" : "○"), text);
      liste.append(li);
    });
  }

  function meilensteine(d) {
    var liste = id("meilensteine");
    if (!d.meilensteine.length) {
      liste.replaceWith(el("p", "hinweis", "Noch keine Meilensteine eingetragen."));
      return;
    }
    d.meilensteine.slice().reverse().forEach(function (m) {
      var li = el("li");
      var zeit = el("time", "", tag(m.datum));
      zeit.dateTime = m.datum;
      li.append(zeit, el("span", "", m.text));
      liste.append(li);
    });
  }

  function zaehlung(d) {
    var seit = d.zahlen.stunden.seit;
    [
      "Erledigte Issues und Versionen kommen von GitHub. Mehrere Builds derselben Version zählen einmal.",
      "App-Sessions zählen, wie oft Tester eine App auf dem iPhone geöffnet haben, laut TestFlight. Apple nennt nur Summen, darum wird der Zuwachs täglich festgehalten. Was sich keinem Monat sicher zuordnen lässt, zählt nur in der Gesamtzahl.",
      "Stunden sind geschätzt: Zeit, in der ich oder Claude etwas getan haben. Pausen ab 15 Minuten zählen nicht. Arbeit an zwei Apps gleichzeitig zählt bei jeder App, in der Gesamtzahl aber nur einmal.",
      "„Übergreifend“ ist Arbeit, die keiner einzelnen App zugeordnet ist.",
      seit ? "Stunden und Tokens gibt es seit dem " + tag(seit) + ". Was davor war, fehlt." : "Für Stunden und Tokens gibt es noch keine Daten.",
      "Tokens sind Textstücke, die Claude liest oder schreibt. Fast alle sind wiederholtes Lesen aus dem Zwischenspeicher. Der Gegenwert nach API-Preisen ist eine Schätzung: Bezahlt habe ich das Abo, und das steht bei den Kosten.",
      "Downloads zählen Testversionen und App Stores zusammen. Bei TestFlight zählen Personen: Wer ein Update lädt, zählt nicht noch einmal.",
      "Nächstes Ziel ist das kleinste offene eigene Ziel, sonst die nächste Stufe: 100, 1.000, 10.000 … Bei Kosten ist die Stufe nur der Maßstab.",
      "Umsatz, Kosten und die übrigen Downloads trage ich von Hand ein. Was fehlt, steht als „" + FEHLT + "“ oder „–“ da und wird nicht geschätzt."
    ].forEach(function (text) { id("zaehlung").append(el("li", "", text)); });
  }

  fetch("daten/reise.json", { cache: "no-cache" })
    .then(function (antwort) {
      if (!antwort.ok) throw new Error(String(antwort.status));
      return antwort.json();
    })
    .then(function (d) {
      var wahl = id("monat");
      wahl.append(new Option("Gesamt", ""));
      d.monate.slice().reverse().forEach(function (m) { wahl.append(new Option(monatName(m), m)); });
      wahl.addEventListener("change", function () { zahlen(d, wahl.value); });
      apps(d);
      zahlen(d, "");
      monatsTabelle(d);
      ziele(d);
      meilensteine(d);
      zaehlung(d);
      id("beispiel").hidden = !d.beispiel;
      id("stand").textContent = "Stand " + tag(d.stand);
      id("inhalt").hidden = false;
    })
    .catch(function () {
      id("stand").textContent = "Die Zahlen lassen sich gerade nicht laden. Bitte später noch einmal versuchen.";
    });
})();
