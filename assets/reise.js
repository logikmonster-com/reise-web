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

  // Maße in rem, damit alles mit der Schriftgröße mitwächst. HOCH = --saeule-hoehe.
  var HOCH = 12, ZEILE = 1.15, HOECHSTENS = 5;

  // Wo die Beschriftungen stehen, von unten: jede möglichst auf der Höhe ihres
  // Strichs, aber mindestens eine Zeile über der vorigen und unter dem Platz für
  // „danach …“. Mehr als HOECHSTENS passen nicht: Die kleinsten werden eine.
  function beschriftungen(geschafft, stufe) {
    var hoehen = geschafft.map(function (w) { return w / stufe * HOCH; });
    var mehr = geschafft.length > HOECHSTENS ? geschafft.length - HOECHSTENS + 1 : 0;
    var aus = hoehen.slice(mehr ? mehr - 1 : 0).map(function (h, i) {
      return { strich: h, mitte: h, wert: geschafft[i + (mehr ? mehr - 1 : 0)], mehr: i ? 0 : mehr };
    });
    aus.forEach(function (a, i) { a.mitte = Math.max(a.mitte, i ? aus[i - 1].mitte + ZEILE : ZEILE / 2); });
    for (var i = aus.length - 1, oben = HOCH - 2.5 * ZEILE; i >= 0; i--, oben -= ZEILE) {
      aus[i].mitte = Math.min(aus[i].mitte, oben);
      oben = aus[i].mitte;
    }
    return { hoehen: hoehen, texte: aus };
  }

  function svg(name, werte) {
    var e = document.createElementNS(document.querySelector("svg").namespaceURI, name);
    Object.keys(werte).forEach(function (k) { e.setAttribute(k, werte[k]); });
    return e;
  }

  // Striche rechts an der Säule: geschaffte Ziele auf ihrer Höhe, oben das übernächste.
  function striche(messung, zahl, z) {
    var b = beschriftungen(z.geschafft, z.stufe);
    var bild = svg("svg", { "class": "striche", viewBox: "0 0 1.5 " + HOCH });
    function linie(klasse, d) { bild.append(svg("path", { "class": klasse, d: d })); }
    function text(mitte, inhalt) {
      var t = el("span", "strichtext", inhalt);
      t.style.top = HOCH - mitte - ZEILE / 2 + "rem";
      messung.append(t);
    }
    b.hoehen.forEach(function (h) { linie("innen", "M0 " + (HOCH - h) + "h.6"); });
    b.texte.forEach(function (a) {
      linie("aussen", "M.6 " + (HOCH - a.strich) + "h.2L1.2 " + (HOCH - a.mitte) + "h.3");
      text(a.mitte, a.mehr ? "+ " + a.mehr + " kleinere" : wertText(zahl, a.wert));
    });
    linie("aussen", "M.6 0h.9");
    messung.append(bild);
    text(HOCH, "danach " + wertText(zahl, z.danach));
  }

  // Eine Säule: Wert oben, Füllung bis zum nächsten Ziel, darunter Name und Anteil.
  function saeule(liste, zahl, wert, z, gesamt, zusatz, belohnung) {
    var li = el("li");
    li.append(el("span", "wert", wert === null ? "–" : wertText(zahl, wert)));
    var messung = el("div", "messung");
    messung.setAttribute("aria-hidden", "true");
    var bahn = el("div", "saeule");
    var fuellung = el("span");
    fuellung.style.height = wert ? "max(3px, " + wert / z.stufe * 100 + "%)" : "0";
    bahn.append(fuellung);
    messung.append(bahn);
    if (gesamt) striche(messung, zahl, z);
    li.append(messung, el("span", "name", NAMEN[zahl][0]));
    li.append(el("span", "leise", wert === null ? (zahl === "sessions" ? "keine Daten" : FEHLT)
      : anteilText(wert / z.stufe) + " von " + wertText(zahl, z.stufe)));
    if (gesamt) {
      li.append(el("span", "nur-vorlesen", (z.geschafft.length ? "Geschafft: "
        + z.geschafft.map(function (w) { return wertText(zahl, w); }).join(", ") + ". " : "")
        + "Danach " + wertText(zahl, z.danach) + "."));
    }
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
      : "Jede Säule wächst bis zum nächsten Ziel. Ist es geschafft, zählt das nächstgrößere. "
        + "Die Striche zeigen, was schon geschafft ist, und oben, was danach kommt.";
    var liste = id("zahlen");
    liste.replaceChildren();
    ["downloads", "umsatz", "kosten", "sessions"].forEach(function (k) {
      var z = d.zahlen[k];
      var wert = von(z);
      var zusatz = [];
      if (k === "downloads") Object.keys(KANAELE).forEach(function (a) {
        var w = von(d.downloads_arten[a]);
        zusatz.push(KANAELE[a] + ": " + (w === null ? "–" : wertText(k, w)));
      });
      if (k === "sessions") zusatz.push(TESTPHASE);
      else if (d.beispiel && wert !== null) zusatz.push("Beispiel");
      var ziel = d.ziele.filter(function (g) { return g.zahl === k && g.ziel === z.stufe; })[0];
      saeule(liste, k, wert, z, !monat, zusatz, ziel && ziel.belohnung);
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

  // Zeitstrahl: je Tag mit Meilensteinen ein Punkt genau an seinem Tag. Die Texte
  // klappen auf, mit der Maus, durch Tippen oder mit der Tastatur. Einer ist immer
  // offen, am Anfang der neueste: So sieht man auch ohne Maus, was dahintersteckt.
  function meilensteine(d) {
    if (!d.meilensteine.length) {
      id("blaettern").hidden = true;
      id("zeitstrahl").replaceWith(el("p", "hinweis", "Noch keine Meilensteine eingetragen."));
      return;
    }
    var rahmen = id("strahl"), bahn = id("bahn"), liste = id("meilensteine");
    var zurueck = id("zurueck"), weiter = id("weiter"), name = id("strahl-monat");
    var letzter = d.meilensteine[d.meilensteine.length - 1].datum;
    var heute = letzter > d.stand ? letzter : d.stand;
    var monate = [], tage = [], offen = null, monatsBreite = 0;
    for (var m = d.meilensteine[0].datum.slice(0, 7); m <= heute.slice(0, 7);) {
      monate.push(m);
      var t = m.split("-").map(Number);
      m = t[1] === 12 ? t[0] + 1 + "-01" : t[0] + "-" + String(t[1] + 1).padStart(2, "0");
    }
    // Stelle eines Tages in Monaten ab dem Anfang: Jeder Monat ist gleich lang.
    function stelle(datum) {
      var t = datum.split("-").map(Number);
      return monate.indexOf(datum.slice(0, 7)) + (t[2] - 0.5) / new Date(t[0], t[1], 0).getDate();
    }
    function ersterIn(i) {
      return tage.filter(function (e) { return e.datum.slice(0, 7) === monate[i]; })[0];
    }

    d.meilensteine.forEach(function (m) {
      var e = tage[tage.length - 1];
      if (!e || e.datum !== m.datum) {
        e = { datum: m.datum, stelle: stelle(m.datum), anzahl: 0, li: el("li"), knopf: el("button"), karte: el("div", "karte") };
        e.knopf.type = "button";
        e.li.style.setProperty("--stelle", e.stelle);
        var zeit = el("time", "", tag(m.datum));
        zeit.dateTime = m.datum;
        e.karte.append(zeit);
        e.li.append(e.knopf, e.karte);
        liste.append(e.li);
        tage.push(e);
      }
      e.anzahl += 1;
      e.karte.append(el("p", "", m.text));
    });
    tage.forEach(function (e, i) {
      e.knopf.append(el("span", "punkt", e.anzahl > 1 ? e.anzahl : ""), el("span", "tag", Number(e.datum.slice(8)) + "."));
      e.knopf.setAttribute("aria-label", tag(e.datum) + (e.anzahl > 1 ? ", " + e.anzahl + " Meilensteine" : ", Meilenstein"));
      e.knopf.addEventListener("pointerenter", function (z) { if (z.pointerType === "mouse") oeffnen(e); });
      e.knopf.addEventListener("click", function () { oeffnen(e); });
      e.knopf.addEventListener("focus", function () { oeffnen(e); });
      // Nur der offene Punkt ist mit Tab erreichbar, die Pfeile gehen zum nächsten.
      e.knopf.addEventListener("keydown", function (z) {
        var ziel = tage[i + ({ ArrowLeft: -1, ArrowRight: 1 }[z.key] || 0)];
        if (z.key !== "ArrowLeft" && z.key !== "ArrowRight") return;
        z.preventDefault();
        if (ziel) ziel.knopf.focus();
      });
    });
    monate.forEach(function (m, i) {
      var feld = el("div", "monat"), titel = el("span", "", monatName(m));
      feld.style.setProperty("--stelle", i);
      if (!ersterIn(i)) titel.append(el("i", "", " · kein Meilenstein"));
      feld.append(titel);
      id("monatsfelder").append(feld);
    });
    bahn.style.setProperty("--monate", monate.length);
    bahn.style.setProperty("--heute", stelle(heute));

    // Die Karte steht über ihrem Punkt, am Rand so weit verschoben, dass man sie
    // ganz sieht. Ist der Punkt selbst nicht zu sehen, bleibt sie trotzdem bei ihm.
    function setzen(e, links) {
      var x = e.stelle * monatsBreite, breite = e.karte.offsetWidth;
      var bis = links + rahmen.clientWidth - 8 - breite;
      var karte = Math.max(links + 8, Math.min(bis, x - breite / 2));
      karte = Math.max(x - breite + 16, Math.min(x - 16, karte));
      karte = Math.max(8, Math.min(monate.length * monatsBreite - breite - 8, karte));
      e.karte.style.left = karte - x + "px";
    }
    // links: wohin der Zeitstrahl gerade gleitet, sonst wo er steht.
    function oeffnen(e, links) {
      if (offen) offen.li.className = "";
      offen = e;
      tage.forEach(function (t) {
        t.knopf.setAttribute("aria-expanded", t === e);
        t.knopf.tabIndex = t === e ? 0 : -1;
      });
      e.li.className = "offen";
      setzen(e, links === undefined ? rahmen.scrollLeft : links);
    }
    function ordnen() {
      monatsBreite = id("monatsfelder").firstChild.getBoundingClientRect().width;
      rahmen.style.setProperty("--karten", Math.max.apply(null, tage.map(function (e) { return e.karte.offsetHeight; })) + "px");
      // Auch die geschlossenen: Sie sollen den Zeitstrahl nicht breiter machen.
      tage.forEach(function (e) { setzen(e, rahmen.scrollLeft); });
    }
    function ende() { return rahmen.scrollWidth - rahmen.clientWidth; }
    // Der letzte Monat, so weit rechts, dass der neueste Punkt zu sehen ist.
    function beimNeuesten() {
      return Math.min(ende(), Math.max((monate.length - 1) * monatsBreite,
        neuester.stelle * monatsBreite + 48 - rahmen.clientWidth));
    }
    function hier() {
      return Math.max(0, Math.min(monate.length - 1, Math.floor((rahmen.scrollLeft + rahmen.clientWidth / 4) / monatsBreite)));
    }
    function anzeigen() {
      var text = monatName(monate[hier()]);
      if (name.textContent !== text) name.textContent = text;
      // aria-disabled statt disabled: Der Knopf behält so den Tastatur-Fokus.
      zurueck.setAttribute("aria-disabled", rahmen.scrollLeft < 2);
      weiter.setAttribute("aria-disabled", rahmen.scrollLeft > beimNeuesten() - 2);
    }
    function gehe(x) {
      var ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches
        || Math.abs(x - rahmen.scrollLeft) > 3 * monatsBreite;
      rahmen.scrollTo({ left: x, behavior: ruhig ? "auto" : "smooth" });
    }
    // Zum Anfang eines Monats, sein erster Meilenstein klappt auf. Liegt der noch
    // nicht im Bild, weiter bis zu ihm, aber nur so weit, dass der Monat vorn bleibt.
    function blaettern(schritt) {
      var i = hier() + schritt;
      if (i < 0) return gehe(0);
      if (i >= monate.length) {
        oeffnen(neuester, beimNeuesten());
        return gehe(beimNeuesten());
      }
      var x = i * monatsBreite, erster = ersterIn(i);
      if (erster && erster.stelle * monatsBreite + 24 > x + rahmen.clientWidth) {
        x = Math.min(erster.stelle * monatsBreite - rahmen.clientWidth / 2, x + monatsBreite - rahmen.clientWidth / 4 - 1);
      }
      x = Math.min(x, ende());
      if (erster) oeffnen(erster, x);
      gehe(x);
    }
    zurueck.addEventListener("click", function () { blaettern(-1); });
    weiter.addEventListener("click", function () { blaettern(1); });
    rahmen.addEventListener("keydown", function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === "Home") gehe(0);
      else if (e.key === "End") gehe(ende());
      else if (e.key === "PageUp") blaettern(-1);
      else if (e.key === "PageDown") blaettern(1);
      else return;    // Pfeiltasten verschiebt der Browser selbst
      e.preventDefault();
    });
    rahmen.addEventListener("scroll", anzeigen, { passive: true });

    var neuester = tage[tage.length - 1];
    ordnen();
    rahmen.scrollLeft = beimNeuesten();
    oeffnen(neuester);
    anzeigen();
    // Neue Breite, größere Schrift oder nachgeladene Schriftart: neu messen, Stelle behalten.
    new ResizeObserver(function () {
      var links = rahmen.scrollLeft, vorher = monatsBreite;
      ordnen();
      if (monatsBreite !== vorher) rahmen.scrollLeft = links / vorher * monatsBreite;
      anzeigen();
    }).observe(rahmen);
    if (document.fonts) document.fonts.ready.then(ordnen);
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
      "Nächstes Ziel ist das kleinste offene eigene Ziel, sonst die nächste Stufe: 100, 1.000, 10.000 … Eigene Ziele gibt es für Downloads und Umsatz. Bei Kosten ist die Stufe nur der Maßstab.",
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
      zaehlung(d);
      id("beispiel").hidden = !d.beispiel;
      id("stand").textContent = "Stand " + tag(d.stand);
      id("inhalt").hidden = false;
      meilensteine(d);    // misst Texte, darum erst, wenn sie zu sehen sind
    })
    .catch(function () {
      id("stand").textContent = "Die Zahlen lassen sich gerade nicht laden. Bitte später noch einmal versuchen.";
    });
})();
