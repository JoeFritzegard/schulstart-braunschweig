# Schulstart Braunschweig

Statische, deutschsprachige Übersicht zum Wechsel in Klasse 5 in Braunschweig. Das Schuljahr 2027/28 ist voreingestellt. Die Anwendung läuft ohne Konto, Backend, Tracking und externe Laufzeitabhängigkeiten.

## Lokal starten und prüfen

Voraussetzungen sind Node.js 24 LTS und npm. Für die Textprüfung von PDFs ist zusätzlich `pdftotext` aus Poppler nötig.

```sh
npm ci
npm run validate
npm run check
npm run build
npx playwright install chromium
npm test
npm run dev
```

Die lokale Startseite liegt unter `http://localhost:4321/schulstart-braunschweig/`. `npm run preview` zeigt den gebauten Stand. Bei einer vorhandenen Chromium-Installation kann `PLAYWRIGHT_CHROMIUM_EXECUTABLE` auf deren Programmdatei zeigen. Astro-Telemetrie lässt sich in der Entwicklungsumgebung mit `ASTRO_TELEMETRY_DISABLED=1` abschalten. CI schaltet sie ab.

## Schul- und Termindaten pflegen

Die Dateien unter [src/data](src/data/) lassen sich in GitHub bearbeiten. Erstelle einen Branch und einen Pull Request, damit die Datenprüfung und Browser-Tests vor der Übernahme nach `main` laufen.

| Datei | Inhalt |
| --- | --- |
| [schools.json](src/data/schools.json) | Schulprofil, Trägerschaft, Betriebsstatus, Website, Terminquelle, Hinweise zur Aufnahme |
| [events.json](src/data/events.json) | Infoabende, Tage der offenen Tür und Schnuppertermine, jeweils ein Datensatz pro Uhrzeit |
| [enrollments.json](src/data/enrollments.json) | Schulanmeldung mit Zeitraum, Öffnungszeiten und Hinweisen |
| [sources.json](src/data/sources.json) | Offizielle URLs für die automatische Prüfung |
| [updates.json](src/data/updates.json) | Öffentliche, deutschsprachige Änderungshinweise |
| [settings.json](src/data/settings.json) | Sichtbares Schuljahr, Zieljahrgang, städtische Quellen und Freigabe |

1. Öffne die Originalquelle und prüfe, ob sie den Jahrgang und das richtige Aufnahmejahr betrifft. Übernimm Datum, Ortszeit, Ort und Voraussetzungen mit der direktesten offiziellen URL.
2. Nutze `null` für unbekannte Angaben. Setze `registrationRequired` nur auf `false`, wenn die Quelle die Teilnahme ohne Voranmeldung stützt. Ein Datum ohne Uhrzeit bleibt mit `startTime: null` und `endTime: null` sichtbar.
3. Verwende die vier Statuswerte `confirmed`, `provisional`, `changed` und `cancelled`. Wenn sich ein Termin ändert oder ausfällt, behalte seine ID und erhöhe `revision`. Kalenderprogramme können dieselbe UID so wiedererkennen. ICS-Dateien werden als Downloads angeboten. Der Umgang mit einem erneuten Import hängt von der Kalender-App ab.
4. Eine Schulanmeldung gehört in `enrollments.json`. Ein Link zur Reservierung für einen Infoabend gehört in `registrationUrl` des jeweiligen Events.
5. Aktualisiere das Prüfdatum der Quelle und den öffentlichen Aktualisierungshinweis nach der redaktionellen Prüfung. Ein fehlgeschlagener Abruf ändert keine bestätigten Daten.
6. Überprüfe veraltete Browser-Testannahmen bei größeren Datenänderungen oder beim Wechsel der veröffentlichten Saison.

Beispiele aus den geprüften Produktionsdaten stehen in den JSON-Dateien unter den IDs `wilhelm-gymnasium`, `2027-ff-info`, `2027-kb-tuer`, `2027-cjd-schnupper-1` und `2027-no-anmeldung`. Die Tests enthalten isolierte Kalenderbeispiele. Sie gelangen nicht in den Website-Build.

## Quellen überwachen

```sh
npm run sources
npm run sources -- stadt-termine wilhelm-gymnasium
```

Der manuelle Lauf schreibt einen Bericht, maschinenlesbare Prüfergebnisse und die Vergleichsbasis nach `.source-check/`. Die GitHub Action [Quellen prüfen](.github/workflows/monitor.yml) läuft von September bis Juni täglich um 06:21 UTC und lässt sich manuell starten. Sie speichert den letzten erfolgreichen Vergleich pro URL im Actions-Cache und veröffentlicht den Bericht als Workflow-Artefakt. Auffällige Unterschiede landen in einem gemeinsamen Review-Issue mit Links auf die Prüfläufe. Ein bereits protokollierter Fingerabdruck löst keine weitere Meldung aus.

Der erste erfolgreiche Abruf einer Quelle legt die Vergleichsbasis an. Der Prüfer achtet auf öffentlich lesbare HTML-Seiten und bis zu zwei verlinkte PDFs derselben Herkunft pro Seite. Er berücksichtigt `robots.txt`, Crawl-Delay, HTTPS, Abruf- und Größenlimits. Vor Ergänzung einer automatisierten Quelle sind deren Nutzungsbedingungen und Abrufregeln zu prüfen. Bei einem Verbot entferne die Quelle aus der automatischen Prüfung und dokumentiere die manuelle Kontrolle. Der Prüfer führt weder Skripte noch Anweisungen aus den Quellen aus.

Die Suche nach Datumsangaben und Schulbegriffen kann Fehlmeldungen erzeugen und Änderungen übersehen. JavaScript-Kalender, PDFs ohne Textschicht, blockierte Quellen und Inhalte außerhalb des eingestellten Seitenbereichs brauchen manuelle Kontrolle. Bei Änderung der Seitenstruktur kann der CSS-Selektor angepasst werden. Der Bericht listet erkannte Datums- und Zeitsignale und verlinkt auf die Originalquelle. Termine werden erst nach Prüfung und einem Daten-Commit veröffentlicht. GitHub kann Zeitpläne verzögert ausführen oder bei Inaktivität öffentlicher Repositories deaktivieren. Ein abgelaufener oder gelöschter Cache führt zu einem neuen Ausgangsstand. Externe Abrufprobleme stehen getrennt im Bericht.

## Öffentliche Freigabe und GitHub Pages

Die Website ist für ein Repository namens `schulstart-braunschweig` konfiguriert. Für eine Veröffentlichung müssen die Angaben zu Anbieter und Datenschutz vollständig, geprüft und vom Betreiber zur Veröffentlichung freigegeben sein. Die private Vorschau ist als solche gekennzeichnet. Die Checkliste und Quellen stehen in [docs/launch.md](docs/launch.md).

Nach Anmeldung mit einem GitHub-Konto, das für das Zielkonto ein Repository anlegen und Pages konfigurieren darf:

```sh
gh auth login --hostname github.com --web
gh auth status
gh api user --jq .login
git status
```

Falls ein ungültiges `GH_TOKEN` oder `GITHUB_TOKEN` gesetzt ist, entferne es aus dieser Shell, bevor du `gh auth login` ausführst. Besteht das Zielrepository bereits, setze dessen HTTPS-URL als `origin` und verwende `git push -u origin main`. Für ein neues, öffentliches Repository nach Freigabe:

```sh
gh repo create schulstart-braunschweig --public --source=. --remote=origin --push
```

Wenn du das ZIP statt des Git-Checkouts verwendest, führe vorher `git init -b main`, `git add .` und `git commit -m "Initial release"` aus. Wähle eine Git-Identität, deren Angaben du veröffentlichen möchtest. Der Workflow erstellt zunächst nur Builds und Tests. Aktiviere im Repository **Settings → Pages → Build and deployment → GitHub Actions**. Nach Freigabe des Impressums und der Datenschutzhinweise setze `legal.approved` auf `true`, prüfe den Datensatz und übernimm ihn nach `main`:

```sh
npm run validate -- --release
gh variable set PUBLISH_PAGES --body true
gh workflow run pages.yml --ref main
gh run list --workflow pages.yml --limit 3
gh api repos/OWNER/schulstart-braunschweig/pages --jq .html_url
```

Ersetze `OWNER` durch den GitHub-Account oder die Organisation. Die Pages-Action prüft die Startseite und die Kalenderdatei nach der Veröffentlichung. Prüfe danach im öffentlichen Browser die direkte Schul-URL, eine gespeicherte Filter-URL, ICS-Download und die Linkvorschau. Ein täglicher Build hält die statische Startseite und Kalenderdatei bei abgelaufenen Terminen aktuell. Die URL folgt dem Muster `https://OWNER.github.io/schulstart-braunschweig/`.

## Auf 2028/29 umstellen

Lass vorhandene Einträge mit ihren bisherigen IDs im Datensatz. Ergänze neu verifizierte Quellen und Einträge mit `schoolYear: "2028/29"` und stabilen neuen IDs, zum Beispiel `2028-mk-info`. Prüfe den Betriebsstatus der geplanten IGS, die städtische Jahresübersicht und die tatsächlichen Terminveröffentlichungen der Schulen. Setze dann `schoolYear`, `targetGrade` und `lastVerifiedAt` in `settings.json` neu, aktualisiere die öffentlichen Änderungshinweise und passe saisonbezogene Browser-Tests an. Führe Datenprüfung, Build und Tests aus. Derselbe Mechanismus bietet später auch eine Grundlage für einen anderen Zieljahrgang.
