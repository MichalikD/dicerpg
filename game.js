"use strict";

const get = id => document.getElementById(id);
const arena = get("map");
const actions = get("actions");
const faces = get("faces");
const diceMode = get("dice-mode");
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

const classes = [
  { name: "Abenteurer", faces: Rules.initialFaces, summary: "2 Klingenhiebe · 2 Feuerstöße · Schild · Heilung" },
  { name: "Schildwächter", faces: ["blade", "blade", "fire", "shield", "shield", "heal"],
    summary: "2 Klingenhiebe · Feuerstoß · 2 Schilde · Heilung" },
  { name: "Brandwirker", faces: ["fire", "fire", "fire", "blade", "shield", "heal"],
    summary: "3 Feuerstöße · Klingenhieb · Schild · Heilung" },
];
const shop = { copy: 4, abilities: ["blade", "fire", "shield", "heal"], finds: ["frost", "feint"] };

function shopAbilities() {
  return shopRoll ? [...shop.abilities, ...rolledOffers(shop.finds, shopRoll)] : shop.abilities;
}
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const abilityCap = 6;
let floorIndex = 0;
const runLevels = Ruin.createRun();
let floor = runLevels[0];
let level = floor.rooms[floor.entry];
let roomKnowledge = new Map();
let mapView = { x: 0, y: 0 };
let routeChoices = null;
let hero = { ...level.start };
let stats = { ...Rules.baseStats };
let health = stats.life;
let gold = 0;
let boughtItems = new Set();
let inventory = {};
let deck = [...Rules.initialFaces];
let collection = {};
let selectedSlot = null;
let returnFromDeck = "explore";
let known = new Set();
let cleared = new Set();
let notice = "";
let journey = "class";
let fight = null;
let chest = null;
let chestRolls = new Map();
let shopRoll = null;
let lastRoll = null;
let rollReveal = null;
let rerollTarget = null;
let rewardAbility = null;
let inspectedAbility = null;
let inspectedFace = null;
let feedback = null;
let battleLoot = "";
let playback = null;

const virtualRoll = sides => 1 + Math.floor(Math.random() * sides);

function renderAfterAction() {
  render();
  ((journey !== "shop" && actions.querySelector("input")) || get("stage")).focus({ preventScroll: true });
}

function startFight(opponent) {
  fight = Rules.beginFight({ faces: deck, hero: health, stats, opponent });
  feedback = null;
  battleLoot = "";
  lastRoll = null;
  rerollTarget = null;
  clearRewardSelection();

  renderAfterAction();
}

function enterRoom(id, arrival) {
  level = floor.rooms ? floor.rooms[id] : floor;
  hero = { ...(arrival ?? level.start) };
  if (!roomKnowledge.has(level)) roomKnowledge.set(level, new Set());
  known = roomKnowledge.get(level);
  routeChoices = null;
  notice = "";
  journey = "explore";
  renderAfterAction();
}

function enterLevel() {
  floor = runLevels[floorIndex];
  roomKnowledge = new Map();
  cleared = new Set();
  chest = null;
  chestRolls = new Map();
  shopRoll = null;
  enterRoom(floor.entry);
}

function reset() {
  floorIndex = 0;
  floor = runLevels[0];
  level = floor.rooms[floor.entry];
  roomKnowledge = new Map();
  routeChoices = null;
  get("combat-bag").close();
  hero = { ...level.start };
  stats = { ...Rules.baseStats };
  health = stats.life;
  gold = 0;
  known = new Set();
  cleared = new Set();
  notice = "";
  boughtItems = new Set();
  inventory = {};
  playback = null;
  rollReveal = null;
  lastRoll = null;
  deck = [...Rules.initialFaces];
  collection = {};
  selectedSlot = null;
  fight = null;
  chest = null;
  chestRolls = new Map();
  shopRoll = null;
  feedback = null;
  rerollTarget = null;
  journey = "class";
  clearRewardSelection();
  renderAfterAction();
}

function beginRun(selectedClass) {
  deck = [...selectedClass.faces];
  collection = {};
  for (const id of deck) collection[id] = (collection[id] ?? 0) + 1;

  enterLevel();
}

function collectAbility(id) {
  const count = collection[id] ?? 0;
  if (count >= abilityCap) return false;
  collection[id] = count + 1;

  return true;
}

function purchase(id) {
  const item = Rules.items[id];
  if (item) {
    if (boughtItems.has(id) || gold < item.price) return;
    gold -= item.price;
    inventory[id] = (inventory[id] ?? 0) + 1;
    boughtItems.add(id);
    notice = `${item.name} gekauft und eingepackt.`;
  } else {
    if (gold < shop.copy || !shopAbilities().includes(id) || !collectAbility(id)) return;
    gold -= shop.copy;
    inspectedAbility = id;
    inspectedFace = null;
    notice = `${Rules.abilities[id].name} ist jetzt in deiner Sammlung.`;
  }
  renderAfterAction();
}

function usableCombatItems() {
  if (playback || rollReveal || !["ability", "action"].includes(fight?.phase)) return [];
  return Object.keys(inventory).filter(id => inventory[id] &&
    Rules.canUseItem(id, fight.hero, stats.life, true));
}

function renderItemActions() {
  const count = Object.values(inventory).reduce((total, current) => total + current, 0);
  if (!count) return;
  const control = button(`Tasche (${count})`, openCombatBag);
  control.setAttribute("aria-haspopup", "dialog");
  actions.append(control);
}

function openCombatBag() {
  const dialog = get("combat-bag");
  const items = get("combat-items");
  const available = usableCombatItems();
  items.replaceChildren();
  for (const [id, count] of Object.entries(inventory)) {
    if (!count) continue;
    const item = Rules.items[id];
    const control = button(`${item.name} einsetzen (${count}) · ${item.summary}`, () => {
      dialog.close();
      resolve(id);
    });
    control.disabled = !available.includes(id);
    items.append(control);
  }
  dialog.showModal();
}

function drinkPotion() {
  if (fight || !inventory.potion || health === stats.life) return;
  const recovery = Rules.potionRecovery(health, stats.life);
  inventory.potion--;
  health += recovery;
  notice = `Du trinkst einen Heiltrank und erhältst ${recovery} LP zurück.`;

  renderAfterAction();
}

function renderInventory() {
  const panel = get("inventory");
  const list = get("inventory-items");
  const entries = Object.entries(inventory).filter(([, count]) => count > 0);
  panel.hidden = !entries.length || journey === "class";
  list.replaceChildren();
  for (const [id, count] of entries) {
    const item = Rules.items[id];
    if (!fight && id === "potion" && (journey === "explore" || journey === "shop")) {
      const use = button(`Heiltrank trinken (${count}) · ${item.summary}`, drinkPotion);
      use.disabled = health === stats.life;
      list.append(use);
    } else {
      const info = document.createElement("span");
      info.textContent = `${count}× ${item.name} · ${item.summary}`;
      list.append(info);
    }
  }
}

function openDeck() {
  returnFromDeck = journey;
  journey = "deck";
  selectedSlot = null;
  clearRewardSelection();
  renderAfterAction();
}

function leaveDeck() {
  journey = returnFromDeck;
  selectedSlot = null;
  clearRewardSelection();
  renderAfterAction();
}

function equipped(id) {
  return deck.filter(face => face === id).length;
}

function equip(id) {
  if (journey !== "deck" || selectedSlot === null || equipped(id) >= (collection[id] ?? 0)) return;
  deck[selectedSlot] = id;
  inspectedAbility = id;
  renderAfterAction();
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
  if (object?.type === "inscription") notice = object.text;
  if (object?.type === "fork") {
    routeChoices = object.choices;
    journey = "route";
    renderAfterAction();
    return;
  }
  if (object?.type === "door") {
    if (!object.guarded || exitUnlocked()) {
      enterRoom(object.to, object.arrival);
      return;
    }
    notice = "Der Moosling versperrt den Ausgang.";
  }
  if (object?.type === "spring" && health < stats.life) {
    const recovered = Math.min(6, stats.life - health);
    health += recovered;
    cleared.add(object);
    notice = `Die Moosquelle stellt ${recovered} LP wieder her.`;
  } else if (object?.type === "spring") {
    notice = "Du hast bereits volle LP.";
  }
  if (object?.type === "chest" || object?.type === "cache") {
    const guardDown = !object.guard || level.objects.some(item => item.id === object.guard && cleared.has(item));
    if (guardDown) {
      chest = object;
      journey = chestRolls.has(object) ? "reward" : "chest";
      clearRewardSelection();
      renderAfterAction();
      return;
    }
    notice = "Der Moosling bewacht den Vorrat.";
  }
  if (object?.type === "exit") {
    if (!exitUnlocked()) {
      notice = "Der Ausgang ist versiegelt. Besiege den Wächter dieser Ebene.";
    } else {
      boughtItems = new Set();
      journey = floorIndex + 1 < runLevels.length ? "shop" : "finished";
      renderAfterAction();
      return;
    }
  }
  render();
}

function upgrade({ stat, amount, label }) {
  stats[stat] += amount;
  if (stat === "life") health += amount;
  floorIndex++;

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

function rollControl(target, label, handler, primary = true) {
  const keys = rollTargets[target];
  const manual = realDice(target);
  const inputs = {};
  const collect = () => Object.fromEntries(keys.map(key =>
    [key, inputs[key] ? inputs[key].valueAsNumber : virtualRoll(Rules.dice[key])]));
  if (!manual.length) {
    actions.append(button(label, () => handler(collect()), primary));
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
  submit.textContent = primary ? "Wurf übernehmen" : label;
  submit.classList.toggle("primary", primary);
  submit.type = "submit";
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (manual.every(key => Rules.validRoll(inputs[key].valueAsNumber, Rules.dice[key]))) handler(collect());
  });
  form.append(fields, submit);
  actions.append(form);
}

async function revealRoll(target, next) {
  const manual = realDice(target);
  const reveal = { ...fight.roll };
  const virtual = Object.fromEntries(rollTargets[target].filter(key => !manual.includes(key))
    .map(key => [key, reveal[key]]));
  if (Object.keys(virtual).length && !reducedMotion.matches) {
    rollReveal = reveal;
    render();
    await DiceAnimation.play(get("battle-dice"), virtual, 460, () => rollReveal === reveal);
    if (rollReveal !== reveal) return;
    rollReveal = null;
  }
  lastRoll = reveal;
  next();
}

function commitRound(values) {
  if (!fight || rollReveal || !Rules.commitRoll(fight, values)) return;
  revealRoll("both", () => {
    if (fight.veto || usableCombatItems().length) renderAfterAction();
    else resolve();
  });
}

function commitVeto(target, values) {
  if (!fight || rollReveal || !Rules.reroll(fight, target, values)) return;
  rerollTarget = null;
  revealRoll(target, () => {
    if (usableCombatItems().length) renderAfterAction();
    else resolve();
  });
}

function rolledOffers(options, w20) {
  return Rules.rollTier(w20) === 2 ? options : [options[(w20 - 1) % options.length]];
}

function openChest({ w20 }) {
  if (journey !== "chest" || !chest || chestRolls.has(chest)) return;
  chestRolls.set(chest, w20);
  if (chest.type === "chest") {
    const id = chest.item ?? "potion";
    inventory[id] = (inventory[id] ?? 0) + 1;
    cleared.add(chest);
    notice = `${Rules.items[id].name} eingepackt.`;
  }
  journey = "reward";
  renderAfterAction();
}

function stockShop({ w20 }) {
  if (journey !== "shop" || shopRoll) return;
  shopRoll = w20;
  renderAfterAction();
}

function rollText(roll) {
  return [roll.w6 && `W6 ${roll.w6}`, `W20 ${roll.w20}`].filter(Boolean).join(" · ");
}

function showStep(title, description) {
  get("stage").textContent = title;
  get("instruction").textContent = description;
}

async function resolve(itemId = null) {
  if (playback || rollReveal || (itemId && !usableCombatItems().includes(itemId))) return;
  const result = Rules.resolve(fight, Math.random, itemId);
  if (!result) return;
  if (itemId) inventory[itemId]--;
  rerollTarget = null;
  const sequence = { round: result.round, frame: null, shown: result.before, impact: false };
  playback = sequence;
  for (const frame of result.frames) {
    sequence.frame = frame;
    sequence.impact = false;
    sequence.rollLanded = false;
    render();
    if (frame.actor === "enemy" && frame.roll) {
      if (!reducedMotion.matches) {
        await DiceAnimation.play(get("battle-dice"), frame.roll, 320, () => playback === sequence, true);
        if (playback !== sequence) return;
      }
      sequence.rollLanded = true;
      render();
    }
    await animateAction(sequence, frame);
    if (playback !== sequence) return;
  }
  playback = null;
  feedback = result;

  if (fight.phase === "reward") {
    gold += fight.opponent.gold;
    const choices = battleRewards();
    if (choices.length === 1 && collectAbility(choices[0])) {
      battleLoot = `${Rules.abilities[choices[0]].name} zur Sammlung hinzugefügt.`;
    }
  }
  renderAfterAction();
}

function animateAction(sequence, frame) {
  const reduced = reducedMotion.matches;
  const duration = reduced ? 650 : frame.actor === "enemy" ? 800 : frame.actor ? 950 : 900;
  const motionAt = .12;
  const impactAt = frame.actor ? .42 : .37;
  return new Promise(done => {
    let start;
    function draw(timestamp) {
      if (playback !== sequence) {
        done();
        return;
      }
      start ??= timestamp;
      const progress = Math.min(1, (timestamp - start) / duration);
      if (!sequence.impact && progress >= impactAt) {
        sequence.impact = true;
        sequence.shown = frame;
        render();
        if (frame.impactText && !reduced) {
          get("battle-value").animate([
            { opacity: 0, transform: "translateY(7px) scale(.9)" },
            { opacity: 1, transform: "translateY(0) scale(1)" },
            { opacity: 1, transform: "translateY(-8px) scale(1)" },
          ], { duration: Math.round(duration * (1 - impactAt)), easing: "ease-out" });
        }
      }
      if (!reduced && frame.actor) {
        const swing = progress < impactAt ? Math.max(0, progress - motionAt) / (impactAt - motionAt)
          : (1 - progress) / (1 - impactAt);
        const impulse = Math.round(swing * 17);
        const pose = frame.actor === "hero" ? { hero: impulse, enemy: sequence.impact ? Math.ceil(impulse / 3) : 0 }
          : { enemy: -impulse, hero: sequence.impact ? -Math.ceil(impulse / 3) : 0 };
        Ruin.paintBattle(get("battle-art"), fight.opponent, false, floorIndex > 0, pose);
      }
      if (progress === 1) done();
      else requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  });
}

function setHealth(id, amount, max) {
  get(`${id}-hp`).max = max;
  get(`${id}-hp`).value = amount;
  get(`${id}-text`).textContent = `${amount}/${max} LP`;
}

function offeredAbilities() {
  if (chest) {
    const w20 = chestRolls.get(chest);
    if (!w20) return [];
    if (chest.type === "cache") return rolledOffers(chest.rewards, w20);
    return Rules.rollTier(w20) === 2 ? ["feint", "heal"] : [];
  }
  return [];
}

function battleRewards() {
  return (fight.opponent.rewards ?? []).filter(id => (collection[id] ?? 0) < abilityCap);
}

function clearRewardSelection() {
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
    const editing = journey === "deck";
    const face = button("", () => {
      rewardAbility = null;
      inspectedAbility = id;
      inspectedFace = number;
      if (editing) selectedSlot = index;
      render();
      faces.children[index].firstElementChild.focus();
    });
    face.classList.add("face");
    face.classList.toggle("active", lastRoll?.w6 === number && Boolean(fight));
    face.setAttribute("aria-pressed", String(editing ? selectedSlot === index : inspectedFace === number));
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

function leaveBattle(loot = battleLoot) {
  cleared.add(fight.opponent);
  health = fight.hero;
  notice = fight.opponent.guardian ? "Das Siegel am Ausgang ist gebrochen." : `${fight.opponent.name} ist besiegt.`;
  if (loot) notice += ` ${loot}`;
  clearRewardSelection();
  fight = null;
  feedback = null;
  renderAfterAction();
}

function renderAbilityInspector() {
  const panel = get("ability-inspector");
  const confirm = get("confirm-reward");
  const ability = Rules.abilities[inspectedAbility];
  panel.hidden = !ability;
  const shopPreview = journey === "shop" && inspectedAbility === rewardAbility && shopAbilities().includes(rewardAbility);
  confirm.hidden = !shopPreview && !offeredAbilities().includes(rewardAbility);
  const atCap = (collection[rewardAbility] ?? 0) >= abilityCap;
  confirm.disabled = atCap || (shopPreview && gold < shop.copy);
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
    const name = Rules.abilities[rewardAbility].name;
    confirm.textContent = atCap ? "Bereits sechs Kopien gesammelt"
      : shopPreview ? `${name} kaufen · ${shop.copy} Gold` : `${name} aufnehmen`;
  }
}

function finishReward(take = true) {
  if (take) {
    cleared.add(chest);
    notice = "Der Fund ist in deiner Sammlung. Du kannst jetzt deinen W6 umbauen.";
  } else if (chest.type === "cache") {
    notice = "Der Waffenvorrat bleibt mit demselben Wurfergebnis zurück.";
  }
  chest = null;
  journey = "explore";
  clearRewardSelection();
  renderAfterAction();
}

function render() {
  const phase = playback ? "resolving" : rollReveal ? "revealing" : fight?.phase ?? journey;
  const inCombat = ["ability", "action", "revealing", "resolving"].includes(phase);
  const game = get("game");
  game.dataset.phase = phase;
  game.toggleAttribute("data-combat", Boolean(fight));
  game.toggleAttribute("data-manual", diceMode.value !== "virtual");
  get("dice-display").hidden = !fight;
  for (const key of ["w6", "w20"]) {
    get(`last-${key}`).textContent = lastRoll?.[key] ?? "–";
  }
  const frame = playback?.frame;
  const displayed = playback?.shown ?? fight;
  const battle = get("battle");
  battle.hidden = !fight;
  get("map-frame").hidden = Boolean(fight);
  const vitals = get("vitals");
  const vitalsMount = get(fight ? "battle-vitals" : "explore-vitals");
  if (vitals.parentElement !== vitalsMount) vitalsMount.append(vitals);
  if (fight) {
    Ruin.paintBattle(get("battle-art"), fight.opponent, !frame && fight.enemy === 0, floorIndex > 0);
    get("battle-name").textContent = fight.opponent.name;
    get("battle-round").textContent = inCombat ? `Runde ${playback?.round ?? fight.turn}` : phase === "reward" ? "Sieg" : "Niederlage";
  } else {
    paintMap();
    get("encounter").textContent = phase === "class" ? "Neuer Lauf" : `Ebene ${floorIndex + 1} · ${level.name}`;
  }
  const cue = get("battle-cue");
  const value = get("battle-value");
  const rollBadge = get("battle-roll");
  rollBadge.hidden = !frame?.roll || frame.actor !== "enemy" || !playback?.rollLanded || playback.impact;
  rollBadge.textContent = frame?.roll ? rollText(frame.roll) : "";
  rollBadge.dataset.target = "enemy";
  cue.textContent = frame ? [frame.text, playback.impact ? frame.impactText : ""].filter(Boolean).join(" · ")
    : feedback ? "" : `${fight?.opponent.name ?? ""} stellt sich dir entgegen.`;
  get("map-event").classList.toggle("live-turn", Boolean(frame));
  value.hidden = !playback?.impact || !frame?.impactText;
  value.textContent = frame?.impactText ?? "";
  value.dataset.target = frame?.target ?? "";
  value.dataset.tone = frame?.tone ?? "";
  get("map-event").hidden = !fight;
  get("player-result").textContent = !frame && feedback
    ? `Letzter Zug · Runde ${feedback.round} · ${feedback.player}` : "";
  get("enemy-result").textContent = frame ? "" : feedback?.enemy ?? "";
  setHealth("hero", displayed?.hero ?? health, stats.life);
  get("enemy-vitals").hidden = !fight;
  if (fight) {
    setHealth("enemy", displayed.enemy, fight.opponent.health);
  }
  get("level-stat").textContent = floorIndex + 1;
  get("initiative-stat").textContent = stats.initiative;
  get("damage-stat").textContent = `+${stats.damage}`;
  get("gold-stat").textContent = gold;
  get("restart").hidden = phase === "class";
  get("die-area").hidden = phase === "class";
  get("edit-deck").hidden = phase !== "explore" && phase !== "shop";
  get("controls-help").parentElement.hidden = phase !== "explore";
  const opening = get("opening");
  opening.hidden = !inCombat || Boolean(playback) || fight.intent.name !== "Eröffnungszug";
  diceMode.disabled = phase === "action" || phase === "resolving" || phase === "revealing";
  const battleEffects = get("battle-effects");
  battleEffects.textContent = inCombat ? `Veto: ${fight.veto}/1` : "";
  const armor = get("armor-status");
  armor.hidden = !(inCombat && displayed.armor);
  armor.textContent = armor.hidden ? "" : `${displayed.armor} Rüstung · ${displayed.armorTurns} ${displayed.armorTurns === 1 ? "Gegneraktion" : "Gegneraktionen"}`;
  const burn = get("burn-status");
  burn.hidden = !(inCombat && displayed.burnTurns);
  burn.textContent = burn.hidden ? "" : `Brand · ${displayed.burnTurns} ${displayed.burnTurns === 1 ? "Gegneraktion" : "Gegneraktionen"}`;
  battleEffects.hidden = !inCombat;
  const focus = get("focus-status");
  focus.hidden = !(inCombat && displayed.focus);
  focus.textContent = focus.hidden ? "" : `Vorbereitet · nächster Treffer +${displayed.focus}`;
  actions.replaceChildren();
  renderFaces();
  renderAbilityInspector();
  renderInventory();

  switch (phase) {
    case "class":
      showStep("Startwürfel wählen", "Drei Ebenen bis zum Wurzelkoloss.");
      for (const candidate of classes) {
        actions.append(button(`${candidate.name} · ${candidate.summary}`, () => beginRun(candidate)));
      }
      break;
    case "explore":
      showStep(level.name, notice || "Erkunde die Ruine und suche nach dem Ausgang.");
      break;
    case "route":
      showStep("Weggabelung", "Beide Wege führen zum Osttor. Sobald du einen Gang betrittst, schließt sich der Rückweg.");
      for (const route of routeChoices) {
        const choice = button(route.label, () => enterRoom(route.to));
        choice.title = route.description;
        actions.append(choice);
      }
      actions.append(button("Zurück zur Halle", () => {
        routeChoices = null;
        journey = "explore";
        renderAfterAction();
      }));
      break;
    case "revealing":
      showStep("Würfel fliegen", "");
      break;
    case "resolving":
      showStep("", "");
      break;
    case "ability":
      showStep("W6 und W20", diceMode.value === "physical" ? "Wirf beide Würfel und trage beide Zahlen ein."
        : diceMode.value === "mixed" ? "Trage deinen W20 ein. Der virtuelle W6 fällt beim Übernehmen."
        : "Der W6 wählt die Fähigkeit. Der W20 bestimmt ihre Wirkung.");
      rollControl("both", "W6 und W20 gemeinsam würfeln", commitRound);
      renderItemActions();
      break;
    case "action": {
      const ability = Rules.abilityFor(fight);
      const { amount, extra } = Rules.preview(fight);
      showStep(`${amount} ${ability.effect}`, [ability.name, rollText(fight.roll), extra].filter(Boolean).join(" · "));
      if (rerollTarget) {
        const target = rerollTarget;
        rollControl(target, "Neu würfeln", values => commitVeto(target, values));
        actions.append(button("Zurück zum Wurf", () => {
          rerollTarget = null;
          renderAfterAction();
        }));
      } else {
        actions.append(button("Auslösen", () => resolve(), true));
        renderItemActions();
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
    case "chest":
      showStep(chest.type === "cache" ? "Waffenvorrat" : "Truhe", "Wirf einen W20 für den Fund.");
      rollControl("w20", "W20 für Beute würfeln", openChest);
      break;
    case "reward": {
      if (!chest) {
        const choices = battleLoot ? [] : battleRewards();
        showStep(`${fight.opponent.name} besiegt · +${fight.opponent.gold} Gold`, battleLoot ||
          (choices.length ? "Wähle deine Belohnung." : fight.opponent.boss ? "Das letzte Siegel ist gebrochen." : "Der Weg liegt vor dir."));
        for (const id of choices) {
          const ability = Rules.abilities[id];
          const choice = button(`${ability.name} aufnehmen`, () => {
            if (collectAbility(id)) leaveBattle(`${ability.name} zur Sammlung hinzugefügt.`);
          });
          choice.title = ability.detail;
          actions.append(choice);
        }
        if (!choices.length) actions.append(button("Weiter erkunden", () => leaveBattle(), true));
        break;
      }
      const offers = offeredAbilities();
      const title = `${chest.type === "cache" ? "Waffenvorrat" : "Truhe"} · W20 ${chestRolls.get(chest)}`;
      const rewardHint = offers.length ? "Wähle eine Fähigkeit für deine Sammlung." : "";
      const description = [chest.type === "chest" ? notice : "", rewardHint].filter(Boolean).join(" ");
      showStep(title, description);
      for (const id of offers) {
        const control = button(`${Rules.abilities[id].name} ansehen`, () => {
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
      actions.append(button(chest?.type === "cache" ? "Später ansehen" : "Weiter erkunden", () => finishReward(false), !offers.length));
      break;
    }
    case "shop": {
      showStep(`Händler · ${gold} Gold`, [shopRoll ? `Sonderangebot · W20 ${shopRoll}` : "", notice].filter(Boolean).join(" · "));
      for (const [id, item] of Object.entries(Rules.items)) {
        const buyItem = button(`${item.name} einpacken · ${item.summary} · ${item.price} Gold`, () => purchase(id));
        if (boughtItems.has(id)) buyItem.textContent = `${item.name} verkauft`;
        buyItem.disabled = boughtItems.has(id) || gold < item.price;
        actions.append(buyItem);
      }
      for (const id of shopAbilities()) {
        const count = collection[id] ?? 0;
        const offer = button(`${Rules.abilities[id].name} ansehen · ${shop.copy} Gold · ${count}/${abilityCap}`, () => {
          rewardAbility = id;
          inspectedAbility = id;
          inspectedFace = null;
          render();
          get("inspected-name").scrollIntoView({ block: "nearest" });
          get("confirm-reward").focus({ preventScroll: true });
        });
        offer.id = `shop-${id}`;
        actions.append(offer);
      }
      if (!shopRoll) rollControl("w20", "Sonderangebot auswürfeln", stockShop, false);
      actions.append(button("Weiter zum Abstieg", () => {
        journey = "upgrade";
        renderAfterAction();
      }, true));
      break;
    }
    case "deck":
      showStep("W6 umbauen", selectedSlot === null ? "Wähle eine Seite deines W6."
        : `Seite ${selectedSlot + 1} · Wähle eine freie Kopie aus deiner Sammlung.`);
      for (const [id, count] of Object.entries(collection)) {
        const inUse = equipped(id);
        const equipButton = button(`${Rules.abilities[id].name} · ${inUse}/${count} belegt`, () => equip(id));
        equipButton.disabled = selectedSlot === null || deck[selectedSlot] === id || inUse >= count;
        actions.append(equipButton);
      }
      actions.append(button("Fertig", leaveDeck, true));
      break;
    case "lost":
      showStep("Der Lauf ist beendet", `Du bist auf Ebene ${floorIndex + 1} gefallen.`);
      actions.append(button("Neuer Lauf", reset, true));
      break;
    case "upgrade":
      showStep("Der Weg nach unten", "Wähle eine Aufwertung. Deine LP werden in die nächste Ebene mitgenommen.");
      for (const choice of upgrades) actions.append(button(choice.label, () => upgrade(choice)));
      break;
    case "finished":
      showStep("Ruine durchquert", `Der Wurzelkoloss ist besiegt. Du erreichst den Ausgang mit ${health} LP und ${gold} Gold.`);
      actions.append(button("Neuer Lauf", reset, true));
      break;
  }
}

get("restart").addEventListener("click", reset);
get("close-inspector").addEventListener("click", () => {
  const inspectedIndex = inspectedFace;
  const previousOffer = rewardAbility;
  clearRewardSelection();
  render();
  const face = faces.children[inspectedIndex - 1]?.firstElementChild;
  (face ?? get(`reward-${previousOffer}`) ?? get(`shop-${previousOffer}`) ?? get("stage")).focus({ preventScroll: true });
});
get("edit-deck").addEventListener("click", openDeck);
get("confirm-reward").addEventListener("click", () => {
  if (journey === "shop" && inspectedAbility === rewardAbility) purchase(rewardAbility);
  else if (offeredAbilities().includes(rewardAbility) && collectAbility(rewardAbility)) finishReward();
});
diceMode.addEventListener("change", () => {
  render();
});
function paintMap() {
  const { width, height } = arena.getBoundingClientRect();
  if (!width || !height) return;
  const viewHeight = Math.min(10 * Ruin.size, Math.max(Ruin.size, Math.floor(level.tiles[0].length * Ruin.size * height / width)));
  const viewWidth = Math.round(viewHeight * width / height);
  if (arena.width !== viewWidth) arena.width = viewWidth;
  if (arena.height !== viewHeight) arena.height = viewHeight;
  const camera = (tile, length, viewport) => {
    const maximum = length * Ruin.size - viewport;
    return maximum < 0 ? Math.floor(maximum / 2)
      : Math.round(Math.max(0, Math.min(maximum, (tile + .5) * Ruin.size - viewport / 2)));
  };
  mapView = {
    x: camera(hero.x, level.tiles[0].length, viewWidth),
    y: camera(hero.y, level.tiles.length, viewHeight),
  };
  const lit = Ruin.visibleTiles(level, hero);
  for (const tile of lit) known.add(tile);
  const time = reducedMotion.matches ? 0 : Math.floor(performance.now() / 120);
  Ruin.paint(arena, level, hero, known, lit, cleared, exitUnlocked(), mapView, time);
}

new ResizeObserver(paintMap).observe(arena);
window.setInterval(() => {
  if (!fight && journey === "explore" && !document.hidden && !reducedMotion.matches) paintMap();
}, 120);

arena.addEventListener("click", event => {
  const rect = arena.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width * arena.width + mapView.x) / Ruin.size);
  const y = Math.floor(((event.clientY - rect.top) / rect.height * arena.height + mapView.y) / Ruin.size);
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

reset();
