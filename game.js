"use strict";

const get = id => document.getElementById(id);
const arena = get("map");
const actions = get("actions");
const faces = get("faces");
const diceMode = get("dice-mode");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const log = get("log");
const directions = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const keys = {
  arrowleft: "left", a: "left", arrowright: "right", d: "right",
  arrowup: "up", w: "up", arrowdown: "down", s: "down",
};

let hero = { ...Ruin.start };
let fight = null;
let awaitingPower = false;
let rewardFace = null;
let feedback = null;

function narrate(message) {
  const entry = document.createElement("li");
  entry.textContent = message;
  log.append(entry);
  log.scrollTop = log.scrollHeight;
}

function renderAfterAction() {
  render();
  (get("roll-value") || get("stage")).focus({ preventScroll: true });
}

function startFight(deck, rematch = false) {
  fight = Rules.beginFight(hero, deck, rematch);
  feedback = null;
  awaitingPower = false;
  rewardFace = null;
  narrate(rematch ? "Der Steinwächter erhebt sich erneut. Beide starten mit vollen LP." : "Der Steinwächter erwacht.");
  renderAfterAction();
}

function reset() {
  hero = { ...Ruin.start };
  fight = null;
  feedback = null;
  awaitingPower = false;
  rewardFace = null;
  log.replaceChildren();
  narrate("Du betrittst die Moosruine.");
  renderAfterAction();
}

function adjacent(direction, from) {
  const [dx, dy] = directions[direction];
  return { x: from.x + dx, y: from.y + dy };
}

function step(direction) {
  moveTo(adjacent(direction, fight?.heroCell ?? hero));
}

function moveTo(next) {
  if (fight) {
    if (!awaitingPower && Rules.move(fight, next)) renderAfterAction();
    return;
  }
  if (Rules.distance(hero, next) !== 1 || !Ruin.walkable(next.x, next.y)) return;
  hero = next;
  if (Rules.distance(hero, Ruin.enemy) <= 3) startFight();
  else Ruin.paint(arena, hero, Ruin.enemy);
}

function button(label, handler, primary = false) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.classList.toggle("primary", primary);
  element.addEventListener("click", handler);
  return element;
}

function rollControl(sides, handler) {
  if (diceMode.value === "virtual" || (diceMode.value === "mixed" && sides === 6)) {
    actions.append(button(`W${sides} würfeln`, () => handler(1 + Math.floor(Math.random() * sides)), true));
    return;
  }

  const form = document.createElement("form");
  form.className = "manual";
  const label = document.createElement("label");
  label.htmlFor = "roll-value";
  label.textContent = `Augenzahl deines W${sides} (1–${sides})`;
  const input = document.createElement("input");
  input.id = "roll-value";
  input.type = "number";
  input.inputMode = "numeric";
  input.min = 1;
  input.max = sides;
  input.step = 1;
  input.required = true;
  const submit = document.createElement("button");
  submit.textContent = "Übernehmen";
  submit.className = "primary";
  submit.type = "submit";
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (Rules.validRoll(input.valueAsNumber, sides)) handler(input.valueAsNumber);
  });
  form.append(label, input, submit);
  actions.append(form);
}

function showStep(title, description) {
  get("stage").textContent = title;
  get("instruction").textContent = description;
}

function resolve(action, roll) {
  const encounter = fight;
  feedback = Rules.playerAction(fight, action, roll);
  if (!feedback) return;
  awaitingPower = false;
  narrate(feedback.report);
  if (fight.phase !== "respond") {
    narrate("Der Steinwächter bricht zusammen.");
    renderAfterAction();
    return;
  }
  render();
  window.setTimeout(() => {
    if (fight !== encounter) return;
    feedback = Rules.enemyAction(fight);
    narrate(feedback.report);
    render();
    if (fight.phase === "lost") {
      get("stage").focus({ preventScroll: true });
      return;
    }
    window.setTimeout(() => {
      if (fight !== encounter) return;
      Rules.nextTurn(fight);
      feedback = null;
      renderAfterAction();
    }, reducedMotion.matches ? 220 : 460);
  }, reducedMotion.matches ? 120 : 280);
}

function setHealth(id, amount, max) {
  get(`${id}-hp`).max = max;
  get(`${id}-hp`).value = amount;
  get(`${id}-text`).textContent = `${amount}/${max} LP`;
}

function renderFaces() {
  const deck = fight?.faces ?? Rules.initialFaces;
  faces.replaceChildren();
  deck.forEach((id, index) => {
    const ability = Rules.abilities[id];
    const item = document.createElement("li");
    const number = index + 1;
    const canReplace = fight?.phase === "reward";
    const face = canReplace ? button("", () => {
      rewardFace = number;
      render();
      faces.children[index].firstElementChild.focus();
    }) : document.createElement("div");
    face.classList.add("face");
    face.classList.toggle("active", !canReplace && fight?.face === number);
    if (canReplace) face.setAttribute("aria-pressed", String(rewardFace === number));
    const top = document.createElement("span");
    top.className = "face-top";
    top.textContent = number;
    const icon = document.createElement("span");
    icon.className = "face-symbol";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = ability.symbol;
    top.append(icon);
    face.append(top, ability.name);
    item.append(face);
    faces.append(item);
  });
}

function prepareRematch(id) {
  const deck = [...fight.faces];
  const previous = Rules.abilities[deck[rewardFace - 1]].name;
  deck[rewardFace - 1] = id;
  narrate(`Seite ${rewardFace}: ${previous} → ${Rules.abilities[id].name}.`);
  startFight(deck, true);
}

function render() {
  const phase = fight?.phase ?? "explore";
  const inCombat = ["ability", "action", "respond", "result"].includes(phase);
  const position = fight?.heroCell ?? hero;
  const canStep = phase === "action" && !awaitingPower;
  const steps = canStep ? Object.keys(directions).map(direction => adjacent(direction, position))
    .filter(cell => Rules.canMove(fight, cell)) : [];
  const announced = inCombat && phase !== "result";
  Ruin.paint(arena, position, !fight ? Ruin.enemy : fight.enemy ? fight.enemyCell : null, {
    steps,
    danger: announced ? fight.intent.cells : feedback?.cells,
    path: announced ? fight.intent.path : null,
    impact: Boolean(feedback?.cells),
    feedback,
  });
  const mapEvent = get("map-event");
  mapEvent.hidden = !feedback;
  if (feedback) mapEvent.textContent = `${feedback.label} · ${feedback.indicator}`;
  get("encounter").textContent = inCombat
    ? `${fight.rematch ? "Rückkampf" : "Kampf"} · Runde ${fight.turn}`
    : { explore: "Erkundung", reward: "Sieg", won: "Rückkampf gewonnen", lost: "Niederlage" }[phase];
  setHealth("hero", fight?.hero ?? Rules.maxHealth.hero, Rules.maxHealth.hero);
  setHealth("enemy", fight?.enemy ?? Rules.maxHealth.enemy, Rules.maxHealth.enemy);
  get("restart").hidden = !fight;
  get("controls-help").textContent = inCombat
    ? (canStep ? "Ein Schritt frei. Rote Felder zeigen den nächsten Angriff." : "Rote Felder zeigen den Angriffsbereich.")
    : phase === "explore" ? "Bewege dich mit WASD oder den Pfeiltasten." : "Der Kampf ist beendet.";
  document.querySelectorAll("[data-move]").forEach(control => {
    const next = adjacent(control.dataset.move, position);
    control.disabled = phase !== "explore" && (!canStep || !Rules.canMove(fight, next));
  });
  const intent = get("intent");
  intent.hidden = !announced;
  if (announced) {
    const attack = fight.intent;
    const onField = cell => Rules.distance(position, cell) === 0;
    const threatened = attack.cells.some(onField);
    const onPath = attack.path?.some(onField);
    const danger = onPath ? "Du stehst im Weg des Ansturms."
      : threatened ? "Du stehst im Angriffsbereich." : "Dein Feld ist frei.";
    intent.textContent = `${attack.name} · ${attack.damage} Schaden. ${danger}`;
  }
  actions.replaceChildren();
  renderFaces();

  switch (phase) {
    case "explore":
      showStep("Weck den Steinwächter", "Geh in seine Nähe, um den ersten Kampf zu beginnen.");
      break;
    case "ability":
      showStep("Welche Fähigkeit kommt?", "Würfle den W6. Die gewürfelte Seite bestimmt deine verfügbare Fähigkeit.");
      rollControl(6, roll => {
        if (Rules.reveal(fight, roll)) {
          narrate(`W6: ${roll} · ${Rules.abilities[fight.faces[roll - 1]].name}.`);
          renderAfterAction();
        }
      });
      break;
    case "action": {
      const ability = Rules.abilities[fight.faces[fight.face - 1]];
      const [low, medium, high] = ability.impact;
      const outcomes = `${ability.effect}: 1–6 → ${low}, 7–15 → ${medium}, 16–20 → ${high}.`;
      const range = ability.range ? ` Reichweite: ${ability.range} ${ability.range === 1 ? "Feld" : "Felder"}.` : "";
      showStep(ability.name, outcomes + range);
      if (awaitingPower) {
        rollControl(20, roll => resolve("cast", roll));
        actions.append(button("Zurück zur Aktionswahl", () => {
          awaitingPower = false;
          renderAfterAction();
        }));
      } else {
        const cast = button("Einsetzen · W20", () => {
          if (diceMode.value === "virtual") resolve("cast", 1 + Math.floor(Math.random() * 20));
          else {
            awaitingPower = true;
            renderAfterAction();
          }
        }, true);
        const melee = button("Schneller Schlag · 3 Schaden", () => resolve("jab"));
        const ranged = button("Kieselwurf · 1 Schaden", () => resolve("sling"));
        for (const [control, candidate] of [[cast, ability], [melee, Rules.jab], [ranged, Rules.sling]]) {
          const reason = Rules.targeting(fight, candidate);
          if (reason) {
            control.disabled = true;
            control.textContent += ` · ${reason}`;
          }
        }
        actions.append(cast, melee, ranged, button("Deckung · Blockt 2", () => resolve("brace")));
      }
      break;
    }
    case "respond":
    case "result":
      showStep(feedback.label, feedback.report);
      break;
    case "reward":
      showStep("Eine Würfelseite austauschen", rewardFace
        ? `Seite ${rewardFace} ist gewählt. Wähle ihre neue Fähigkeit für den Rückkampf.`
        : "Wähle unten eine Seite deines W6 aus.");
      Rules.rewards.forEach(id => {
        const ability = Rules.abilities[id];
        const control = button(`${ability.name} · ${ability.impact.join(" / ")} ${ability.effect}`, () => prepareRematch(id));
        control.disabled = rewardFace === null;
        actions.append(control);
      });
      break;
    case "lost":
      showStep("Du bist gefallen", fight.rematch
        ? "Du kannst den Rückkampf mit deiner neuen Würfelbelegung erneut angehen."
        : "Du kannst den Kampf mit vollen Lebenspunkten erneut versuchen.");
      actions.append(button("Kampf erneut versuchen", () => startFight(fight.faces, fight.rematch), true));
      break;
    case "won":
      showStep("Die Ruine gehört dir", "Du kannst mit diesem W6 noch einmal antreten oder mit der ursprünglichen Belegung neu anfangen.");
      actions.append(button("Rückkampf wiederholen", () => startFight(fight.faces, true), true));
      break;
  }
}

get("restart").addEventListener("click", reset);
diceMode.addEventListener("change", () => {
  if (awaitingPower) awaitingPower = false;
  render();
});
arena.addEventListener("click", event => {
  const rect = arena.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * arena.width / Ruin.size);
  const y = Math.floor((event.clientY - rect.top) / rect.height * arena.height / Ruin.size);
  moveTo({ x, y });
});
document.querySelectorAll("[data-move]").forEach(control => {
  control.addEventListener("click", () => step(control.dataset.move));
});
document.addEventListener("keydown", event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.target.matches("input, select, textarea")) return;
  const direction = keys[event.key.toLowerCase()];
  if (!direction) return;
  event.preventDefault();
  step(direction);
});

narrate("Du betrittst die Moosruine.");
render();
