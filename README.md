# Dice RPG · Die Moosruine

Ein kurzer Roguelike-Prototyp mit Erkundung, umbaubarem W6 und drei Ebenen bis zum Wurzelkoloss.

## Starten

[Die Moosruine auf GitHub Pages](https://michalikd.github.io/dicerpg/)

Für Offline-Tests kannst du das Repository herunterladen, entpacken und `index.html` im Browser öffnen.

## Spielen

- Wähle zu Beginn einen Startwürfel. Jeder Lauf startet frisch mit dem gewählten Würfel. Upgrades, Gold und Funde gelten bis zum Ende des Laufs.
- Die handgebauten Mooshallen haben einen begehbaren Seitengang und eine Gabelung. Der Waffenvorrat wird bewacht, die Moosquelle heilt bis zu 6 LP. Beide Wege führen zum Osttor. Die dritte Ebene führt zum Wurzelkoloss.
- Bewege dich mit WASD, den Pfeiltasten oder per Klick auf ein Nachbarfeld. Unbekannte Felder werden sichtbar, wenn du in ihre Nähe kommst. Gegner greifen bei freier Sicht in bis zu zwei Feldern Entfernung an.
- Wirf W6 und W20 gemeinsam. Trage beide Augenzahlen in einem Schritt ein oder würfle virtuell. Im Mischmodus gibst du den echten W20 ein, der virtuelle W6 fällt beim Übernehmen. Der W6 wählt die Fähigkeit, der W20 bestimmt ihre Wirkung.
- Einmal pro Kampf kannst du vor dem Auslösen den W6, den W20 oder beide neu würfeln. Die übrigen Werte bleiben erhalten. Nach dem Veto und bei späteren Würfen löst die Fähigkeit direkt aus, sofern du kein einsetzbares Item in der Tasche hast.
- Im Kampf bleiben die eigenen Würfel und alle sechs Fähigkeiten rechts sichtbar. Virtuelle Würfel landen kurz in der Arena. Beim Auslösen folgt die Wirkung. Gegner wählen ihre Aktion aus einem kleinen Moveset. Bei Angriffen verändert ein sichtbarer W20 den Schaden um −1, 0 oder +1.
- Der Feuerstoß entzündet ab W20 7 für zwei Gegneraktionen und ab 16 für drei. Ein Kältekristall ab W20 16 setzt eine Gegneraktion aus. Die Klingenfinte bereitet ab W20 7 eigenen zusätzlichen Trefferschaden vor.
- Jeder Sieg gibt Gold. Funde und besondere Gegner können deiner Sammlung Fähigkeitskopien hinzufügen. Außerhalb des Kampfes kannst du den W6 mit bis zu sechs gesammelten Kopien je Fähigkeit umbauen. Ausgewechselte Kopien bleiben in der Sammlung.
- Beim Öffnen einer Truhe würfelst du einen W20. Beim Händler kannst du optional sein Sonderangebot auswürfeln. Normale Truhen enthalten immer einen Gegenstand, ab 16 zusätzlich eine Fähigkeitsauswahl. Der Waffenvorrat bietet ab 16 zwei Fähigkeiten zur Auswahl. Beim Händler gibt es ab 16 beide Sonderangebote. Das Grundsortiment mit dem Heiltrank hängt nicht vom Ergebnis ab.
- Tränke und Glutbomben wandern beim Finden oder Kaufen in die Tasche. Heiltränke kannst du auch beim Erkunden einsetzen. Im Kampf kostet ein Item die Aktion und ersetzt gegebenenfalls den bereits gewürfelten Zug.
- Zwischen den Ebenen gibt es einen Händler und eine Aufwertung. Deine LP werden mitgenommen. Ein Upgrade für maximales Leben erhöht dabei auch deine aktuellen LP um 5. Eine Niederlage beendet den Lauf.
