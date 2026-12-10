# Dice RPG · Die Moosruine

Ein kurzer 2D-Spielprototyp mit umbaubarem Fähigkeitswürfel.

## Starten

Lade das Repository herunter, entpacke es und öffne `index.html` im Browser. Das Spiel benötigt keine Installation, keinen Server und keine externen Abhängigkeiten. Es kann auch direkt über GitHub Pages aus dem Repository-Hauptverzeichnis bereitgestellt werden.

## Spielen

- Gehe mit WASD, den Pfeiltasten oder den Richtungstasten auf dem Bildschirm zum Steinwächter.
- Der W6 zeigt, welche Fähigkeit du in dieser Runde einsetzen kannst. Alternativ kannst du ausweichen oder einen schnellen Schlag für 2 Schaden nutzen.
- Der W20 bestimmt, wie stark die Fähigkeit wirkt. Aktiviere **Mit echten Würfeln spielen**, um deine gewürfelten Augenzahlen einzugeben.
- Nach dem ersten Sieg kannst du eine Würfelseite umbauen. Der Rückkampf startet mit denselben Lebenspunkten und Angriffen wie der erste Kampf.

`rules.js` enthält die Kampfregeln, `ruin.js` zeichnet die Kachelkarte und ihre Figuren, und `game.js` verbindet beide mit der Oberfläche.
