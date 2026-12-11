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
let cache = null;
let rerollTarget = null;
let rewardFace = null;
let rewardAbility = null;
let inspectedAbility = null;
let inspectedFace = null;
let feedback = null;

function narrate(message) {
  const entry = document.createElement("li");
  entry.textContent = message;
  log.append(entry);
  log.scrollTop = log.scrollHeight;
}

const virtualRoll = sides => 1 + Math.floor(Math.random() * sides);

function renderAfterAction() {
  render();
  (actions.querySelector("input") || get("stage")).focus({ preventScroll: true });
}

function startFight(opponent) {
  fight = Rules.beginFight({ faces: deck, hero: health, stats, opponent });
  feedback = null;
  rerollTarget = null;
  clearRewardSelection();
  narrate(`${opponent.name} stellt sich dir entgegen.`);
  renderAfterAction();
}

function enterLevel() {
  level = Ruin.levels[floorIndex];
  hero = { ...level.start };
  known = new Set();
  cleared = new Set();
  cache = null;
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
  rerollTarget = null;
  clearRewardSelection();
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
  const enemy = Ruin.nearbyEnemy(level, next, cleared);
  if (enemy) {
    startFight(enemy);
    return;
  }
  const object = level.objects.find(item => item.x === next.x && item.y === next.y && !cleared.has(item));
  notice = "";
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
  if (object?.type === "inscription") {
    notice = object.text;
    narrate(notice);
  }
  if (object?.type === "cache") {
    const guardDown = level.objects.some(item => item.id === object.guard && cleared.has(item));
    if (guardDown) {
      cache = object;
      journey = "reward";
      clearRewardSelection();
      narrate("Du findest einen Waffenvorrat im Nordgang.");
      renderAfterAction();
      return;
    }
    notice = "Der Moosling bewacht den Vorrat.";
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

const rollTargets = {
  w6: ["w6"],
  w20: ["w20"],
  both: ["w6", "w20"],
};

function realDice(target) {
  return rollTargets[target].filter(key => diceMode.value === "physical" ||
    (diceMode.value === "mixed" && key === "w20"));
}

function rollControl(target, label, handler) {
  const keys = rollTargets[target];
  const manual = realDice(target);
  const inputs = {};
  const collect = () => Object.fromEntries(keys.map(key =>
    [key, inputs[key] ? inputs[key].valueAsNumber : virtualRoll(Rules.dice[key])]));
  if (!manual.length) {
    actions.append(button(label, () => handler(collect()), true));
    return;
  }

  const form = document.createElement("form");
  form.className = "manual";
  const fields = document.createElement("div");
  fields.className = "roll-fields";
  for (const key of manual) {
    const sides = Rules.dice[key];
    const field = document.createElement("label");
    field.textContent = `W${sides} · 1–${sides}`;
    const input = document.createElement("input");
    input.id = `roll-${key}`;
    input.type = "number";
    input.inputMode = "numeric";
    input.min = 1;
    input.max = sides;
    input.step = 1;
    input.required = true;
    inputs[key] = input;
    field.append(input);
    fields.append(field);
  }
  const submit = document.createElement("button");
  submit.textContent = "Wurf übernehmen";
  submit.className = "primary";
  submit.type = "submit";
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (manual.every(key => Rules.validRoll(inputs[key].valueAsNumber, Rules.dice[key]))) handler(collect());
  });
  form.append(fields, submit);
  actions.append(form);
}

function commitRound(values) {
  if (!Rules.commitRoll(fight, values)) return;
  if (fight.veto) {
    narrate(`W6 ${values.w6} · W20 ${values.w20}`);
    renderAfterAction();
  } else {
    resolve();
  }
}

function commitVeto(target, values) {
  if (!Rules.reroll(fight, target, values)) return;
  const rolls = rollTargets[target].map(key => `W${Rules.dice[key]}: ${values[key]}`);
  narrate(`Veto · ${rolls.join(", ")} neu geworfen.`);
  resolve();
}

function showStep(title, description) {
  get("stage").textContent = title;
  get("instruction").textContent = description;
}

function resolve() {
  const result = Rules.resolve(fight);
  if (!result) return;
  feedback = result;
  rerollTarget = null;
  narrate(result.player);
  narrate(result.enemy);
  renderAfterAction();
}

function setHealth(id, amount, max) {
  get(`${id}-hp`).max = max;
  get(`${id}-hp`).value = amount;
  get(`${id}-text`).textContent = `${amount}/${max} LP`;
}

function offeredAbilities() {
  if (cache) return cache.rewards;
  return fight?.phase === "reward" ? fight.opponent.rewards ?? Rules.rewards : [];
}

function clearRewardSelection() {
  rewardFace = null;
  rewardAbility = null;
  inspectedAbility = null;
  inspectedFace = null;
}

function renderFaces() {
  faces.replaceChildren();
  deck.forEach((id, index) => {
    const ability = Rules.abilities[id];
    const item = document.createElement("li");
    const number = index + 1;
    const canReplace = offeredAbilities().length > 0;
    const face = button("", () => {
      inspectedAbility = id;
      inspectedFace = number;
      if (canReplace) rewardFace = number;
      render();
      faces.children[index].firstElementChild.focus();
    });
    face.classList.add("face");
    face.classList.toggle("active", !canReplace && fight?.roll?.w6 === number);
    face.setAttribute("aria-pressed", String((canReplace ? rewardFace : inspectedFace) === number));
    face.setAttribute("aria-controls", "ability-inspector");
    const top = document.createElement("span");
    top.className = "face-top";
    top.textContent = number;
    const icon = document.createElement("span");
    icon.className = "face-symbol";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = ability.symbol;
    top.append(icon);
    const values = document.createElement("span");
    values.className = "face-values";
    values.textContent = `${Rules.impact(ability, stats).join(" / ")} ${ability.effect}`;
    face.append(top, ability.name, values);
    if (ability.trait) {
      const trait = document.createElement("span");
      trait.className = "face-values";
      trait.textContent = ability.trait;
      face.append(trait);
      face.title = ability.detail;
    }
    item.append(face);
    faces.append(item);
  });
}

function leaveBattle() {
  cleared.add(fight.opponent);
  health = fight.hero;
  notice = fight.opponent.guardian ? "Das Siegel am Ausgang ist gebrochen." : `${fight.opponent.name} ist besiegt.`;
  if (fight.phase === "reward" && rewardAbility) {
    inspectedAbility = null;
    inspectedFace = null;
  }
  fight = null;
  feedback = null;
  renderAfterAction();
}

function renderAbilityInspector() {
  const panel = get("ability-inspector");
  const confirm = get("confirm-reward");
  const ability = Rules.abilities[inspectedAbility];
  panel.hidden = !ability;
  confirm.hidden = !offeredAbilities().includes(rewardAbility) || !rewardFace;
  if (!ability) return;
  get("inspected-name").textContent = ability.name;
  get("inspected-detail").textContent = ability.detail;
  const tiers = get("inspected-tiers");
  tiers.replaceChildren();
  Rules.impact(ability, stats).forEach((amount, index) => {
    const row = document.createElement("div");
    const range = document.createElement("dt");
    range.textContent = ["W20: 1–6", "W20: 7–15", "W20: 16–20"][index];
    const value = document.createElement("dd");
    value.textContent = `${amount} ${ability.effect}`;
    row.append(range, value);
    tiers.append(row);
  });
  if (!confirm.hidden) {
    confirm.textContent = `Seite ${rewardFace} durch ${Rules.abilities[rewardAbility].name} ersetzen`;
  }
}

function replaceFace(id) {
  const previous = Rules.abilities[deck[rewardFace - 1]].name;
  deck[rewardFace - 1] = id;
  narrate(`Seite ${rewardFace}: ${previous} → ${Rules.abilities[id].name}.`);
  finishReward();
}

function finishReward(take = true) {
  if (!cache) {
    leaveBattle();
    return;
  }
  if (take) cleared.add(cache);
  notice = take ? "Du hast den W6 für den Wächter umgerüstet." : "Der Waffenvorrat bleibt im Nordgang.";
  cache = null;
  journey = "explore";
  clearRewardSelection();
  renderAfterAction();
}

function render() {
  const phase = fight?.phase ?? journey;
  const inCombat = phase === "ability" || phase === "action";
  const battle = get("battle");
  battle.hidden = !fight;
  get("map-frame").hidden = Boolean(fight);
  const vitals = get("vitals");
  const vitalsMount = get(fight ? "battle-vitals" : "explore-vitals");
  if (vitals.parentElement !== vitalsMount) vitalsMount.append(vitals);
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
    setHealth("enemy", fight.enemy, fight.opponent.health);
  }
  get("level-stat").textContent = floorIndex + 1;
  get("initiative-stat").textContent = stats.initiative;
  get("damage-stat").textContent = `+${stats.damage}`;
  get("restart").hidden = false;
  get("controls-help").parentElement.hidden = phase !== "explore";
  const opening = get("opening");
  opening.hidden = !inCombat || fight.intent.name !== "Eröffnungszug";
  diceMode.disabled = phase === "action";
  const battleEffects = get("battle-effects");
  battleEffects.textContent = inCombat ? `Veto: ${fight.veto}/1` : "";
  const armor = get("armor-status");
  armor.hidden = !(inCombat && fight.armor);
  armor.textContent = armor.hidden ? "" : `${fight.armor} Rüstung · ${fight.armorTurns} ${fight.armorTurns === 1 ? "Gegneraktion" : "Gegneraktionen"}`;
  const burn = get("burn-status");
  burn.hidden = !(inCombat && fight.burnTurns);
  burn.textContent = burn.hidden ? "" : `Brand · ${fight.burnTurns} ${fight.burnTurns === 1 ? "Gegneraktion" : "Gegneraktionen"}`;
  battleEffects.hidden = !inCombat;
  actions.replaceChildren();
  renderFaces();
  renderAbilityInspector();

  switch (phase) {
    case "explore":
      showStep(level.name, notice || "Erkunde die Ruine und suche nach dem Ausgang.");
      break;
    case "ability":
      showStep("W6 und W20", diceMode.value === "physical" ? "Wirf beide Würfel und trage beide Zahlen ein."
        : diceMode.value === "mixed" ? "Trage deinen W20 ein. Der virtuelle W6 fällt beim Übernehmen."
        : "Der W6 wählt die Fähigkeit. Der W20 bestimmt ihre Wirkung.");
      rollControl("both", "W6 und W20 gemeinsam würfeln", commitRound);
      break;
    case "action": {
      const ability = Rules.abilityFor(fight);
      const { w6, w20 } = fight.roll;
      const summary = `${Rules.rolledAmount(fight)} ${ability.effect}.`;
      showStep(`W6 ${w6} · W20 ${w20} · ${ability.name}`, [summary, ability.detail].filter(Boolean).join(" "));
      if (rerollTarget) {
        const target = rerollTarget;
        rollControl(target, "Neu würfeln und auslösen", values => commitVeto(target, values));
        actions.append(button("Zurück zum Wurf", () => {
          rerollTarget = null;
          renderAfterAction();
        }));
      } else {
        actions.append(button("Auslösen", resolve, true));
        if (fight.veto) {
          const options = document.createElement("div");
          options.className = "veto-options";
          options.setAttribute("role", "group");
          options.setAttribute("aria-label", "Veto: Würfel neu werfen");
          for (const [target, label] of [["w6", "W6 neu"], ["w20", "W20 neu"], ["both", "Beide neu"]]) {
            options.append(button(label, () => {
              if (!realDice(target).length) {
                commitVeto(target, Object.fromEntries(rollTargets[target].map(key => [key, virtualRoll(Rules.dice[key])])));
                return;
              }
              rerollTarget = target;
              renderAfterAction();
              actions.querySelector("input, .primary")?.focus({ preventScroll: true });
            }));
          }
          actions.append(options);
        }
      }
      break;
    }
    case "reward": {
      const offers = offeredAbilities();
      if (!offers.length) {
        showStep("Moosling besiegt", "Der Waffenvorrat im Nordgang ist frei.");
        actions.append(button("Weiter erkunden", () => finishReward(false), true));
        break;
      }
      showStep(cache ? "Waffenvorrat" : "Eine Würfelseite austauschen", rewardFace
        ? `Seite ${rewardFace}: ${Rules.abilities[deck[rewardFace - 1]].name}.`
        : "Sieh dir die neuen Fähigkeiten an und wähle eine Seite deines W6.");
      for (const id of offers) {
        const ability = Rules.abilities[id];
        const control = button(`${ability.name} ansehen`, () => {
          rewardAbility = id;
          inspectedAbility = id;
          inspectedFace = null;
          render();
          get(`reward-${id}`).focus();
        });
        control.id = `reward-${id}`;
        control.setAttribute("aria-pressed", String(rewardAbility === id));
        control.setAttribute("aria-controls", "ability-inspector");
        actions.append(control);
      }
      actions.append(button(cache ? "Später ansehen" : "Weiter erkunden", () => finishReward(false)));
      break;
    }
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
get("confirm-reward").addEventListener("click", () => {
  if (rewardFace && offeredAbilities().includes(rewardAbility)) replaceFace(rewardAbility);
});
diceMode.addEventListener("change", () => {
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
