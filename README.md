# Dice RPG · Die Moosruine

Ein kurzes 2D-Abenteuer mit zwei Ebenen und einem umbaubaren Fähigkeitswürfel.

## Starten

[Die Moosruine auf GitHub Pages](https://michalikd.github.io/dicerpg/)

Für Offline-Tests kannst du das Repository herunterladen, entpacken und `index.html` im Browser öffnen.

## Spielen

- Gehe mit WASD, den Pfeiltasten oder per Klick auf ein Nachbarfeld durch die Ruine. Unbekannte Felder werden sichtbar, wenn du in ihre Nähe kommst. Wände versperren die Sicht.
- Truhen enthalten Heiltränke. Betritt das Feld eines Gegners, um in die Kampfansicht zu wechseln.
- Der W6 wählt deine Fähigkeit, und du entscheidest zwischen ihr und einer passenden Grundaktion. Der W20 bestimmt, wie stark die Fähigkeit wirkt. Virtuelle W6 werden automatisch geworfen. Du kannst auch nur den W20 oder beide Würfel selbst werfen.
- Nach dem Sieg kannst du eine Würfelseite austauschen und weiter erkunden. Der Wächter jeder Ebene hält ihren Ausgang versiegelt.
- Auf dem Weg in die zweite Ebene wählst du eine Aufwertung. Initiative ermöglicht einen freien Eröffnungszug, wenn dein Wert den des Gegners übertrifft. Grundschaden erhöht jeden eigenen Treffer. Maximales Leben erhöht deine LP. Beim Ebenenwechsel werden deine LP aufgefüllt.

`rules.js` enthält die Kampfregeln, `ruin.js` die Karten und ihre Darstellung, und `game.js` verbindet beide mit der Oberfläche.
