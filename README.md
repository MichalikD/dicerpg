# Dice RPG · Die Moosruine

Ein kurzer Roguelike-Prototyp mit Erkundung, umbaubarem W6 und drei Ebenen bis zum Wurzelkoloss.

## Starten

[Die Moosruine auf GitHub Pages](https://michalikd.github.io/dicerpg/)

Für Offline-Tests kannst du das Repository herunterladen, entpacken und `index.html` im Browser öffnen.

## Spielen

- Wähle zu Beginn einen Startwürfel. Jeder Lauf startet frisch mit dem gewählten Würfel. Den Run-Seed kannst du eingeben, mit vier virtuellen W20 ziehen oder beim Start automatisch erzeugen lassen. Der Seed bestimmt Beute, Händler und virtuelle Kampfwürfe. Upgrades, Gold und Funde gelten bis zum Ende des Laufs.
- Der Seed wählt handgebaute Varianten für Ebene 1 und 2 sowie Gegner an ausgewählten Stellen. Schiefer- und Aschegang führen zum Osttor. Die dritte Ebene führt zum Wurzelkoloss.
- Bewege dich mit WASD, den Pfeiltasten oder per Klick auf ein Nachbarfeld. Unbekannte Felder werden sichtbar, wenn du in ihre Nähe kommst. Gegner greifen bei freier Sicht in bis zu zwei Feldern Entfernung an.
- Wirf W6 und W20 gemeinsam. Trage beide Augenzahlen in einem Schritt ein oder würfle virtuell. Im Mischmodus gibst du den echten W20 ein, der virtuelle W6 fällt beim Übernehmen. Der W6 wählt die Fähigkeit, der W20 bestimmt ihre Wirkung.
- Einmal pro Kampf kannst du vor dem Auslösen den W6, den W20 oder beide neu würfeln. Die übrigen Werte bleiben erhalten. Nach jedem Wurf wählst du Ausspielen oder Abfangen. Beim Abfangen sinkt die Stärke der Fähigkeit um 2 (mindestens 0). Dafür blockst du bis zu 2 Schaden der nächsten Gegneraktion in dieser Runde. Die abgeschwächte Grundwirkung bleibt, Zusatzeffekte wie Brand oder Einfrieren entfallen.
- Bei Kampfbeginn würfeln beide W20 + Initiative. Der höhere Wert beginnt. Bei Gleichstand beginnst du.
- Das Kompendium zählt Siege über Runs hinweg im Browser. Zuerst werden beobachtete Aktionen sichtbar, dann alle Aktionen und zuletzt Werte und Schadensspannen. Standardgegner brauchen 5 / 10 / 20 Siege, Elitegegner 2 / 4 / 8, Bosse 1 / 2 / 3. Im Tutorial und im Raumtest zählt kein Sieg. Außerhalb des Kampfes kannst du einen sichtbaren bekannten Gegner direkt nachschlagen.
- Im Kampf bleiben die eigenen Würfel und alle sechs Fähigkeiten rechts sichtbar. Virtuelle Würfel landen kurz in der Arena. Das Würfeltempo ist einstellbar. Vor dem Gegnerzug schaltest du mit Weiter oder Enter weiter. Gegenangriff, Brandschaden und gegnerische Löschwürfe laufen automatisch. Deinen Löschwurf würfelst oder erfasst du selbst. Dafür kannst du dein verbleibendes Veto verwenden. Erst nach der Bestätigung zählt der Wurf. Auf Ausholen folgt ein angekündigter Schwerer Schlag. Einfrieren verschiebt den Schlag auf den nächsten Gegnerzug. Gegner wählen ihre Aktion aus einem kleinen Moveset. Bei Angriffen verändert ein sichtbarer W20 den Schaden um −1, 0 oder +1.
- Der Feuerstoß entzündet ab W20 7. Nach dem eigenen Zug würfelt eine brennende Figur auf Löschen. Ab W20 11 erlischt der Brand, sonst folgen 2 LP Schaden. Klingenhieb und der angekündigte Brechhieb des Basaltbrechers können Gebrochen auslösen. Der nächste Schadensangriff der betroffenen Figur ist bis zu 3 schwächer. Heilung und Rüstung lassen den Status stehen. Die Klingenfinte entfernt ab W20 7 den gegnerischen Panzer vor ihrem Treffer.
- Die seltene Seite **Alles oder nichts** zieht bei W20 1–5 dem Anwender 90 % seiner aktuellen LP ab, bei 6–15 beiden 50 % und bei 16–20 dem Ziel 100 %. Jeder Abzug wird abgerundet und umgeht Rüstung. Bei gleichzeitigem K. o. endet der Run. Für diese Seite stehen Ausspielen und Veto zur Verfügung.
- Jeder Sieg gibt Gold. Funde und besondere Gegner können deiner Sammlung Fähigkeitskopien hinzufügen. Außerhalb des Kampfes kannst du den W6 mit bis zu sechs gesammelten Kopien je Fähigkeit umbauen. Ausgewechselte Kopien bleiben in der Sammlung.
- Beim Öffnen einer Truhe landet die gesamte Beute im Inventar oder in der Sammlung. Der Händler führt einen Heiltrank und zwei weitere Angebote aus dem Run-Seed. Löschsalz und Kühlstoß können deinen Brand vor dem Löschwurf löschen.
- Tränke und Glutbomben wandern beim Finden oder Kaufen in die Tasche. Heiltränke kannst du auch beim Erkunden einsetzen. Im Kampf kostet ein Item die Aktion und ersetzt gegebenenfalls den bereits gewürfelten Zug.
- Zwischen den Ebenen gibt es einen Händler und eine Aufwertung. Deine LP werden mitgenommen. Ein Upgrade für maximales Leben erhöht dabei auch deine aktuellen LP um 5. Eine Niederlage beendet den Lauf.

Auf der Karte bewegen dich Pfeile oder WASD. E öffnet den W6-Umbau. In Menüs wählst du mit den Pfeilen und bestätigst mit Enter. Esc schließt Dialoge oder geht bei einer offenen Auswahl zurück.

Im Mapmaker stehen die Umgebung **Frost**, die Frostgegner aller drei Ränge und die Kachel **Glatteis** zur Verfügung. Beim Betreten von Glatteis rutschst du in derselben Richtung weiter. Festes Gelände, blockierte Felder, Kämpfe und interaktive Platzierungen wie Truhen oder Ausgänge beenden das Rutschen.

## Eigene Räume und Kampagnen

- Öffne **Mapmaker**, bemale das Raster und platziere Start, Ausgänge, Truhen und Gegner. Das Werkzeug „Ansehen / bearbeiten“ öffnet Truheneinstellungen oder zeigt das Gegnerprofil mit LP, Initiative und Aktionen. Setze bei Bedarf Pflichtgegner, die alle Ausgänge ihres Raums versiegeln. Räume können 5–48 Spalten und 5–36 Zeilen haben. Der Editor meldet unerreichbare Platzierungen und markiert Felder, die beim Verkleinern abgeschnitten werden. Glut ist begehbar und kostet beim Betreten 1 LP. Mit **Raum testen** startest du direkt dort.
- Der Editor speichert Entwürfe im aktuellen Browserprofil. Bearbeiten zwei Tabs denselben Raum, bleiben beide Fassungen erhalten. Exportiere Räume oder Kampagnen als JSON, um sie zu sichern oder zu teilen. Die Dateien lassen sich wieder importieren.
- Eine eigene Kampagne startet im ersten Raum der Liste. Für jeden Ausgang kannst du einen Zielraum wählen, die Standardfolge beibehalten oder die Kampagne beenden. Pro Ausgang kannst du Händler und Aufstieg unabhängig einstellen. Neue Ausgänge in einer Kampagne starten ohne Etappenstopp. Bestehende Kampagnen behalten ihre Route und die bisherigen Etappenstopps. Ein Rückweg in einen bereits besuchten Raum bringt keinen weiteren Händler oder Aufstieg. Im gemischten Lauf kannst du eigene Räume dem Seitengang oder dem Pool für Ebene 1 oder 2 zuweisen. Das Finale bleibt fest.
- Das Werkzeug **Truhe** platziert und bearbeitet Truhen. Feste Truhen enthalten ein gewähltes Item oder eine W6-Fähigkeit. Bei Zufallstruhen bestimmt der W20 die Qualitätsstufe (1–12 gewöhnlich, 13–18 ungewöhnlich, 19–20 selten). Der Run-Seed wählt einen Fund aus Qualitätsstufe und Beutepool. Alte Truhen behalten ihren bisherigen Inhalt samt möglichem Bonus. Öffnen und Weiter bestätigen die Beute im Spiel.
- Platziere einen vorhandenen Gegnertyp und bearbeite bei Bedarf die Werte, Aktionsgewichte und den Loot dieser Platzierung. Im Aktionspool bleiben mindestens drei Aktionen. Der Gegnertyp legt Name, Aussehen und Rang fest. Die Kompendiumsschwellen richten sich nach dem Rang. **Zufallsgegner** zieht pro Run einen der am Feld ausgewählten Gegnertypen.
- **Kampagne als Modul exportieren** enthält die Kampagnenräume, Verbindungen und Anpassungen platzierter Gegner. **Alle Entwürfe sichern** schließt Räume außerhalb der Kampagne und unfertige Entwürfe ein. Beide Formate lassen sich importieren.
- Spielerwürfe, Gegnerwürfe, Statuswürfe und Raumwahl haben eigene Zufallsfolgen. Bei gleichem Seed, Gegner, Spielerwürfen und Entscheidungen bleibt die Gegnerfolge beim Wechsel des Würfelmodus gleich.

## Vorlage für neue W6-Fähigkeiten

| Feld | Beispiel |
| --- | --- |
| Name und Symbol | Glutspeer · ✷ |
| Wirkung bei W20 1–6 / 7–15 / 16–20 | 2 / 3 / 5 Schaden |
| Zusatzeffekt und Auslöser | Brand ab W20 16 |
| Wann würdest du die Seite einbauen? | Gegen Gegner, die länger durchhalten |

Namen, Symbole und Grundstärken stehen in `rules.js` bei `actions`. Vorhandene Zusatzeffekte werden über die Kampflogik ausgelöst. Für eine neue Regel braucht der Effekt eine eigene Umsetzung.
