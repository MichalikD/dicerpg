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

const upgrades = [
  { stat: "initiative", amount: 2, label: "Initiative +2 · Freier Eröffnungszug bei höherem Wert" },
  { stat: "damage", amount: 1, label: "Grundschaden +1 · Für jeden eigenen Treffer" },
  { stat: "life", amount: 5, label: "Max. Leben +5 · Mehr LP pro Kampf" },
];

let floorIndex = 0;
let level = Ruin.levels[floorIndex];
let hero = { ...level.start };
let stats = { ...Rules.baseStats };
let health = stats.life;
let deck = [...Rules.initialFaces];
let known = new Set();
let cleared = new Set();
let notice = "";
let journey = "explore";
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

function startFight(opponent) {
  fight = Rules.beginFight({ faces: deck, hero: health, stats, opponent });
  feedback = null;
  awaitingPower = false;
  rewardFace = null;
  narrate(`${opponent.name} stellt sich dir entgegen.`);
  renderAfterAction();
}

function enterLevel() {
  level = Ruin.levels[floorIndex];
  hero = { ...level.start };
  known = new Set();
  cleared = new Set();
  notice = "";
  journey = "explore";
  narrate(`Du betrittst Ebene ${floorIndex + 1}: ${level.name}.`);
  renderAfterAction();
}

function reset() {
  floorIndex = 0;
  stats = { ...Rules.baseStats };
  health = stats.life;
  deck = [...Rules.initialFaces];
  fight = null;
  feedback = null;
  awaitingPower = false;
  rewardFace = null;
  log.replaceChildren();
  enterLevel();
}

function exitUnlocked() {
  return level.objects.every(object => !object.guardian || cleared.has(object));
}

function step(direction) {
  const [dx, dy] = directions[direction];
  moveTo({ x: hero.x + dx, y: hero.y + dy });
}

function moveTo(next) {
  const distance = Math.abs(hero.x - next.x) + Math.abs(hero.y - next.y);
  if (fight || journey !== "explore" || distance !== 1 || !Ruin.walkable(level, next.x, next.y)) return;
  const object = level.objects.find(item => item.x === next.x && item.y === next.y && !cleared.has(item));
  notice = "";
  if (object?.type === "enemy") {
    startFight(object);
    return;
  }
  hero = next;
  if (object?.type === "chest") {
    const restored = Math.min(7, stats.life - health);
    if (restored) {
      health += restored;
      cleared.add(object);
      notice = `In der Truhe findest du einen Trank. Du gewinnst ${restored} LP zurück.`;
      narrate(notice);
    } else {
      notice = "In der Truhe liegt ein Heiltrank. Du kannst ihn später holen.";
    }
  }
  if (object?.type === "exit") {
    if (!exitUnlocked()) {
      notice = "Der Ausgang ist versiegelt. Besiege den Wächter dieser Ebene.";
    } else {
      journey = floorIndex + 1 < Ruin.levels.length ? "upgrade" : "finished";
      renderAfterAction();
      return;
    }
  }
  render();
}

function upgrade({ stat, amount, label }) {
  stats[stat] += amount;
  health = stats.life;
  floorIndex++;
  narrate(label);
  enterLevel();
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

function leaveBattle() {
  cleared.add(fight.opponent);
  health = fight.hero;
  notice = fight.opponent.guardian ? "Das Siegel am Ausgang ist gebrochen." : `${fight.opponent.name} ist besiegt.`;
  fight = null;
  feedback = null;
  renderAfterAction();
}

function replaceFace(id) {
  const previous = Rules.abilities[deck[rewardFace - 1]].name;
  deck[rewardFace - 1] = id;
  narrate(`Seite ${rewardFace}: ${previous} → ${Rules.abilities[id].name}.`);
  leaveBattle();
}

function render() {
  const phase = fight?.phase ?? journey;
  const inCombat = phase === "ability" || phase === "action";
  const battle = get("battle");
  battle.hidden = !fight;
  get("map-frame").hidden = Boolean(fight);
  if (fight) {
    Ruin.paintBattle(get("battle-art"), fight.opponent, fight.enemy === 0, floorIndex > 0);
    get("battle-name").textContent = fight.opponent.name;
    get("battle-round").textContent = inCombat ? `Runde ${fight.turn}` : phase === "reward" ? "Sieg" : "Niederlage";
  } else {
    const lit = Ruin.visibleTiles(level, hero);
    for (const tile of lit) known.add(tile);
    Ruin.paint(arena, level, hero, known, lit, cleared, exitUnlocked());
    get("encounter").textContent = `Ebene ${floorIndex + 1} · ${level.name}`;
  }
  get("map-event").hidden = !feedback;
  get("player-result").textContent = feedback?.player ?? "";
  get("enemy-result").textContent = feedback?.enemy ?? "";
  setHealth("hero", fight?.hero ?? health, stats.life);
  get("enemy-vitals").hidden = !fight;
  if (fight) {
    get("enemy-name").textContent = fight.opponent.name;
    setHealth("enemy", fight.enemy, fight.opponent.health);
  }
  get("stats").hidden = Boolean(fight);
  get("stats").textContent = `Initiative ${stats.initiative} · Grundschaden +${stats.damage}`;
  get("restart").hidden = false;
  get("controls-help").parentElement.hidden = phase !== "explore";
  get("die-area").hidden = !fight;
  const intent = get("intent");
  intent.hidden = !inCombat;
  if (inCombat) {
    const attack = fight.intent;
    const damage = Rules.enemyDamage(fight);
    intent.textContent = damage ? `${attack.name} · ${damage} Schaden`
      : attack.name === "Eröffnungszug" ? "Deine Initiative gibt dir einen freien Eröffnungszug."
      : `${fight.opponent.name} holt aus und greift diese Runde nicht an.`;
  }
  actions.replaceChildren();
  if (fight) renderFaces();

  switch (phase) {
    case "explore":
      showStep(level.name, notice || "Erkunde die Ruine und suche nach dem Ausgang.");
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
      const bonus = ability.effect === "Schaden" ? stats.damage : 0;
      const fallbackAmount = effect === "Schaden" ? amount + stats.damage : amount;
      showStep(`W6: ${fight.face} · ${ability.name}`, `W20: ${low + bonus}–${high + bonus} ${ability.effect}.`);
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
          button(`${name} · ${fallbackAmount} ${effect}`, () => resolve("fallback")),
        );
      }
      break;
    }
    case "reward":
      showStep("Eine Würfelseite austauschen", rewardFace
        ? `Wähle eine neue Fähigkeit für Seite ${rewardFace}.`
        : "Wähle unten eine Seite deines W6 aus oder erkunde weiter.");
      Rules.rewards.forEach(id => {
        const ability = Rules.abilities[id];
        const control = button(`${ability.name} · ${ability.impact.join(" / ")} ${ability.effect}`, () => replaceFace(id));
        control.disabled = rewardFace === null;
        actions.append(control);
      });
      actions.append(button("Weiter erkunden", leaveBattle));
      break;
    case "lost":
      showStep("Du bist gefallen", "Versuche den Kampf noch einmal mit vollen Lebenspunkten.");
      actions.append(button("Kampf erneut versuchen", () => {
        health = stats.life;
        startFight(fight.opponent);
      }, true));
      break;
    case "upgrade":
      showStep("Der Weg nach unten", "Wähle eine Aufwertung. Auf der nächsten Ebene startest du mit vollen LP.");
      for (const choice of upgrades) actions.append(button(choice.label, () => upgrade(choice)));
      break;
    case "finished":
      showStep("Ruine durchquert", "Du hast den Ausgang der versunkenen Kammern erreicht.");
      actions.append(button("Neue Erkundung", reset, true));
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

enterLevel();
