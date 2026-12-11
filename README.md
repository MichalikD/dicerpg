# Dice RPG · Die Moosruine

Ein kurzes 2D-Abenteuer mit einem umbaubaren Fähigkeitswürfel.

## Starten

[Die Moosruine auf GitHub Pages](https://michalikd.github.io/dicerpg/)

Für Offline-Tests kannst du das Repository herunterladen, entpacken und `index.html` im Browser öffnen.

## Spielen

- Gehe mit WASD, den Pfeiltasten oder den Richtungstasten auf dem Bildschirm zum Steinwächter. Du kannst auch benachbarte Felder anklicken.
- Im Kampf zeigt der Wächter seinen nächsten Angriff an. Der W6 wählt deine Fähigkeit, und du entscheidest zwischen dieser Fähigkeit und einer passenden Grundaktion.
- Der W20 bestimmt, wie stark die Fähigkeit wirkt. Virtuelle W6 werden automatisch geworfen. Du kannst auch nur den W20 oder beide Würfel selbst werfen.
- Nach dem ersten Sieg kannst du eine Würfelseite umbauen. Im Rückkampf starten beide mit vollen Lebenspunkten.

`rules.js` enthält die Kampfregeln, `ruin.js` zeichnet die Kachelkarte und ihre Figuren, und `game.js` verbindet beide mit der Oberfläche.
