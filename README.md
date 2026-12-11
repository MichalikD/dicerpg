# Dice RPG · Die Moosruine

Ein kurzes 2D-Abenteuer mit zwei Ebenen und einem umbaubaren Fähigkeitswürfel.

## Starten

[Die Moosruine auf GitHub Pages](https://michalikd.github.io/dicerpg/)

Für Offline-Tests kannst du das Repository herunterladen, entpacken und `index.html` im Browser öffnen.

## Spielen

- Gehe mit WASD, den Pfeiltasten oder per Klick auf ein Nachbarfeld durch die Ruine. Unbekannte Felder werden sichtbar, wenn du in ihre Nähe kommst. Wände versperren die Sicht.
- Truhen enthalten Heiltränke. Gegner greifen an, sobald sie dich in bis zu zwei Feldern Entfernung sehen. In den Mooshallen weist eine Inschrift auf den Nordgang hin. Hinter dem Moosling kannst du dort eine Würfelseite durch Eisenschild oder Glutlanze ersetzen. Der südliche Weg führt direkt zum Steinwächter.
- Wirf W6 und W20 gemeinsam. Trage beide Augenzahlen in einem Schritt ein oder würfle virtuell. Im Mischmodus gibst du den echten W20 ein, der virtuelle W6 fällt beim Übernehmen. Der W6 wählt die Fähigkeit, der W20 bestimmt ihre Wirkung.
- Einmal pro Kampf kannst du vor dem Auslösen den W6, den W20 oder beide neu würfeln. Die übrigen Werte bleiben erhalten. Nach dem Veto und bei späteren Würfen löst die Fähigkeit direkt aus.
- Feuerstoß hinterlässt Brand für zwei Gegneraktionen. Klingenhieb schwächt ab W20 16 den Gegenschlag. Schild baut bis zu 6 Rüstungspunkte für zwei Gegneraktionen auf. Heilung stellt LP bis zum Maximum wieder her.
- Die sechs Würfelseiten und ihre Wirkung sind jederzeit sichtbar. Nach dem Sieg kannst du eine Seite austauschen und weiter erkunden. Der Wächter jeder Ebene hält ihren Ausgang versiegelt.
- Auf dem Weg in die zweite Ebene wählst du eine Aufwertung. Initiative ermöglicht einen freien Eröffnungszug, wenn dein Wert den des Gegners übertrifft. Grundschaden erhöht jeden eigenen Treffer. Maximales Leben erhöht deine LP. Beim Ebenenwechsel werden deine LP aufgefüllt.

`rules.js` enthält die Kampfregeln, `ruin.js` die Karten und ihre Darstellung, und `game.js` verbindet beide mit der Oberfläche.
