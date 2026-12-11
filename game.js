"use strict";

const get = id => document.getElementById(id);
const arena = get("map");
const actions = get("actions");
const faces = get("faces");
const diceMode = get("dice-mode");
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

const virtualRoll = sides => 1 + Math.floor(Math.random() * sides);

function revealFace(roll) {
  if (Rules.reveal(fight, roll)) {
    const ability = Rules.abilities[fight.faces[roll - 1]];
    narrate(`W6: ${roll} · ${ability.name}`);
  }
}

function autoRoll() {
  if (fight?.phase === "ability" && diceMode.value !== "physical") revealFace(virtualRoll(6));
}

function renderAfterAction() {
  autoRoll();
  render();
  (get("roll-value") || get("stage")).focus({ preventScroll: true });
}

function startFight(deck, rematch = false) {
  fight = Rules.beginFight(deck, rematch);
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
  moveTo(adjacent(direction, hero));
}

function moveTo(next) {
  const distance = Math.abs(hero.x - next.x) + Math.abs(hero.y - next.y);
  if (fight || distance !== 1 || !Ruin.walkable(next.x, next.y)) return;
  hero = next;
  if (Math.abs(hero.x - Ruin.enemy.x) + Math.abs(hero.y - Ruin.enemy.y) <= 3) startFight();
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
  const result = Rules.resolve(fight, action, roll);
  if (!result) return;
  feedback = result;
  awaitingPower = false;
  narrate(result.player);
  narrate(result.enemy);
  renderAfterAction();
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
  const inCombat = phase === "ability" || phase === "action";
  Ruin.paint(arena, hero, fight?.enemy === 0 ? null : Ruin.enemy);
  get("map-event").hidden = !feedback;
  get("player-result").textContent = feedback?.player ?? "";
  get("enemy-result").textContent = feedback?.enemy ?? "";
  get("encounter").textContent = inCombat
    ? `${fight.rematch ? "Rückkampf" : "Kampf"} · Runde ${fight.turn}`
    : { explore: "Erkundung", reward: "Sieg", won: "Rückkampf gewonnen", lost: "Niederlage" }[phase];
  setHealth("hero", fight?.hero ?? Rules.maxHealth.hero, Rules.maxHealth.hero);
  setHealth("enemy", fight?.enemy ?? Rules.maxHealth.enemy, Rules.maxHealth.enemy);
  get("restart").hidden = !fight;
  get("controls-help").parentElement.hidden = phase !== "explore";
  const intent = get("intent");
  intent.hidden = !inCombat;
  if (inCombat) {
    const attack = fight.intent;
    intent.textContent = attack.damage ? `Wächter: ${attack.name} · ${attack.damage} Schaden`
      : "Der Wächter holt aus und greift diese Runde nicht an.";
  }
  actions.replaceChildren();
  renderFaces();

  switch (phase) {
    case "explore":
      showStep("Weck den Steinwächter", "Geh in seine Nähe, um den ersten Kampf zu beginnen.");
      break;
    case "ability":
      showStep("W6", "Würfle deine Fähigkeit für diese Runde.");
      rollControl(6, roll => {
        revealFace(roll);
        renderAfterAction();
      });
      break;
    case "action": {
      const ability = Rules.abilities[fight.faces[fight.face - 1]];
      const { name, effect, amount } = fight.intent.fallback;
      const [low, , high] = ability.impact;
      showStep(`W6: ${fight.face} · ${ability.name}`, `W20: ${low}–${high} ${ability.effect}.`);
      if (awaitingPower) {
        rollControl(20, roll => resolve("cast", roll));
        actions.append(button("Zurück", () => {
          awaitingPower = false;
          renderAfterAction();
        }));
      } else {
        actions.append(
          button("Einsetzen · W20", () => {
            if (diceMode.value === "virtual") resolve("cast", virtualRoll(20));
            else {
              awaitingPower = true;
              renderAfterAction();
            }
          }, true),
          button(`${name} · ${amount} ${effect}`, () => resolve("fallback")),
        );
      }
      break;
    }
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
  awaitingPower = false;
  autoRoll();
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
  if (fight || event.ctrlKey || event.altKey || event.metaKey || event.target.matches("input, select, textarea")) return;
  const direction = keys[event.key.toLowerCase()];
  if (!direction) return;
  event.preventDefault();
  step(direction);
});

narrate("Du betrittst die Moosruine.");
render();
