# Dice RPG · Die Moosruine

Ein kurzes 2D-Abenteuer mit einem umbaubaren Fähigkeitswürfel.

## Starten

[Die Moosruine auf GitHub Pages](https://michalikd.github.io/dicerpg/)

Für Offline-Tests kannst du das Repository herunterladen, entpacken und `index.html` im Browser öffnen.

## Spielen

- Gehe mit WASD, den Pfeiltasten oder den Richtungstasten auf dem Bildschirm zum Steinwächter.
- Würfle den W6. Danach kannst du vor deiner Aktion ein Feld weit gehen. Du kannst dafür auch auf ein benachbartes Feld auf der Karte klicken.
- Rote Felder zeigen den angekündigten Angriff. Gelbe Punkte zeigen den Weg des Wächters beim Ansturm. Wände und Säulen können die Sicht für Fernangriffe versperren.
- Der W20 bestimmt, wie stark die gewürfelte Fähigkeit wirkt. Du kannst virtuell würfeln, die Ergebnisse beider echter Würfel eingeben oder nur den W20 von Hand würfeln.
- Nach dem ersten Sieg kannst du eine Würfelseite umbauen. Im Rückkampf startest du wieder mit vollen Lebenspunkten auf demselben Feld.

`rules.js` enthält die Kampfregeln, `ruin.js` zeichnet die Kachelkarte und ihre Figuren, und `game.js` verbindet beide mit der Oberfläche.
