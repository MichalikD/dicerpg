"use strict";

const get = id => document.getElementById(id);
const arena = get("map");
const actions = get("actions");
const faces = get("faces");
const diceMode = get("dice-mode");
const diceSpeed = get("dice-speed");
const tutorialBubble = get("tutorial-bubble");
let tutorialAnchor;
let tutorialControls = [];

function syncDiceSpeed() {
  get("dice-speed-value").textContent = `${Number(diceSpeed.value).toLocaleString("de-DE")}×`;
}

function rollDuration(duration) {
  return Math.round(duration / Number(diceSpeed.value));
}

try {
  const saved = Number(localStorage.getItem("dicerpg.diceSpeed"));
  if (saved >= .5 && saved <= 2) diceSpeed.value = saved;
} catch {
  // The range control works without browser storage.
}
syncDiceSpeed();
diceSpeed.addEventListener("input", () => {
  syncDiceSpeed();
  try {
    localStorage.setItem("dicerpg.diceSpeed", diceSpeed.value);
  } catch {
    // The chosen speed stays available on the current page.
  }
});
const directions = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const keys = {
  arrowleft: "left", a: "left", arrowright: "right", d: "right",
  arrowup: "up", w: "up", arrowdown: "down", s: "down",
};

const upgrades = [
  { stat: "initiative", amount: 2, label: "Initiative +2 · Bonus auf deinen W20 zu Kampfbeginn" },
  { stat: "damage", amount: 1, label: "Grundschaden +1 · Für jeden eigenen Treffer" },
  { stat: "life", amount: 5, label: "Max. Leben +5 · Mehr LP pro Kampf" },
];

const classes = [
  { name: "Abenteurer", faces: Rules.initialFaces },
  { name: "Schildwächter", faces: ["bladeStrike", "bladeStrike", "fireBurst", "raiseShield", "raiseShield", "healing"] },
  { name: "Brandwirker", faces: ["fireBurst", "fireBurst", "fireBurst", "bladeStrike", "raiseShield", "healing"] },
];
const tutorialKey = "dicerpg.tutorial";
const tutorialDeckReward = "coldCrystal";
const tutorialExercises = [
  { id: "play", name: "Ausspielen", roll: { w6: 1, w20: 13 }, tip: "Spiele die gewürfelte Fähigkeit mit voller Wirkung aus." },
  { id: "guard", name: "Abfangen", roll: { w6: 2, w20: 17 }, tip: "Fange den angekündigten schweren Schlag ab. Deine Fähigkeit wirkt schwächer, dafür blockst du einen Teil des Treffers." },
  { id: "veto", name: "Veto", roll: { w6: 1, w20: 17 }, tip: "Nutze dein Veto und würfle den W6, den W20 oder beide neu." },
];
const tutorialRoom = {
  name: "Würfeltraining",
  start: { x: 2, y: 3 },
  tiles: [
    "#############",
    "#mm##########",
    "#...........#",
    "#...........#",
    "#...........#",
    "##mm#########",
    "#############",
  ],
  objects: [
    { type: "chest", x: 3, y: 3, loot: { mode: "fixed", kind: "item", id: "potion" } },
    Ruin.enemy("mossling", { name: "Übungswächter", health: 24, x: 8, y: 3, guardian: true,
      actionWeights: { windUp: 1, strike: 1, powerStrike: 1 }, gold: 0, loot: [{ kind: "ability", id: tutorialDeckReward }] }),
    { type: "exit", x: 11, y: 3 },
  ],
};

function loadTutorialProgress() {
  try {
    return localStorage.getItem(tutorialKey);
  } catch {
    return null;
  }
}

function markTutorial(progress) {
  tutorialProgress = progress;
  try {
    localStorage.setItem(tutorialKey, progress);
  } catch {
    // The setting also works for the current page.
  }
}

const shop = { copy: 4, extra: ["bomb", "salt", "bladeStrike", "fireBurst", "raiseShield", "healing", "coldCrystal", "bladeFeint"] };

function seedCode(values) {
  return values.map(value => String(value).padStart(2, "0")).join("-");
}

function parseSeed(value) {
  if (!/^\d{1,2}(?:[-\s]+\d{1,2}){3}$/.test(value.trim())) return null;
  const values = value.trim().split(/[-\s]+/).map(Number);
  return values.length === 4 && values.every(value => Rules.validRoll(value, 20)) ? seedCode(values) : null;
}

function freshSeed() {
  return seedCode(Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 20)));
}

function seededRandom(scope) {
  let state = 2166136261;
  for (const char of `${runSeed}:${scope}`) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ state >>> 15, state | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function shopStock() {
  const random = seededRandom(`shop:${floorIndex}`);
  const pool = [...shop.extra];
  return ["potion", ...Array.from({ length: 2 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0])];
}
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const abilityCap = 6;
let floorIndex = 0;
let runLevels = Ruin.createRun();
const launch = new URLSearchParams(location.search);
const testId = launch.get("test");
const campaigns = new Map();
const requestedCampaign = launch.get("play");
let runMode = "curated";
let selectedChest = null;
let lootMessage = "";
let ownRooms;
let testRoom;
let nextFloor = null;
let nextUpgrade = false;
let cameThroughShop = false;
let visitedFloors = new Map();
let floor = runLevels[0];
let level = floor.rooms[floor.entry];
let roomKnowledge = new Map();
let mapView = { x: 0, y: 0 };
let mapMovement = null;
let heroFacing = 1;
let routeMenu = null;
let hero = { ...level.start };
let stats = { ...Rules.baseStats };
let health = stats.life;
let gold = 0;
let boughtItems = new Set();
let inventory = {};
let deck = [...Rules.initialFaces];
let collection = {};
let selectedSlot = null;
let deckDraft = null;
let seedDraft = "";
let runSeed = null;
let playerRandom;
let enemyRandom;
let statusRandom;
let playerStatusRandom;
let shopMessage = "";
let returnFromDeck = "explore";
let known = new Set();
let cleared = new Set();
let notice = "";
let journey = "class";
let fight = null;
let bestiary = {};
let encounterNotes = {};
let encounterRecorded = false;
let queuedEnemies = [];
let initiativeRoll = null;
let heroInitiativeRandom;
let enemyInitiativeRandom;
let tutorial = false;
let tutorialDiceTip = false;
let tutorialProgress = loadTutorialProgress();
let lastRoll = null;
let rollReveal = null;
let rerollTarget = null;
let rewardAbility = null;
let inspectedAbility = null;
let inspectedFace = null;
let battleLoot = "";
let playback = null;

const virtualRoll = key => 1 + Math.floor(playerRandom[key]() * Rules.dice[key]);
const roundRoll = key => tutorialExercise()?.roll[key] ?? virtualRoll(key);

function tutorialExercise() {
  return tutorial && fight ? tutorialExercises[fight.turn - 1] : null;
}

function exerciseTitle(exercise) {
  return `${fight.turn}/${tutorialExercises.length} · ${exercise.name}`;
}

function combatChoices() {
  const exercise = tutorialExercise()?.id;
  return {
    play: exercise !== "guard" && !(exercise === "veto" && fight.veto),
    guard: !exercise || exercise === "guard",
    veto: Boolean(fight.veto) && (!exercise || exercise === "veto"),
  };
}

function renderAfterAction() {
  render();
  (actions.querySelector(".roll-fields input, .start-class:not(:disabled)") || actions.querySelector(".primary:not(:disabled)") || actions.querySelector("button:not(:disabled)") || get("stage")).focus({ preventScroll: true });
}

function clearTutorialBubble() {
  if (!tutorialAnchor) return;
  tutorialAnchor.removeAttribute("data-tutorial-anchor");
  for (const control of tutorialControls) {
    const descriptions = (control.getAttribute("aria-describedby") ?? "").split(/\s+/)
      .filter(id => id && id !== tutorialBubble.id);
    if (descriptions.length) control.setAttribute("aria-describedby", descriptions.join(" "));
    else control.removeAttribute("aria-describedby");
  }
  tutorialBubble.hidden = true;
  tutorialBubble.remove();
  tutorialAnchor = null;
  tutorialControls = [];
}

function showTutorialBubble(anchor, text, controls = anchor.tagName === "FORM" ? [...anchor.querySelectorAll("input")] : [anchor]) {
  clearTutorialBubble();
  tutorialAnchor = anchor;
  tutorialControls = controls;
  anchor.setAttribute("data-tutorial-anchor", "");
  for (const control of controls) {
    const description = control.getAttribute("aria-describedby");
    control.setAttribute("aria-describedby", [description, tutorialBubble.id].filter(Boolean).join(" "));
  }
  anchor.before(tutorialBubble);
  tutorialBubble.hidden = false;
  tutorialBubble.textContent = text;
}

function startFight(opponent) {
  const encounter = `${floorIndex}:${level.name}:${opponent.x},${opponent.y}`;
  playerRandom = { w6: seededRandom(`w6:${encounter}`), w20: seededRandom(`w20:${encounter}`) };
  enemyRandom = tutorial ? () => 0 : seededRandom(`combat:${encounter}`);
  heroInitiativeRandom = seededRandom(`initiative:hero:${encounter}`);
  enemyInitiativeRandom = seededRandom(`initiative:enemy:${encounter}`);
  statusRandom = seededRandom(`status:${encounter}`);
  playerStatusRandom = seededRandom(`player-status:${encounter}`);
  fight = Rules.beginFight({ faces: deck, hero: health, stats, opponent }, enemyRandom);
  encounterNotes = {};
  encounterRecorded = false;
  initiativeRoll = { rolling: false, result: null };
  battleLoot = "";
  lastRoll = null;
  rerollTarget = null;
  clearRewardSelection();

  renderAfterAction();
}

async function rollInitiative({ w20 }) {
  const opening = initiativeRoll;
  if (!opening || opening.rolling || opening.result || !Rules.validRoll(w20, 20)) return;
  const enemyRoll = tutorial ? 5 : 1 + Math.floor(enemyInitiativeRandom() * 20);
  const result = Rules.initiative(fight, w20, enemyRoll);
  opening.rolling = true;
  render();
  if (!reducedMotion.matches) {
    const virtualHero = realDice("w20").length ? null : w20;
    await DiceAnimation.playInitiative(get("battle-dice"), virtualHero, enemyRoll,
      rollDuration(820), () => initiativeRoll === opening);
    if (initiativeRoll !== opening) return;
  }
  opening.rolling = false;
  opening.result = result;
  renderAfterAction();
}

function beginCombat() {
  if (!initiativeRoll?.result) return;
  const { heroFirst } = initiativeRoll.result;
  initiativeRoll = null;
  if (heroFirst) {
    renderAfterAction();
  } else {
    if (tutorial) fight.intent = "strike";
    startPlayback(Rules.enemyOpening(fight, enemyRandom));
  }
}

function enterRoom(id, arrival) {
  mapMovement = null;
  level = floor.rooms ? floor.rooms[id] : floor;
  hero = { ...(arrival ?? level.start) };
  if (!roomKnowledge.has(level)) roomKnowledge.set(level, new Set());
  known = roomKnowledge.get(level);
  routeMenu = null;
  notice = "";
  journey = "explore";
  renderAfterAction();
}

function enterLevel() {
  floor = runLevels[floorIndex];
  if (!visitedFloors.has(floorIndex)) visitedFloors.set(floorIndex, { knowledge: new Map(), cleared: new Set() });
  const savedFloor = visitedFloors.get(floorIndex);
  roomKnowledge = savedFloor.knowledge;
  cleared = savedFloor.cleared;
  enterRoom(floor.entry);
}

function reset() {
  mapMovement = null;
  heroFacing = 1;
  if (fight) finishEncounterRecord(false);
  tutorial = false;
  tutorialDiceTip = false;
  initiativeRoll = null;
  queuedEnemies = [];
  floorIndex = 0;
  visitedFloors = new Map();
  nextFloor = null;
  nextUpgrade = false;
  cameThroughShop = false;
  runSeed = null;
  seedDraft = "";
  deckDraft = null;
  shopMessage = "";
  floor = Ruin.createRun()[0];
  level = floor.rooms[floor.entry];
  selectedChest = null;
  lootMessage = "";
  roomKnowledge = new Map();
  routeMenu = null;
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
  rerollTarget = null;
  journey = "class";
  clearRewardSelection();
  if (testRoom) beginRun(classes[0]);
  else renderAfterAction();
}

function renderSeedSetup() {
  const panel = document.createElement("div");
  panel.className = "seed-setup";
  const label = document.createElement("label");
  label.htmlFor = "seed-input";
  label.textContent = "Run-Seed (optional)";
  const input = document.createElement("input");
  input.id = "seed-input";
  input.type = "text";
  input.value = seedDraft;
  input.placeholder = "06-14-02-19";
  input.setAttribute("aria-describedby", "seed-hint");
  input.addEventListener("input", () => {
    seedDraft = input.value;
    updateSeedControls();
  });
  const hint = document.createElement("p");
  hint.id = "seed-hint";
  const roll = button("4 W20 virtuell würfeln", () => {
    seedDraft = freshSeed();
    render();
    get("seed-roll").focus({ preventScroll: true });
  });
  roll.id = "seed-roll";
  const modeLabel = document.createElement("label");
  modeLabel.htmlFor = "run-mode";
  modeLabel.textContent = "Raumauswahl";
  const modes = document.createElement("select");
  modes.id = "run-mode";
  modes.append(new Option("Mitgelieferte Räume", "curated"));
  const pool = new Option("Mitgelieferte und eigene Räume", "mixed");
  pool.disabled = !ownRooms.length;
  modes.append(pool);
  for (const [id, campaign] of campaigns) {
    const option = new Option(campaign.name, id);
    option.disabled = !campaign.ready;
    modes.append(option);
  }
  modes.value = runMode;
  modes.addEventListener("change", () => { runMode = modes.value; });
  panel.append(label, input, hint, roll, modeLabel, modes);
  actions.append(panel);
}

function updateSeedControls() {
  const valid = !seedDraft.trim() || Boolean(parseSeed(seedDraft));
  get("seed-input").setAttribute("aria-invalid", String(!valid));
  get("seed-hint").textContent = valid
    ? "Eigene W20-Würfe der Reihe nach eingeben. Ein leeres Feld erzeugt beim Start einen Seed."
    : "Gib vier W20-Ergebnisse von 1 bis 20 ein, getrennt durch Bindestriche oder Leerzeichen.";
  for (const control of actions.querySelectorAll(".start-class")) control.disabled = !valid;
}

function chooseTutorialDice() {
  journey = "tutorial-mode";
  renderAfterAction();
}

function cancelTutorialSetup() {
  journey = "class";
  renderAfterAction();
}

function beginTutorial(mode) {
  diceMode.value = mode;
  tutorial = true;
  tutorialDiceTip = true;
  health = Math.max(1, stats.life - Rules.items.potion.heal);
  runSeed = "01-01-01-01";
  runLevels = [{ name: tutorialRoom.name, rooms: { training: tutorialRoom }, entry: "training" }];
  deck = [...Rules.initialFaces];
  for (const id of deck) collection[id] = (collection[id] ?? 0) + 1;
  enterLevel();
  tutorialAnchor?.scrollIntoView({ block: "nearest" });
}

function beginRun(selectedClass) {
  runSeed = seedDraft.trim() ? parseSeed(seedDraft) : freshSeed();
  if (!runSeed) return;
  const rooms = testRoom ? [testRoom] : campaigns.get(runMode)?.rooms ??
    Ruin.createRun(seededRandom("layout"), runMode === "mixed" ? ownRooms : []);
  runLevels = Ruin.pickEnemies(rooms, seededRandom("encounter-layout"));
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
  if (journey !== "shop" || boughtItems.has(id) || !shopStock().includes(id)) return;
  const item = Rules.items[id];
  if (item) {
    if (gold < item.price) return;
    gold -= item.price;
    inventory[id] = (inventory[id] ?? 0) + 1;
    shopMessage = `${item.name} gekauft.`;
  } else {
    if (gold < shop.copy || !collectAbility(id)) return;
    gold -= shop.copy;
    inspectedAbility = id;
    inspectedFace = null;
    shopMessage = `${Rules.actions[id].name} gekauft.`;
  }
  boughtItems.add(id);
  renderAfterAction();
}

function usableCombatItems() {
  if (tutorialExercise() || playback || rollReveal || fight?.heroFrozen || !["ability", "action"].includes(fight?.phase)) return [];
  return Object.keys(inventory).filter(id => inventory[id] &&
    Rules.canUseItem(id, fight.hero, stats.life, true, fight.heroBurning));
}

function renderItemActions() {
  if (tutorialExercise()) return;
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
  shopMessage = "";
  health += recovery;
  if (tutorial && !cleared.has(tutorialRoom.objects[1])) notice = "Deine LP sind wieder aufgefüllt. Geh nach rechts zum Übungswächter.";
  renderAfterAction();
  get("hero-hp").parentElement.animate?.([
    { color: "var(--mint)", backgroundColor: "#355347" }, { backgroundColor: "transparent" },
  ], { duration: reducedMotion.matches ? 0 : 650 });
  get("hero-heal").textContent = `+${recovery} LP`;
  get("hero-heal").hidden = false;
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
      if (tutorial && journey === "explore" && !use.disabled && !tutorialDiceTip && !tutorialDeckPending()) {
        use.id = "tutorial-drink-potion";
        showTutorialBubble(use, "Hier in deiner Tasche kannst du den gefundenen Heiltrank trinken und LP zurückgewinnen.");
      }
    } else {
      const info = document.createElement("span");
      info.textContent = `${count}× ${item.name} · ${item.summary}`;
      list.append(info);
    }
  }
}

function tutorialDeckPending() {
  return tutorial && !fight && collection[tutorialDeckReward] > 0 && !deck.includes(tutorialDeckReward);
}

function canOpenDeck() {
  return !fight && (journey === "explore" || journey === "shop") && (!tutorial || tutorialDeckPending());
}

function openDeck() {
  if (mapMovement || !canOpenDeck()) return;
  shopMessage = "";
  returnFromDeck = journey;
  journey = "deck";
  deckDraft = [...deck];
  selectedSlot = null;
  clearRewardSelection();
  render();
  faces.querySelector("button")?.focus({ preventScroll: true });
  if (tutorialDeckPending()) tutorialAnchor?.scrollIntoView({ block: "nearest" });
}

function deckComplete() {
  return deckDraft.every(Boolean) && Object.keys(collection).every(id => equipped(id) <= collection[id]) &&
    (!tutorialDeckPending() || deckDraft.includes(tutorialDeckReward));
}

function leaveDeck(save) {
  if (save && !deckComplete()) return;
  const completedTutorialDeck = save && tutorialDeckPending();
  if (save) deck = deckDraft;
  deckDraft = null;
  journey = returnFromDeck;
  selectedSlot = null;
  if (completedTutorialDeck) notice = `${Rules.actions[tutorialDeckReward].name} ist jetzt auf deinem W6. Geh nach rechts zum Ausgang.`;
  clearRewardSelection();
  renderAfterAction();
  if (canOpenDeck()) get("edit-deck").focus({ preventScroll: true });
}

function equipped(id) {
  return deckDraft.filter(face => face === id).length;
}

function equip(id) {
  if (journey !== "deck" || selectedSlot === null || (id && equipped(id) >= (collection[id] ?? 0))) return;
  if (tutorialDeckPending() && id !== tutorialDeckReward) return;
  deckDraft[selectedSlot] = id;
  inspectedAbility = id;
  render();
  faces.children[selectedSlot].firstElementChild.focus({ preventScroll: true });
  if (tutorialDeckPending()) tutorialAnchor?.scrollIntoView({ block: "nearest" });
}

function exitUnlocked() {
  return !tutorialDeckPending() && level.objects.every(object => !object.guardian || cleared.has(object));
}

function step(direction) {
  const [dx, dy] = directions[direction];
  moveTo({ x: hero.x + dx, y: hero.y + dy });
}

function moveTo(next) {
  if (fight || journey !== "explore" || mapMovement) return;
  const path = Ruin.movementPath(level, hero, next);
  if (!path.length || encounterAt(path[0])) return;
  if (next.x !== hero.x) heroFacing = Math.sign(next.x - hero.x);
  animateMapMovement(path);
}

function encounterAt(next) {
  const [enemy, ...others] = Ruin.nearbyEnemies(level, next, cleared);
  if (!enemy) return false;
  queuedEnemies = others;
  startFight(enemy);
  return true;
}

function animateMapMovement(path) {
  const movement = { pose: null, lit: null };
  mapMovement = movement;
  const instant = reducedMotion.matches;
  const last = path.length - 1;
  let index = 0;
  let started;

  function segmentAt(point) {
    const ice = ({ x, y }) => Ruin.tiles[level.tiles[y][x]].slippery;
    const sliding = ice(hero) || ice(point);
    const duration = instant ? 0 : sliding ? (index === last ? 125 : index === 0 ? 105 : 82) : 150;
    return { point, sliding, duration };
  }

  let segment = segmentAt(path[0]);
  function draw(now) {
    if (mapMovement !== movement) return;
    started ??= now;
    while (now - started >= segment.duration) {
      movement.pose = null;
      movement.lit = null;
      if (!enterTile(segment.point)) {
        if (mapMovement === movement) mapMovement = null;
        return;
      }
      if (++index === path.length) {
        mapMovement = null;
        render();
        return;
      }
      if (encounterAt(path[index])) {
        mapMovement = null;
        return;
      }
      started += segment.duration;
      segment = segmentAt(path[index]);
    }

    const { point, sliding, duration } = segment;
    const progress = (now - started) / duration;
    let distance = progress;
    if (!sliding || last === 0) distance = progress * progress * (3 - 2 * progress);
    else if (index === last) distance = 1 - (1 - progress) ** 1.5;
    else if (index === 0) distance = progress * (.7 + .3 * progress);
    const dx = point.x - hero.x;
    const dy = point.y - hero.y;
    const stride = [0, 1, 1, 0, 0, 2, 2, 0][Math.floor(progress * 8)];
    movement.pose = { x: hero.x + dx * distance, y: hero.y + dy * distance, sliding, dx, dy, stride };
    movement.lit ??= Ruin.visibleTiles(level, hero);
    paintMap();
    requestAnimationFrame(draw);
  }

  if (instant) draw(0);
  else requestAnimationFrame(draw);
}

function enterTile(next) {
  const object = level.objects.find(item => item.x === next.x && item.y === next.y && !cleared.has(item));
  notice = "";
  hero = next;
  tutorialDiceTip = false;
  const terrain = Ruin.tiles[level.tiles[next.y][next.x]];
  if (terrain.damage) {
    health = Math.max(0, health - terrain.damage);
    notice = `${terrain.name} kostet dich ${terrain.damage} LP.`;
    if (!health) {
      journey = "lost";
      renderAfterAction();
      return false;
    }
  }
  if (object?.type === "inscription") notice = object.text;
  if (object?.type === "fork") {
    showRoute({
      detail: "Beide Wege führen zum Osttor. Sobald du einen Gang betrittst, schließt sich der Rückweg.",
      backLabel: "Zurück zur Halle",
      choices: object.choices.map(route => ({ ...route, follow: () => enterRoom(route.to, route.arrival) })),
    });
    return false;
  }
  if (object?.type === "door") {
    if (!object.guarded || exitUnlocked()) {
      enterRoom(object.to, object.arrival);
      return false;
    }
    notice = "Ein Gegner versperrt den Ausgang.";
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
      selectedChest = object;
      journey = "chest";
      renderAfterAction();
      return false;
    }
    notice = "Der Moosling bewacht den Vorrat.";
  }
  if (object?.type === "exit") {
    if (!exitUnlocked()) {
      const remaining = level.objects.filter(item => item.guardian && !cleared.has(item));
      notice = tutorialDeckPending() ? "Tausche zuerst über „W6 umbauen“ eine Seite aus und bestätige den W6."
        : `Ausgang versiegelt. Besiege zuerst: ${remaining.map(item => item.name).join(", ")}.`;
    } else {
      const campaign = !testRoom && !tutorial ? campaigns.get(runMode) : null;
      const routes = RoomFiles.campaignExits(campaign?.links ?? [], runLevels.length, floorIndex, object);
      if (routes[0].custom) showCampaignRoutes(routes);
      else followExit(routes[0]);
      return false;
    }
  }
  return true;
}

function showRoute(menu) {
  routeMenu = menu;
  journey = "route";
  renderAfterAction();
}

function showCampaignRoutes(routes) {
  const choices = routes.map(route => {
    const { destination, shop, upgrade } = route;
    const target = destination === null ? null : runLevels[destination];
    const stops = target && !visitedFloors.has(destination)
      ? [shop ? "Händler" : "", upgrade ? "Aufstieg" : ""].filter(Boolean).join(" · ") : "";
    return { label: target?.name ?? "Kampagne beenden", theme: target?.theme, stops, follow: () => followExit(route) };
  });
  if (choices.length === 1) {
    const [choice] = choices;
    showRoute({
      title: routes[0].destination === null ? choice.label : `Ausgang nach ${choice.label}`,
      detail: choice.stops,
      choices: [{ ...choice, label: "Weiter", primary: true }],
    });
  } else {
    showRoute({
      detail: "Wähle, wohin du weitergehst.",
      choices: choices.map(choice => ({ ...choice, label: [choice.label, choice.stops].filter(Boolean).join(" · ") })),
    });
  }
}

function followExit({ destination, shop, upgrade }) {
  routeMenu = null;
  nextFloor = destination;
  nextUpgrade = upgrade;
  cameThroughShop = false;
  if (destination === null) {
    journey = "finished";
    if (tutorial) markTutorial("done");
  } else if (visitedFloors.has(destination) || (!shop && !upgrade)) {
    enterNextFloor();
    return;
  } else if (shop) {
    boughtItems = new Set();
    shopMessage = "";
    journey = "shop";
  } else {
    journey = "upgrade";
  }
  renderAfterAction();
}

function enterNextFloor() {
  floorIndex = nextFloor;
  nextFloor = null;
  nextUpgrade = false;
  enterLevel();
}

function upgrade({ stat, amount, label }) {
  stats[stat] += amount;
  if (stat === "life") health += amount;
  enterNextFloor();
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

function rollControl(target, label, handler, roll = virtualRoll) {
  const keys = rollTargets[target];
  const manual = realDice(target);
  const inputs = {};
  const collect = () => Object.fromEntries(keys.map(key =>
    [key, inputs[key] ? inputs[key].valueAsNumber : roll(key)]));
  if (!manual.length) {
    const control = button(label, () => handler(collect()), true);
    actions.append(control);
    return control;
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
  return form;
}

async function revealRoll(target) {
  const manual = realDice(target);
  const reveal = { ...fight.roll };
  const virtual = Object.fromEntries(rollTargets[target].filter(key => !manual.includes(key))
    .map(key => [key, reveal[key]]));
  if (Object.keys(virtual).length && !reducedMotion.matches) {
    rollReveal = reveal;
    render();
    await DiceAnimation.play(get("battle-dice"), virtual, rollDuration(820), () => rollReveal === reveal);
    if (rollReveal !== reveal) return;
    rollReveal = null;
  }
  lastRoll = reveal;
  renderAfterAction();
}

function commitRound(values) {
  if (!fight || rollReveal || !Rules.commitRoll(fight, values)) return;
  revealRoll(fight.heroCharged ? "w20" : "both");
}

function commitVeto(target, values) {
  if (!fight || rollReveal || !combatChoices().veto || !Rules.reroll(fight, target, values)) return;
  rerollTarget = null;
  revealRoll(target);
}

function takeChest(w20) {
  const chest = selectedChest;
  if (!chest || journey !== "chest" || cleared.has(chest)) return;
  const random = seededRandom(`loot:${floorIndex}:${level.name}:${chest.x},${chest.y}`);
  const quality = chest.loot?.mode === "random" ? RoomFiles.lootQuality(w20) : null;
  const loot = RoomFiles.chestContents(chest, random, id => (collection[id] ?? 0) < abilityCap, quality)
    .filter(collectLoot).map(RoomFiles.lootName);
  cleared.add(chest);
  const contents = loot.length ? loot.join(" · ") : "Diese Fähigkeiten sind bereits vollständig gesammelt.";
  lootMessage = quality ? `W20 ${w20} · ${quality.name} · ${contents}` : contents;
  journey = "loot";
  renderAfterAction();
}

function collectLoot(entry) {
  if (entry.kind === "ability") return collectAbility(entry.id);
  if (entry.kind === "item") inventory[entry.id] = (inventory[entry.id] ?? 0) + 1;
  else if (entry.kind === "gold") gold += entry.amount;
  return true;
}

function finishChest() {
  journey = "explore";
  selectedChest = null;
  lootMessage = "";
  renderAfterAction();
  const potion = get("tutorial-drink-potion");
  if (potion) {
    potion.focus({ preventScroll: true });
    potion.scrollIntoView({ block: "nearest" });
  }
}

function rollText(roll) {
  return [roll.w6 && `W6 ${roll.w6}`, `W20 ${roll.w20}`].filter(Boolean).join(" · ");
}

function showStep(title, description) {
  get("stage").textContent = title;
  get("instruction").textContent = description;
}

function resolve(itemId = null, guarded = false) {
  if (playback || rollReveal || (itemId && !usableCombatItems().includes(itemId))) return;
  if (tutorialExercise() && !combatChoices()[guarded ? "guard" : "play"]) return;
  const result = Rules.resolve(fight, enemyRandom, itemId, guarded, statusRandom);
  if (!result) return;
  if (itemId) inventory[itemId]--;
  rerollTarget = null;
  startPlayback(result);
}

function startPlayback(result) {
  playback = { ...result, index: 0, shown: result.before };
  playCombatFrame(playback);
}

async function playCombatFrame(sequence) {
  const frame = sequence.frames[sequence.index];
  sequence.frame = frame;
  sequence.animation = null;
  sequence.impact = false;
  sequence.rollLanded = false;
  sequence.ready = false;
  render();
  if (frame.roll) {
    if (!reducedMotion.matches) {
      await DiceAnimation.play(get("battle-dice"), frame.roll, rollDuration(620), () => playback === sequence, frame.actor === "enemy" || frame.target === "enemy");
      if (playback !== sequence) return;
    }
    sequence.rollLanded = true;
    render();
  }
  await animateAction(sequence, frame);
  if (playback !== sequence) return;
  if (frame.observation) {
    const { move, effects } = frame.observation;
    encounterNotes[move] = [...new Set([...(encounterNotes[move] ?? []), ...effects])];
  }
  sequence.index++;
  if (sequence.index === sequence.reactionIndex) {
    sequence.ready = true;
    renderAfterAction();
  } else if (sequence.index < sequence.frames.length) {
    playCombatFrame(sequence);
  } else if (sequence.acceptExtinguish) {
    sequence.extinguish = true;
    renderAfterAction();
  } else {
    finishCombatTurn();
  }
}

async function commitExtinguish(w20) {
  const sequence = playback;
  if (!sequence?.extinguish || sequence.rolling || !Rules.validRoll(w20, 20)) return;
  if (sequence.extinguishReroll) {
    if (!fight.veto) return;
    fight.veto--;
  }
  sequence.extinguishReroll = false;
  sequence.rolling = true;
  if (!realDice("w20").length && !reducedMotion.matches) {
    render();
    await DiceAnimation.play(get("battle-dice"), { w20 }, rollDuration(620), () => playback === sequence);
    if (playback !== sequence) return;
  }
  sequence.rolling = false;
  sequence.extinguishValue = w20;
  renderAfterAction();
}

function cancelExtinguishReroll() {
  playback.extinguishReroll = false;
  renderAfterAction();
}

function acceptExtinguish() {
  const sequence = playback;
  if (!sequence?.extinguish || sequence.rolling || sequence.extinguishReroll) return;
  const result = sequence.acceptExtinguish(sequence.extinguishValue);
  if (!result) return;
  sequence.acceptExtinguish = null;
  sequence.extinguish = false;
  sequence.reactionIndex = result.reactionIndex;
  playCombatFrame(sequence);
}

function advanceCombat() {
  if (playback?.ready) playCombatFrame(playback);
}

function finishEncounterRecord(won) {
  if (tutorial || testRoom || encounterRecorded) return;
  encounterRecorded = true;
  if (!won && !Object.keys(encounterNotes).length) return;
  const { profileId } = fight.opponent;
  const notes = encounterNotes;
  RoomFiles.updateBestiary(bestiary, profileId, notes, won);
  RoomFiles.recordEncounter(profileId, notes, won).then(entry => {
    bestiary[profileId] = entry;
  }).catch(() => {
    // Observations are still available in the current page.
  });
}

function bestiaryEntry(id) {
  const entry = bestiary[id];
  const profile = Rules.enemyProfile({ kind: id });
  if (!entry || !profile) return null;
  const stage = profile.milestones.filter(count => entry.wins >= count).length;
  return stage ? { id, profile, stage, wins: entry.wins, seen: entry.seen } : null;
}

function renderBestiaryEntry() {
  const entry = bestiaryEntry(get("bestiary-enemy").value);
  get("bestiary-entry").hidden = !entry;
  if (!entry) return;
  const { profile, stage, wins, seen } = entry;
  get("bestiary-name").textContent = profile.name;
  const count = `${wins} ${wins === 1 ? "Sieg" : "Siege"}`;
  get("bestiary-progress").textContent = stage === 3 ? `${count} · Vollständiges Profil`
    : `${count} · ${stage === 1 ? "Alle Aktionen" : "Alle Werte"} ab ${profile.milestones[stage]}`;
  get("bestiary-stats").textContent = stage === 3
    ? `${profile.health} LP · Initiative ${profile.initiative} · ${profile.gold} Gold` : "";
  const moves = Rules.enemyActions(profile, { damage: stage === 3, observations: seen, observedOnly: stage === 1 });
  get("bestiary-actions").replaceChildren(...moves.flatMap(action => {
    const term = document.createElement("dt");
    term.textContent = action.name;
    const detail = document.createElement("dd");
    detail.textContent = action.detail;
    return action.detail ? [term, detail] : [term];
  }));
}

function openBestiary(id) {
  if (mapMovement) return;
  const entries = Object.keys(bestiary).map(bestiaryEntry).filter(Boolean)
    .sort((a, b) => a.profile.name.localeCompare(b.profile.name, "de"));
  const select = get("bestiary-enemy");
  select.replaceChildren(...entries.map(({ id, profile }) => new Option(profile.name, id)));
  select.hidden = get("bestiary-label").hidden = !entries.length;
  get("bestiary-empty").hidden = Boolean(entries.length);
  if (id && entries.some(entry => entry.id === id)) select.value = id;
  renderBestiaryEntry();
  get("bestiary").showModal();
}

function showVisibleProfiles() {
  const visible = Ruin.visibleTiles(level, hero);
  const knownEnemies = new Map(level.objects.filter(object => object.type === "enemy" && !cleared.has(object) &&
    visible.has(`${object.x},${object.y}`) && bestiaryEntry(object.profileId))
    .map(object => [object.profileId, object.name]));
  for (const [id, name] of knownEnemies) actions.append(button(`${name} nachschlagen`, () => openBestiary(id)));
}

function finishCombatTurn() {
  if (tutorial && playback.round === tutorialExercises.length && fight.phase === "ability") fight.phase = "reward";
  playback = null;
  if (fight.phase === "lost") finishEncounterRecord(false);
  if (fight.phase === "reward") {
    finishEncounterRecord(true);
    gold += fight.opponent.gold;
    const choices = battleRewards();
    if (choices.length === 1) collectBattleLoot(choices[0]);
  }
  renderAfterAction();
}

function animateAction(sequence, frame) {
  const reduced = reducedMotion.matches;
  const duration = frame.roll && frame.tone === "burn" ? 1150
    : reduced ? 500 : frame.projectile ? 1050 : frame.actor ? 900 : frame.visualEffect ? 770 : 580;
  const impactAt = frame.roll && frame.tone === "burn" ? 0 : frame.projectile ? .56 : frame.actor ? .42 : .22;
  const hits = ["hero", "enemy"].filter(side => frame[side] < sequence.shown[side]);
  const effectTarget = frame.visualEffect === "extinguish" && frame.actor ? frame.actor : frame.target;

  return new Promise(done => {
    let start;
    function draw(timestamp) {
      if (playback !== sequence) {
        done();
        return;
      }
      start ??= timestamp;
      const progress = Math.min(1, (timestamp - start) / duration);
      sequence.animation = reduced || progress === 1 ? null : {
        progress, impactAt, hits, actor: frame.actor, target: frame.target, effect: frame.visualEffect, effectTarget,
        blocked: frame.blockedDamage > 0, projectile: frame.projectile,
      };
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
      } else if (!reduced) {
        Ruin.paintBattle(get("battle-art"), fight.opponent, battleTheme(), sequence.shown, sequence.animation);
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

function battleRewards() {
  return (fight.opponent.loot ?? []).filter(entry => entry.kind !== "ability" || (collection[entry.id] ?? 0) < abilityCap);
}

function collectBattleLoot(entry) {
  if (!collectLoot(entry)) return false;
  const name = RoomFiles.lootName(entry);
  battleLoot = entry.kind === "ability" ? `${name} zur Sammlung hinzugefügt.` : `${name} eingepackt.`;
  return true;
}

function clearRewardSelection() {
  rewardAbility = null;
  inspectedAbility = null;
  inspectedFace = null;
}

function renderFaces() {
  faces.replaceChildren();
  const practicing = tutorialDeckPending();
  (deckDraft ?? deck).forEach((id, index) => {
    const ability = Rules.actions[id];
    const item = document.createElement("li");
    const number = index + 1;
    const editing = journey === "deck";
    const face = button("", () => {
      rewardAbility = null;
      if (editing) {
        if (!practicing && selectedSlot !== null && selectedSlot !== index) {
          [deckDraft[index], deckDraft[selectedSlot]] = [deckDraft[selectedSlot], deckDraft[index]];
          selectedSlot = null;
        } else {
          selectedSlot = selectedSlot === null ? index : null;
        }
      }
      inspectedAbility = (deckDraft ?? deck)[index];
      inspectedFace = number;
      render();
      faces.children[index].firstElementChild.focus({ preventScroll: true });
      if (practicing) tutorialAnchor?.scrollIntoView({ block: "nearest" });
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
    icon.textContent = ability?.symbol ?? "";
    top.append(icon);
    const values = document.createElement("span");
    values.className = "face-values";
    values.textContent = ability ? [Rules.impact(ability, stats).join(" / "), ability.effect].filter(Boolean).join(" ") : "";
    face.append(top, ability?.name ?? "Leer", values);
    const traitText = ability && Rules.actionTrait(ability);
    if (traitText) {
      const trait = document.createElement("span");
      trait.className = "face-values";
      trait.textContent = traitText;
      face.append(trait);
    }
    if (ability) face.title = Rules.actionDetail(ability);
    item.append(face);
    faces.append(item);
  });
}

function armorStatus(amount, turns, action) {
  return turns ? `${amount} Rüstung · ${turns} ${action}${turns === 1 ? "" : "en"}` : `${amount} Rüstung`;
}

function leaveBattle(loot = battleLoot) {
  const { opponent, hero: remainingHealth } = fight;
  cleared.add(opponent);
  health = remainingHealth;
  clearRewardSelection();
  fight = null;
  if (tutorialDeckPending()) {
    notice = `Tausche über „W6 umbauen“ eine Seite gegen ${Rules.actions[tutorialDeckReward].name} aus.`;
    openDeck();
    return;
  }
  notice = opponent.guardian && exitUnlocked() ? "Das Siegel am Ausgang ist gebrochen." : `${opponent.name} ist besiegt.`;
  if (loot) notice += ` ${loot}`;
  if (queuedEnemies.length) startFight(queuedEnemies.shift());
  else renderAfterAction();
}

function renderAbilityInspector() {
  const panel = get("ability-inspector");
  const confirm = get("confirm-reward");
  const ability = Rules.actions[inspectedAbility];
  panel.hidden = !ability;
  const shopPreview = journey === "shop" && inspectedAbility === rewardAbility && shopStock().includes(rewardAbility);
  confirm.hidden = !shopPreview;
  const atCap = (collection[rewardAbility] ?? 0) >= abilityCap;
  confirm.disabled = atCap || boughtItems.has(rewardAbility) || gold < shop.copy;
  if (!ability) return;
  get("inspected-name").textContent = ability.name;
  get("inspected-detail").textContent = Rules.actionDetail(ability);
  const tiers = get("inspected-tiers");
  tiers.replaceChildren();
  for (const { range: [min, max], text } of Rules.actionBands(ability, stats)) {
    const row = document.createElement("div");
    const range = document.createElement("dt");
    range.textContent = `W20: ${min}–${max}`;
    const value = document.createElement("dd");
    value.textContent = text;
    row.append(range, value);
    tiers.append(row);
  }
  if (!confirm.hidden) {
    const name = Rules.actions[rewardAbility].name;
    confirm.textContent = atCap ? "Bereits sechs Kopien gesammelt"
      : boughtItems.has(rewardAbility) ? "Verkauft" : `${name} kaufen · ${shop.copy} Gold`;
  }
}

function battleTheme() {
  return level.theme ?? (level.tiles.some(row => row.includes("^")) ? "ember" : floorIndex > 0 ? "deep" : "moss");
}

function render() {
  clearTutorialBubble();
  const phase = playback?.extinguish ? "extinguish" : playback ? "resolving" : initiativeRoll ? "initiative" : rollReveal ? "revealing" : fight?.phase ?? journey;
  const inCombat = ["initiative", "ability", "action", "revealing", "resolving", "extinguish"].includes(phase);
  const game = get("game");
  get("run-seed").hidden = !runSeed || tutorial;
  get("run-seed").textContent = runSeed ? `Run-Seed ${runSeed}` : "";
  get("hero-heal").hidden = true;
  game.dataset.phase = phase;
  game.toggleAttribute("data-combat", Boolean(fight));
  game.toggleAttribute("data-manual", diceMode.value !== "virtual");
  get("dice-display").hidden = !fight;
  for (const key of ["w6", "w20"]) {
    get(`last-${key}`).textContent = lastRoll?.[key] ?? "–";
  }
  const frame = playback?.frame;
  const displayed = playback?.shown ?? fight;
  const starting = phase === "class" || phase === "tutorial-mode";
  const battle = get("battle");
  battle.hidden = !fight;
  get("map-frame").hidden = Boolean(fight);
  const vitals = get("vitals");
  const vitalsMount = get(fight ? "battle-vitals" : "explore-vitals");
  if (vitals.parentElement !== vitalsMount) vitalsMount.append(vitals);
  if (fight) {
    Ruin.paintBattle(get("battle-art"), fight.opponent, battleTheme(), displayed, playback?.animation);
    get("battle-name").textContent = fight.opponent.name;
    get("battle-round").textContent = initiativeRoll ? "Initiative" : inCombat ? `Runde ${playback?.round ?? fight.turn}`
      : phase === "reward" ? (tutorial ? "Übung geschafft" : "Sieg") : "Niederlage";
  } else {
    paintMap();
    get("encounter").textContent = starting ? "Neuer Lauf" : `Ebene ${floorIndex + 1} · ${level.name}`;
  }
  const cue = get("battle-cue");
  const comparison = initiativeRoll?.result;
  const value = get("battle-value");
  const rollBadge = get("battle-roll");
  rollBadge.hidden = !frame?.roll || !playback?.rollLanded || (playback.impact && frame.tone !== "burn");
  rollBadge.textContent = frame?.roll ? rollText(frame.roll) : "";
  rollBadge.dataset.target = frame?.actor === "enemy" ? "enemy" : frame?.target ?? "hero";
  cue.textContent = frame ? [
    frame.text,
    frame.roll && playback.rollLanded ? rollText(frame.roll) : "",
    playback.impact ? frame.impactText : "",
    playback.impact ? frame.detail : "",
  ].filter(Boolean).join(" · ")
    : comparison ? `Du: ${comparison.heroRoll} + ${stats.initiative} = ${comparison.heroTotal} · ${fight.opponent.name}: ${comparison.enemyRoll} + ${fight.opponent.initiative} = ${comparison.enemyTotal}`
      : initiativeRoll ? `${fight.opponent.name} stellt sich dir entgegen.` : "";
  get("map-event").classList.toggle("live-turn", Boolean(frame || comparison));
  value.hidden = !playback?.impact || !frame?.impactText;
  value.textContent = frame?.impactText ?? "";
  value.dataset.target = frame?.target ?? "";
  value.dataset.tone = frame?.tone ?? "";
  get("map-event").hidden = !fight;
  setHealth("hero", displayed?.hero ?? health, stats.life);
  get("enemy-vitals").hidden = !fight;
  if (fight) {
    setHealth("enemy", displayed.enemy, fight.opponent.health);
  }
  get("level-stat").textContent = floorIndex + 1;
  get("initiative-stat").textContent = stats.initiative;
  get("damage-stat").textContent = `+${stats.damage}`;
  get("gold-stat").textContent = gold;
  get("restart").hidden = starting;
  get("restart").textContent = tutorial ? "Tutorial verlassen" : "Neu starten";
  get("die-area").hidden = starting;
  get("edit-deck").hidden = !canOpenDeck();
  get("controls-help").parentElement.hidden = phase !== "explore";
  diceMode.disabled = Boolean(initiativeRoll?.rolling || comparison) ||
    ["action", "resolving", "revealing", "extinguish"].includes(phase);
  const battleEffects = get("battle-effects");
  battleEffects.textContent = inCombat ? `Veto: ${fight.veto}/1` : "";
  const armor = get("armor-status");
  armor.hidden = !(inCombat && displayed.armor);
  armor.textContent = armor.hidden ? "" : armorStatus(displayed.armor, displayed.armorTurns, "Gegneraktion");
  const charge = get("charge-status");
  charge.hidden = !(inCombat && displayed.charged);
  charge.textContent = charge.hidden ? "" : `${Rules.actions[displayed.charged].name} vorbereitet`;
  const heroCharge = get("hero-charge-status");
  heroCharge.hidden = !(inCombat && displayed.heroCharged);
  heroCharge.textContent = heroCharge.hidden ? "" : `${Rules.actions[displayed.heroCharged].name} vorbereitet`;
  const enemyArmor = get("enemy-armor");
  enemyArmor.hidden = !(inCombat && displayed.enemyArmor);
  enemyArmor.textContent = enemyArmor.hidden ? "" : armorStatus(displayed.enemyArmor, displayed.enemyArmorTurns, "Spieleraktion");
  get("burn-status").hidden = !(inCombat && displayed.enemyBurning);
  get("hero-burn-status").hidden = !(inCombat && displayed.heroBurning);
  battleEffects.hidden = !inCombat;
  get("hero-broken").hidden = !(inCombat && displayed.heroBroken);
  get("enemy-broken").hidden = !(inCombat && displayed.enemyBroken);
  actions.replaceChildren();
  renderFaces();
  renderAbilityInspector();
  renderInventory();

  switch (phase) {
    case "class":
      if (!tutorialProgress && !testId) {
        showStep("Zum ersten Mal in der Ruine?", "Lerne Bewegung, Würfel und Abfangen in einem kurzen Übungskampf.");
        actions.append(button("Tutorial spielen", chooseTutorialDice, true), button("Direkt zur Deckwahl", () => {
          markTutorial("skipped");
          renderAfterAction();
        }));
        break;
      }
      showStep("Startwürfel wählen", testId ? "Dieser Testraum fehlt oder ist noch nicht spielbar."
        : campaigns.get(requestedCampaign)?.ready === false ? "Die Kampagne enthält keinen vollständigen spielbaren Raumablauf." : "");

      renderSeedSetup();
      for (const candidate of classes) {
        const counts = new Map();
        for (const id of candidate.faces) counts.set(id, (counts.get(id) ?? 0) + 1);
        const summary = [...counts].map(([id, count]) => `${count > 1 ? `${count}× ` : ""}${Rules.actions[id].name}`).join(" · ");
        const start = button(`${candidate.name} · ${summary}`, () => beginRun(candidate));
        start.className = "start-class";
        actions.append(start);
      }
      updateSeedControls();
      actions.append(button("Tutorial spielen", chooseTutorialDice));
      break;
    case "tutorial-mode":
      showStep("Wie möchtest du würfeln?", "Wähle den Würfelmodus für das Tutorial.");
      for (const option of diceMode.options) {
        actions.append(button(option.textContent, () => beginTutorial(option.value), option.value === diceMode.value));
      }
      actions.append(button("Zurück", cancelTutorialSetup));
      break;
    case "explore":
      showStep(level.name, notice || (tutorial
        ? hero.x < 3 ? `${health < stats.life ? "Du bist leicht verletzt. " : ""}Geh mit den Pfeiltasten oder WASD nach rechts zur Truhe.`
          : cleared.has(level.objects[1]) ? "Geh nach rechts zum Ausgang." : "Geh nach rechts zum Wächter. Ein Gegner in deiner Nähe kann einen Kampf auslösen."
        : "Erkunde die Ruine und suche nach dem Ausgang."));
      if (tutorialDiceTip) showTutorialBubble(get("dice-mode-control"), "Hier kannst du später zwischen echten und virtuellen Würfeln wechseln.", [diceMode]);
      else if (tutorialDeckPending()) {
        const edit = get("edit-deck");
        showTutorialBubble(edit.parentElement, "Hier kannst du den Tausch am W6 fortsetzen.", [edit]);
      }
      showVisibleProfiles();
      break;
    case "chest": {
      const randomChest = selectedChest.loot?.mode === "random";
      showStep(selectedChest.type === "cache" ? "Waffenvorrat" : "Truhe",
        randomChest ? "W20 1–12 gewöhnlich · 13–18 ungewöhnlich · 19–20 selten" : "");
      if (randomChest) {
        const { x, y } = selectedChest;
        const randomQuality = seededRandom(`loot-quality:${floorIndex}:${level.name}:${x},${y}`);
        rollControl("w20", "W20 würfeln und öffnen", ({ w20 }) => takeChest(w20), () => 1 + Math.floor(randomQuality() * 20));
      } else {
        const open = button("Öffnen", () => takeChest(), true);
        actions.append(open);
        if (tutorial) showTutorialBubble(open, "Öffne die Truhe. Den Fund siehst du danach in deiner Tasche.");
      }
      const back = button("Weitergehen", finishChest);
      back.id = "chest-back";
      actions.append(back);
      break;
    }
    case "loot":
      showStep("Eingepackt", lootMessage);
      actions.append(button("Weiter", finishChest, true));
      break;
    case "route": {
      const { title = "Weggabelung", detail, choices, backLabel = "Zurück" } = routeMenu;
      showStep(title, detail);
      for (const route of choices) {
        const choice = button(route.label, route.follow, route.primary);
        if (route.theme) choice.dataset.theme = route.theme;
        if (route.description) choice.title = route.description;
        actions.append(choice);
      }
      const back = button(backLabel, () => {
        routeMenu = null;
        journey = "explore";
        renderAfterAction();
      });
      back.id = "route-back";
      actions.append(back);
      break;
    }
    case "initiative":
      if (initiativeRoll.rolling) {
        showStep("Initiative", "Die Würfel rollen.");
      } else if (comparison) {
        const tied = comparison.heroTotal === comparison.enemyTotal;
        showStep(comparison.heroFirst ? "Du beginnst" : `${fight.opponent.name} beginnt`,
          tied ? "Bei Gleichstand beginnst du." : "Der höhere Gesamtwert beginnt.");
        actions.append(button("Weiter zum ersten Zug", beginCombat, true));
      } else {
        const manual = realDice("w20").length ? " Würfle deinen W20 und trage das Ergebnis ein." : "";
        showStep("Wer beginnt?", `Beide würfeln einen W20 und addieren ihren Initiativewert.${manual}`);
        const control = rollControl("w20", "Initiative würfeln", rollInitiative,
          () => tutorial ? 12 : 1 + Math.floor(heroInitiativeRandom() * 20));
        if (tutorial) showTutorialBubble(control, "W20 plus Initiative entscheidet, wer im Kampf beginnt.");
      }
      break;
    case "revealing":
      showStep("Würfel fliegen", "");
      break;
    case "resolving":
      showStep("", "");
      if (playback.ready) actions.append(button("Weiter", advanceCombat, true));
      break;
    case "extinguish": {
      const { extinguishValue, extinguishReroll, rolling } = playback;
      if (rolling) {
        showStep("Löschwurf", "Der W20 rollt.");
      } else if (!extinguishValue || extinguishReroll) {
        showStep(extinguishReroll ? "Löschwurf wiederholen" : "Löschwurf", `Ab W20 ${Rules.effects.extinguishAt} erlischt der Brand.`);
        rollControl("w20", "W20 würfeln", ({ w20 }) => commitExtinguish(w20), () => 1 + Math.floor(playerStatusRandom() * 20));
        if (extinguishReroll) actions.append(button("Zum Ergebnis zurück", cancelExtinguishReroll));
      } else {
        showStep(`Löschwurf: W20 ${extinguishValue}`, extinguishValue >= Rules.effects.extinguishAt ? "Brand erlischt beim Übernehmen." : `Beim Übernehmen verlierst du bis zu ${Rules.effects.burnDamage} LP. Der Brand bleibt.`);
        actions.append(button("Ergebnis übernehmen", acceptExtinguish, true));
        if (fight.veto) actions.append(button("Veto: W20 neu", () => {
          playback.extinguishReroll = true;
          if (!realDice("w20").length) commitExtinguish(1 + Math.floor(playerStatusRandom() * 20));
          else renderAfterAction();
        }));
      }
      break;
    }
    case "ability": {
      if (fight.heroFrozen) {
        showStep("Eingefroren", "Du setzt diese Aktion aus.");
        actions.append(button("Zug aussetzen", () => resolve(), true));
        break;
      }
      if (fight.heroCharged) {
        showStep(`${Rules.actions[fight.heroCharged].name} vorbereitet`, "Der W20 bestimmt die Wirkung.");
        rollControl("w20", "W20 würfeln", commitRound, roundRoll);
        renderItemActions();
        break;
      }
      const exercise = tutorialExercise();
      showStep(exercise ? exerciseTitle(exercise) : "W6 und W20", diceMode.value === "physical" ? "Wirf beide Würfel und trage beide Zahlen ein."
        : diceMode.value === "mixed" ? "Trage deinen W20 ein. Der virtuelle W6 fällt beim Übernehmen."
        : "Der W6 wählt die Fähigkeit. Der W20 bestimmt ihre Wirkung.");
      const control = rollControl("both", "W6 und W20 gemeinsam würfeln", commitRound, roundRoll);
      if (exercise?.id === "play") {
        showTutorialBubble(control, "Der W6 wählt die Fähigkeit. Der W20 bestimmt, wie stark sie wirkt.");
      }
      renderItemActions();
      break;
    }
    case "action": {
      const ability = Rules.abilityFor(fight);
      const { amount, extra } = Rules.preview(fight);
      const options = combatChoices();
      const exercise = tutorialExercise();
      const tip = exercise?.id === "veto" && !fight.veto ? "Veto eingesetzt. Spiele den neuen Wurf aus." : exercise?.tip;
      const title = ability.prepares || ability.lifeLoss ? ability.name : `${ability.name}: ${amount} ${ability.effect}`;
      showStep(exercise ? exerciseTitle(exercise) : title,
        [exercise ? title : "", rollText(fight.roll), extra].filter(Boolean).join(" · "));
      if (rerollTarget) {
        const target = rerollTarget;
        const control = rollControl(target, "Neu würfeln", values => commitVeto(target, values));
        if (exercise?.id === "veto") {
          showTutorialBubble(control, "Würfle die angezeigten Würfel neu und übernimm ihre Werte.");
        }
        const back = button("Zurück zum Wurf", () => {
          rerollTarget = null;
          renderAfterAction();
        });
        back.id = "veto-back";
        actions.append(back);
      } else {
        const choices = document.createElement("div");
        choices.className = "combat-choices";
        if (options.play) choices.append(button("Ausspielen", () => resolve(), true));
        if (options.guard && Rules.canGuard(ability)) {
          const guarded = Rules.preview(fight, true);
          const guardEffect = ability.prepares ? "" : `${guarded.amount} ${ability.effect} · `;
          const guardLabel = `Abfangen · ${guardEffect}bis zu ${Rules.guard.block} blocken`;
          const guardAction = button(guardLabel, () => resolve(null, true), !options.play);
          guardAction.title = "Abfangen verwendet die Grundwirkung ohne Zusatzeffekte.";
          choices.append(guardAction);
        }
        if (choices.childElementCount) {
          actions.append(choices);
          if (exercise) showTutorialBubble(choices, tip, [...choices.children]);
        }
        renderItemActions();
        if (options.veto) {
          const vetoOptions = document.createElement("div");
          vetoOptions.className = "veto-options";
          vetoOptions.setAttribute("role", "group");
          vetoOptions.setAttribute("aria-label", "Veto: Würfel neu werfen");
          const targets = fight.heroCharged ? [["w20", "W20 neu"]] : [["w6", "W6 neu"], ["w20", "W20 neu"], ["both", "Beide neu"]];
          for (const [target, label] of targets) {
            vetoOptions.append(button(label, () => {
              if (!realDice(target).length) {
                commitVeto(target, Object.fromEntries(rollTargets[target].map(key => [key, virtualRoll(key)])));
                return;
              }
              rerollTarget = target;
              renderAfterAction();
              actions.querySelector("input, .primary")?.focus({ preventScroll: true });
            }, exercise?.id === "veto" && target === "w20"));
          }
          actions.append(vetoOptions);
          if (exercise?.id === "veto") showTutorialBubble(vetoOptions, tip, [...vetoOptions.children]);
        }
      }
      break;
    }
    case "reward": {
      if (tutorial) {
        showStep("Übung geschafft", `Du hast Ausspielen, Abfangen und das Veto ausprobiert. ${battleLoot}`);
        const edit = button("W6 umbauen", () => leaveBattle(), true);
        actions.append(edit);
        showTutorialBubble(edit, "Öffne den Würfeleditor, um deine neue Fähigkeit einzusetzen.");
        break;
      }
      const choices = battleLoot ? [] : battleRewards();
      showStep(`${fight.opponent.name} besiegt · +${fight.opponent.gold} Gold`, battleLoot ||
        (choices.length ? "Wähle deine Belohnung." : fight.opponent.boss ? "Das letzte Siegel ist gebrochen." : "Der Weg liegt vor dir."));
      for (const entry of choices) {
        const choice = button(`${RoomFiles.lootName(entry)} aufnehmen`, () => {
          if (collectBattleLoot(entry)) leaveBattle();
        });
        choice.title = RoomFiles.lootDetail(entry);
        actions.append(choice);
      }
      if (!choices.length) actions.append(button(queuedEnemies.length ? `Nächster Kampf · ${queuedEnemies[0].name}` : "Weiter erkunden", () => leaveBattle(), true));
      break;
    }
    case "shop": {
      showStep(`Händler · ${gold} Gold`, shopMessage);
      const stock = shopStock();
      for (const id of stock.filter(id => Rules.items[id])) {
        const item = Rules.items[id];
        const buyItem = button(`${item.name} einpacken · ${item.summary} · ${item.price} Gold`, () => purchase(id));
        if (boughtItems.has(id)) buyItem.textContent = `${item.name} verkauft`;
        buyItem.disabled = boughtItems.has(id) || gold < item.price;
        actions.append(buyItem);
      }
      for (const id of stock.filter(id => Rules.actions[id])) {
        const count = collection[id] ?? 0;
        const offer = button(`${Rules.actions[id].name} ansehen · ${shop.copy} Gold · ${count}/${abilityCap}`, () => {
          shopMessage = "";
          rewardAbility = id;
          inspectedAbility = id;
          inspectedFace = null;
          render();
          get("inspected-name").scrollIntoView({ block: "nearest" });
          get("confirm-reward").focus({ preventScroll: true });
        });
        offer.id = `shop-${id}`;
        if (boughtItems.has(id)) {
          offer.textContent = `${Rules.actions[id].name} verkauft`;
          offer.disabled = true;
        }
        actions.append(offer);
      }
      actions.append(button(nextUpgrade ? "Weiter zum Abstieg" : "Weiter zum Raum", () => {
        if (nextUpgrade) {
          cameThroughShop = true;
          journey = "upgrade";
          renderAfterAction();
        } else {
          enterNextFloor();
        }
      }, true));
      break;
    }
    case "deck": {
      const practicing = tutorialDeckPending();
      const newFace = Rules.actions[tutorialDeckReward].name;
      const swapped = practicing && deckDraft.includes(tutorialDeckReward);
      if (practicing) {
        showStep("W6 umbauen", "");
        if (!swapped && selectedSlot === null) {
          showTutorialBubble(faces, `Wähle die Seite am W6, die du durch ${newFace} ersetzen möchtest.`, [...faces.querySelectorAll("button")]);
        }
      } else {
        showStep("W6 umbauen", selectedSlot === null ? "Wähle eine Seite zum Tauschen oder Bearbeiten."
          : `Seite ${selectedSlot + 1} · Wähle eine andere Seite zum Tauschen oder eine Fähigkeit aus der Sammlung.`);
      }
      for (const [id, count] of Object.entries(collection)) {
        if (practicing && id !== tutorialDeckReward) continue;
        const inUse = equipped(id);
        const label = practicing ? `${newFace} einsetzen` : `${Rules.actions[id].name} · ${inUse}/${count} belegt`;
        const equipButton = button(label, () => equip(id));
        equipButton.disabled = selectedSlot === null || deckDraft[selectedSlot] === id || inUse >= count;
        actions.append(equipButton);
        if (practicing && !equipButton.disabled) {
          showTutorialBubble(equipButton, `Setze ${newFace} auf die gewählte Seite ${selectedSlot + 1}.`);
        }
      }
      if (!practicing) {
        const empty = button("Seite leeren", () => equip(null));
        empty.disabled = selectedSlot === null || !deckDraft[selectedSlot];
        actions.append(empty);
      }
      const save = button("W6 bestätigen", () => leaveDeck(true), true);
      save.disabled = !deckComplete();
      actions.append(save, button("Abbrechen", () => leaveDeck(false)));
      if (swapped) showTutorialBubble(save, `Bestätige deinen neuen W6 mit ${newFace}.`);
      break;
    }
    case "lost":
      showStep("Der Lauf ist beendet", `Du bist auf Ebene ${floorIndex + 1} gefallen.`);
      actions.append(button("Neuer Lauf", reset, true));
      break;
    case "upgrade":
      showStep("Der Weg nach unten", "Wähle eine Aufwertung. Deine LP werden in die nächste Ebene mitgenommen.");
      for (const choice of upgrades) actions.append(button(choice.label, () => upgrade(choice)));
      break;
    case "finished":
      const title = tutorial ? "Tutorial abgeschlossen" : testRoom ? "Raumtest abgeschlossen" : campaigns.has(runMode) ? "Kampagne abgeschlossen" : "Ruine durchquert";
      showStep(title, `Du erreichst den Ausgang mit ${health} LP und ${gold} Gold.`);
      actions.append(button(tutorial ? "Zum Hauptspiel" : "Neuer Lauf", reset, true));
      break;
  }
}

get("restart").addEventListener("click", reset);
get("open-bestiary").addEventListener("click", () => openBestiary());
get("bestiary-enemy").addEventListener("change", renderBestiaryEntry);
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
});
diceMode.addEventListener("change", () => {
  render();
});
function paintMap() {
  const { width, height } = arena.getBoundingClientRect();
  if (!width || !height) return;
  const aspect = width / height;
  const sightSpan = 2 * Ruin.sightRadius + 1;
  const minimumRows = Math.min(sightSpan, level.tiles.length);
  const minimumCols = Math.min(sightSpan, level.tiles[0].length);
  const roomRows = Math.min(10, level.tiles[0].length / aspect, level.tiles.length);
  const viewHeight = Math.ceil(Math.max(minimumRows, minimumCols / aspect, roomRows) * Ruin.size);
  const viewWidth = Math.max(minimumCols * Ruin.size, Math.round(viewHeight * aspect));
  if (arena.width !== viewWidth) arena.width = viewWidth;
  if (arena.height !== viewHeight) arena.height = viewHeight;
  const camera = (tile, length, viewport) => {
    const maximum = length * Ruin.size - viewport;
    return maximum < 0 ? Math.floor(maximum / 2)
      : Math.round(Math.max(0, Math.min(maximum, (tile + .5) * Ruin.size - viewport / 2)));
  };
  const pose = mapMovement?.pose ?? hero;
  mapView = {
    x: camera(pose.x, level.tiles[0].length, viewWidth),
    y: camera(pose.y, level.tiles.length, viewHeight),
  };
  const lit = mapMovement?.lit ?? Ruin.visibleTiles(level, hero);
  for (const tile of lit) known.add(tile);
  const time = reducedMotion.matches ? 0 : Math.floor(performance.now() / 120);
  Ruin.paint(arena, level, { ...pose, facing: heroFacing }, known, lit, cleared, exitUnlocked(), mapView, time);
}

new ResizeObserver(paintMap).observe(arena);
window.setInterval(() => {
  if (!fight && !mapMovement && journey === "explore" && !document.hidden && !reducedMotion.matches) paintMap();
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
  if (event.ctrlKey || event.altKey || event.metaKey || get("bestiary").open) return;
  const dialog = get("combat-bag");
  const modal = dialog.open;
  const editing = event.target.matches("input, select, textarea");
  const key = event.key.toLowerCase();
  if (key === "enter" && event.repeat) {
    event.preventDefault();
    return;
  }
  if (key === "escape" && !modal) {
    if (playback?.extinguishReroll) cancelExtinguishReroll();
    else if (journey === "tutorial-mode") cancelTutorialSetup();
    else if (journey === "deck") leaveDeck(false);
    else if (get("veto-back")) get("veto-back").click();
    else if (get("route-back")) get("route-back").click();
    else if (get("chest-back")) finishChest();
    else if (!get("ability-inspector").hidden) get("close-inspector").click();
    else if (!fight && journey === "upgrade" && cameThroughShop) {
      journey = "shop";
      renderAfterAction();
    } else return;
    event.preventDefault();
    return;
  }
  if (event.target.id === "seed-input" && key === "enter") {
    event.preventDefault();
    actions.querySelector(".start-class:not(:disabled)")?.focus();
    return;
  }
  if (editing) {
    if (key === "enter" && event.target.matches(".roll-fields input") && event.target.validity.valid) {
      const blank = [...actions.querySelectorAll(".roll-fields input")].find(input => !input.validity.valid);
      if (blank) {
        event.preventDefault();
        blank.focus();
      }
    }
    return;
  }
  const direction = keys[key];
  if (!fight && journey === "explore" && direction) {
    event.preventDefault();
    step(direction);
    return;
  }
  if (journey === "explore" && canOpenDeck() && key === "e") {
    openDeck();
    return;
  }
  const scope = modal ? "#combat-bag button" :
    journey === "deck" ? "#faces button, #actions button" :
    "#actions button, #actions input, #inventory-items button, #edit-deck, #confirm-reward";
  const controls = [...document.querySelectorAll(scope)].filter(control => !control.disabled && control.getClientRects().length);
  if (direction && key.startsWith("arrow") && controls.length) {
    event.preventDefault();
    const index = controls.indexOf(document.activeElement);
    const delta = direction === "up" || direction === "left" ? -1 : 1;
    controls[index < 0 ? 0 : (index + delta + controls.length) % controls.length].focus();
  } else if (key === "enter" && !event.target.matches("button") && controls.length && (fight || journey !== "explore")) {
    event.preventDefault();
    const primary = controls.find(control => control.matches("#actions .primary"));
    (primary ?? controls[0]).focus();
  }
});

Promise.all([RoomFiles.load(), Ruin.loadArt()]).then(([saved]) => {
  bestiary = saved.bestiary ?? {};
  ownRooms = saved.rooms.map(entry => RoomFiles.playable(entry.room)).filter(Boolean);
  const bundled = RoomFiles.decode(EmberLabyrinth);
  const bundledRooms = bundled.rooms.map(RoomFiles.playable);
  campaigns.set("emberLabyrinth", { name: bundled.name, rooms: bundledRooms, links: bundled.links,
    ready: RoomFiles.campaignIssues(bundledRooms, bundled.links).length === 0 });
  const customRooms = saved.order.map(id => RoomFiles.playable(saved.rooms.find(entry => entry.id === id)?.room));
  campaigns.set("campaign", { name: saved.campaignName || "Eigene Kampagne", rooms: customRooms, links: saved.links,
    ready: RoomFiles.campaignIssues(customRooms, saved.links).length === 0 });
  if (campaigns.get(requestedCampaign)?.ready) runMode = requestedCampaign;
  testRoom = testId ? RoomFiles.playable(saved.rooms.find(entry => entry.id === testId)?.room) : null;
  if (testRoom) get("maker-link").href = `maker.html?room=${encodeURIComponent(testId)}`;
  reset();
});
