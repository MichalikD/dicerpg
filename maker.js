"use strict";

const byId = id => document.getElementById(id);
let data;
let saves = Promise.resolve(true);
let conflictNotice = "";
const statusLine = byId("maker-status");
const roomSelect = byId("room-select");
const roomName = byId("room-name");
const grid = byId("grid");
const roomArt = byId("room-art");

const requestedRoom = new URLSearchParams(location.search).get("room");
let active;
let brush = { type: "inspect", value: "" };
let editedChest;
let editedEnemy;
let activeCell = 0;

function control(text, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", action);
  return button;
}

function persist(entries = [], campaignChanged = false) {
  const selected = active;
  if (!conflictNotice) statusLine.textContent = "Speichert …";
  saves = saves.then(async () => {
    try {
      const campaign = campaignChanged ? {
        name: data.campaignName, order: [...data.order], links: structuredClone(data.links), revision: data.campaignRevision,
      } : null;
      const submitted = structuredClone(entries);
      const result = await RoomFiles.save({ entries: submitted, campaign, activeId: selected.id });
      let conflict = false;
      let removedConflict = false;
      let renamed = false;
      result.changes.forEach((change, index) => {
        const entry = entries[index];
        const previousName = submitted[index].room.name;
        entry.revision = change.saved.revision;
        if (entry.room.name === previousName && entry.room.name !== change.saved.room.name) {
          entry.room.name = change.saved.room.name;
          if (active === entry && roomName.value === previousName) roomName.value = entry.room.name;
          renamed = true;
        }
        if (change.conflict) {
          entry.id = change.saved.id;
          if (change.existing) data.rooms.push(change.existing);
          conflict = true;
          removedConflict ||= change.removed;
        }
      });
      const deleted = new Set(result.deletedRooms);
      const hasDeleted = data.rooms.some(entry => deleted.has(entry.id));
      data.rooms = data.rooms.filter(entry => !deleted.has(entry.id));
      const merged = result.rooms.filter(entry => !data.rooms.some(local => local.id === entry.id));
      data.rooms.push(...merged);
      if (campaign && !result.campaignConflict) {
        data.campaignRevision = result.campaignRevision;
        if (conflict) {
          const replacements = new Map(result.changes.map(change => [change.original, change.saved.id]));
          data.order = data.order.map(id => replacements.get(id) ?? id);
        }
      }
      if (deleted.has(active.id)) {
        active = data.rooms[0] ?? addRoom(RoomFiles.blank());
        history.replaceState(null, "", "maker.html");
        render();
      } else if (conflict || merged.length || hasDeleted || renamed) {
        renderRoomList();
        renderOrder();
      }
      if (conflict) {
        history.replaceState(null, "", "maker.html");
        conflictNotice = removedConflict ? "Der Raum wurde in einem anderen Tab gelöscht. Deine Änderungen sind als neuer Entwurf gespeichert."
          : "Speicherkonflikt: Beide Raumfassungen sind gespeichert. Deine Änderung steht als Tab-Konflikt in der Raumliste.";
        statusLine.textContent = conflictNotice;
      } else if (result.campaignConflict) {
        statusLine.textContent = "Die Kampagne wurde in einem anderen Tab geändert. Exportiere deine Fassung als JSON, bevor du neu lädst.";
      } else {
        statusLine.textContent = conflictNotice || (renamed ? "Der Raumname war bereits vergeben. Der Entwurf hat eine Nummer erhalten."
          : "Auf diesem Gerät gespeichert.");
      }
      return !result.campaignConflict;
    } catch {
      statusLine.textContent = "Der Browser konnte nicht speichern. Exportiere deine Arbeit als JSON.";
      return false;
    }
  });
  return saves;
}

function addRoom(room) {
  const entry = { id: crypto.randomUUID(), room: { ...room, name: RoomFiles.uniqueRoomName(room.name, data.rooms) } };
  data.rooms.push(entry);
  return entry;
}

function validate() {
  const issues = RoomFiles.problems(active.room);
  byId("issues").replaceChildren(...issues.map(issue => {
    const item = document.createElement("li");
    item.textContent = issue;
    return item;
  }));
  byId("test-room").disabled = issues.length > 0;
  byId("add-room").disabled = data.order.length >= 30;
  const problems = data.order.length ? RoomFiles.campaignIssues(campaignRooms().map(RoomFiles.playable), validLinks()) : [];
  byId("campaign-issues").textContent = problems.join(" ");
  byId("play-campaign").disabled = !data.order.length || problems.length > 0;
  byId("export-campaign").disabled = !data.order.length;
}

function focusCell(index) {
  const cell = grid.children[index];
  if (!cell) return;
  if (grid.children[activeCell]) grid.children[activeCell].tabIndex = -1;
  activeCell = index;
  cell.tabIndex = 0;
  cell.focus({ preventScroll: true });
}

function paint(x, y, index) {
  const room = active.room;
  const onCell = point => point?.x === x && point?.y === y;
  const point = { x, y };
  const existing = room.objects.find(onCell);
  if (brush.type === "inspect") {
    if (existing?.type === "chest") openChestEditor(point, index, existing);
    else if (existing?.type === "enemy") showEnemyProfile(existing, { point, index });
    else showEnemyProfile(null);
    return;
  }
  if (brush.type === "chest") {
    if (Ruin.walkable(room, x, y)) openChestEditor(point, index, existing?.type === "chest" ? existing : null);
    else statusLine.textContent = "Platziere die Truhe auf begehbarem Boden.";
    return;
  }
  if (brush.type === "enemy-pool") {
    if (Ruin.walkable(room, x, y)) openEnemyEditor(point, index, existing?.type === "enemy" ? existing : null, true);
    else statusLine.textContent = "Platziere den Gegner auf begehbarem Boden.";
    return;
  }
  if (brush.type === "required" && existing?.type !== "enemy") {
    statusLine.textContent = "Wähle ein Feld mit einem Gegner.";
    return;
  }
  if (brush.type === "required") {
    existing.required = !existing.required;
  } else if (brush.type === "enemy" && existing?.type === "enemy" && existing.kind === brush.value) {
    existing.required = byId("required-enemy").checked;
  } else if (brush.type === "tile") {
    const row = room.tiles[y];
    room.tiles[y] = row.slice(0, x) + brush.value + row.slice(x + 1);
  } else {
    if (brush.type !== "clear" && !Ruin.walkable(room, x, y)) {
      statusLine.textContent = "Platziere das Objekt auf begehbarem Boden.";
      return;
    }
    room.objects = room.objects.filter(object => !onCell(object));
    if (onCell(room.start)) room.start = null;
    if (brush.type === "start") room.start = point;
    else if (brush.type === "exit") room.objects.push({ ...point, type: "exit" });
    else if (brush.type === "enemy") room.objects.push({ ...point, type: "enemy", kind: brush.value, required: byId("required-enemy").checked });
  }
  let campaignChanged = pruneLinks();
  if (brush.type === "exit" && existing?.type !== "exit") {
    data.order.forEach((id, from) => {
      if (id !== active.id) return;
      data.links.push({ from, ...point, to: "next", shop: false, upgrade: false });
      campaignChanged = true;
    });
  }
  persist([active], campaignChanged);
  renderGrid();
  showResize();
  focusCell(index);
  if (brush.type === "exit" || existing?.type === "exit") renderOrder();
  else validate();
}

function renderRoomArt() {
  const room = active.room;
  roomArt.width = room.tiles[0].length * Ruin.size;
  roomArt.height = room.tiles.length * Ruin.size;
  const objects = RoomFiles.placeObjects(room.objects);
  const unlocked = objects.every(object => !object.guardian);
  Ruin.paint(roomArt, { ...room, objects }, room.start, null, null, new Set(), unlocked, { x: 0, y: 0 }, 0);
}

function renderGrid() {
  const room = active.room;
  const width = room.tiles[0].length;
  grid.style.setProperty("--columns", width);
  const placements = new Map(room.objects.map(object => [object.y * width + object.x, object]));
  const cells = room.tiles.flatMap((row, y) => [...row].map((tile, x) => {
    const index = y * width + x;
    const placed = placements.get(index);
    const start = room.start?.x === x && room.start?.y === y;
    const label = start ? "Start" : placed?.type === "enemy" ? enemyLabel(placed) + (placed.required ? " · Pflichtgegner" : "")
      : placed?.type === "chest" ? `Truhe · ${RoomFiles.chestLabel(placed)}`
        : placed?.type === "exit" ? "Ausgang" : "";
    const cell = control("", () => paint(x, y, index));
    const marker = `${placed?.options ? "?" : ""}${placed?.required ? "⚑" : ""}`;
    if (marker) cell.dataset.marker = marker;
    cell.tabIndex = index === activeCell ? 0 : -1;
    cell.setAttribute("aria-label", `Feld ${x + 1}, ${y + 1} · ${Ruin.tiles[tile].name}${label ? ` · ${label}` : ""}`);
    cell.title = label || Ruin.tiles[tile].name;
    cell.addEventListener("focus", () => {
      if (grid.children[activeCell]) grid.children[activeCell].tabIndex = -1;
      activeCell = index;
      cell.tabIndex = 0;
    });
    return cell;
  }));
  grid.replaceChildren(...cells);
  renderRoomArt();
}

grid.addEventListener("keydown", event => {
  const width = active.room.tiles[0].length;
  const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -width, ArrowDown: width }[event.key];
  if (delta === undefined) return;
  event.preventDefault();
  focusCell(activeCell + delta);
});

function addBrush(parent, type, value, label) {
  const button = control(label, () => {
    brush = { type, value };
    showEnemyProfile(type === "enemy" ? { kind: value } : null);
    document.querySelectorAll(".maker-tools [aria-pressed]").forEach(node => {
      node.setAttribute("aria-pressed", String(node === button));
    });
  });
  button.setAttribute("aria-pressed", String(brush.type === type && brush.value === value));
  byId(parent).append(button);
}
addBrush("objects", "inspect", "", "Ansehen / bearbeiten");
Object.entries(Ruin.tiles).forEach(([value, tile]) => addBrush("tiles", "tile", value, tile.name));
addBrush("objects", "start", "", "Startpunkt");
addBrush("objects", "exit", "", "Ausgang");
addBrush("objects", "chest", "", "Truhe");
Object.entries(Rules.enemies).forEach(([value, enemy]) => addBrush("objects", "enemy", value, enemy.name));
addBrush("objects", "enemy-pool", "", "Zufallsgegner");
addBrush("objects", "required", "", "Pflichtgegner umschalten");
addBrush("objects", "clear", "", "Platzierung löschen");

function enemyLabel(placement) {
  return placement.options ? "Zufallsgegner"
    : Rules.enemyProfile(placement)?.name ?? "Unbekannter Gegnertyp";
}

function showEnemyProfile(placement, cell) {
  const panel = byId("enemy-profile");
  const edit = byId("edit-enemy-profile");
  panel.hidden = !placement;
  edit.hidden = !cell;
  if (!placement) return;
  edit.onclick = cell ? () => openEnemyEditor(cell.point, cell.index, placement, Boolean(placement.options)) : null;
  byId("profile-name").textContent = enemyLabel(placement);
  const profiles = placement.options ?? [placement];
  const single = profiles.length === 1;
  byId("profile-stats").textContent = single ? "" : `${profiles.length} mögliche Gegner`;
  byId("profile-actions").replaceChildren(...profiles.flatMap(choice => {
    const enemy = Rules.enemyProfile(choice);
    if (!enemy) {
      if (single) byId("profile-stats").textContent = "Wähle beim Bearbeiten einen vorhandenen Gegnertyp.";
      return [];
    }
    const stats = document.createElement("dd");
    stats.textContent = `${Rules.ranks[enemy.rank].name} · ${enemy.health} LP · Initiative ${enemy.initiative} · ${enemy.gold} Gold`;
    const heading = document.createElement("dt");
    heading.textContent = enemy.name;
    if (single) byId("profile-stats").textContent = stats.textContent;
    return [...(single ? [] : [heading, stats]), ...Rules.enemyActions(enemy).flatMap(action => {
      const name = document.createElement("dt");
      name.textContent = action.name;
      const detail = document.createElement("dd");
      detail.textContent = action.detail;
      return [name, detail];
    })];
  }));
}

const enemyEditor = byId("enemy-editor");
const enemyStats = Object.keys(Rules.enemyStatLimits);
for (const [stat, [min, max]] of Object.entries(Rules.enemyStatLimits)) {
  const input = byId(`enemy-${stat}`);
  input.min = min;
  input.max = max;
}
const enemyMoves = byId("enemy-moves");
const addEnemyAction = byId("enemy-add-action");
const enemyLoot = byId("enemy-loot");
const enemyCatalog = Object.entries(Rules.enemies);
const weightPercent = new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 1 });
byId("enemy-weight-help").textContent = `Mindestens ${Rules.enemyActionMinimum} Aktionen. Der Anteil ergibt sich aus dem Gewicht im Verhältnis zur Summe.`;
byId("enemy-base").replaceChildren(...enemyCatalog.map(([id, enemy]) => new Option(enemy.name, id)));

function lootOptions() {
  return Object.entries(RoomFiles.lootTypes).map(([kind, { label, catalog }]) => {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const [id, entry] of Object.entries(catalog)) group.append(new Option(entry.name, `${kind}:${id}`));
    return group;
  });
}

function renderEnemyWeights() {
  const weights = editedEnemy.weights;
  const rows = new Map();
  const updateOdds = () => {
    const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0);
    for (const [id, output] of rows) output.textContent = total > 0 ? weightPercent.format(weights.get(id) / total) : "–";
  };
  enemyMoves.replaceChildren(...Array.from(weights, ([id, weight]) => {
    const row = document.createElement("li");
    const label = document.createElement("label");
    const input = document.createElement("input");
    const output = document.createElement("output");
    const name = Rules.actions[id].name;
    input.type = "number";
    input.id = `enemy-weight-${id}`;
    input.min = 1;
    input.max = Rules.enemyWeightLimit;
    input.required = true;
    input.value = weight;
    input.addEventListener("input", () => {
      weights.set(id, input.validity.valid ? input.valueAsNumber : NaN);
      updateOdds();
    });
    label.htmlFor = input.id;
    label.textContent = name;
    output.setAttribute("for", input.id);
    rows.set(id, output);
    const remove = control("Entfernen", () => {
      if (weights.size <= Rules.enemyActionMinimum) return;
      weights.delete(id);
      renderEnemyWeights();
      addEnemyAction.focus();
    });
    remove.disabled = weights.size <= Rules.enemyActionMinimum;
    remove.setAttribute("aria-label", `${name} entfernen`);
    row.append(label, input, output, remove);
    return row;
  }));
  updateOdds();
  const available = Object.entries(Rules.actions).filter(([id]) => !weights.has(id))
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, "de"));
  addEnemyAction.replaceChildren(new Option("Aktion auswählen", ""), ...available.map(([id, action]) => new Option(action.name, id)));
  addEnemyAction.disabled = !available.length;
  byId("enemy-add-move").disabled = true;
}

function fillEnemyProfile() {
  const kind = byId("enemy-base").value;
  const base = Rules.enemies[kind];
  const overrides = editedEnemy.placement?.kind === kind ? editedEnemy.placement.overrides : undefined;
  const enemy = Rules.enemyProfile({ kind, overrides });
  for (const stat of enemyStats) byId(`enemy-${stat}`).value = enemy[stat];
  editedEnemy.weights = new Map(Object.entries(enemy.actionWeights));
  renderEnemyWeights();
  const defaultLoot = base.loot?.map(RoomFiles.lootName).join(", ");
  enemyLoot.replaceChildren(new Option(defaultLoot ? `Standard · ${defaultLoot}` : "Standard · Kein Loot", "default"),
    new Option("Kein Loot", ""), ...lootOptions());
  const entry = overrides?.loot?.[0];
  enemyLoot.value = overrides?.loot === undefined ? "default" : entry ? `${entry.kind}:${entry.id}` : "";
}

function openEnemyEditor(point, index, placement, poolMode) {
  const options = new Map((placement?.options ?? (placement ? [placement] : [])).map(choice => [choice.kind, choice]));
  editedEnemy = { point, index, placement, options, poolMode };
  byId("enemy-editor-title").textContent = poolMode ? "Zufallsgegner" : "Gegner bearbeiten";
  byId("enemy-profile-fields").hidden = byId("enemy-profile-fields").disabled = poolMode;
  byId("enemy-pool-fields").hidden = byId("enemy-pool-fields").disabled = !poolMode;
  byId("save-enemy").textContent = poolMode ? "Gegnerpool speichern" : "Änderungen speichern";
  byId("enemy-editor-required").checked = placement?.required ?? byId("required-enemy").checked;
  byId("enemy-editor-error").textContent = "";
  if (poolMode) {
    byId("enemy-pool").replaceChildren(...enemyCatalog.map(([id, enemy]) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = id;
      input.checked = options.has(id);
      label.append(input, enemy.name);
      return label;
    }));
  } else {
    byId("enemy-base").value = Object.hasOwn(Rules.enemies, placement?.kind) ? placement.kind : enemyCatalog[0][0];
    fillEnemyProfile();
  }
  enemyEditor.showModal();
}

function saveEnemyPlacement(choice) {
  const { point, index } = editedEnemy;
  const onCell = value => value?.x === point.x && value?.y === point.y;
  const room = active.room;
  room.objects = room.objects.filter(object => !onCell(object));
  if (onCell(room.start)) room.start = null;
  const placement = { ...point, type: "enemy", required: byId("enemy-editor-required").checked, ...choice };
  room.objects.push(placement);
  persist([active], pruneLinks());
  enemyEditor.close();
  renderGrid();
  renderOrder();
  showResize();
  showEnemyProfile(placement, { point, index });
  focusCell(index);
}

byId("enemy-base").addEventListener("change", fillEnemyProfile);
addEnemyAction.addEventListener("change", () => { byId("enemy-add-move").disabled = !addEnemyAction.value; });
byId("enemy-add-move").addEventListener("click", () => {
  const id = addEnemyAction.value;
  if (!id || editedEnemy.weights.has(id)) return;
  editedEnemy.weights.set(id, 1);
  renderEnemyWeights();
  byId(`enemy-weight-${id}`).focus();
});
byId("enemy-cancel").addEventListener("click", () => enemyEditor.close());
byId("enemy-form").addEventListener("submit", event => {
  event.preventDefault();
  try {
    if (editedEnemy.poolMode) {
      const options = [...byId("enemy-pool").querySelectorAll(":checked")]
        .map(input => RoomFiles.readEnemyChoice(editedEnemy.options.get(input.value) ?? { kind: input.value }));
      if (options.length < 2 || options.length > 20) throw new Error("Wähle 2–20 Gegnertypen.");
      saveEnemyPlacement({ options });
      return;
    }
    const kind = byId("enemy-base").value;
    const base = Rules.enemies[kind];
    const overrides = {};
    for (const stat of enemyStats) {
      const value = byId(`enemy-${stat}`).valueAsNumber;
      if (value !== base[stat]) overrides[stat] = value;
    }
    const weights = [...editedEnemy.weights];
    const original = Object.entries(base.actionWeights);
    if (weights.length !== original.length || weights.some(([id, weight], i) => original[i][0] !== id || original[i][1] !== weight)) {
      overrides.actionWeights = Object.fromEntries(weights);
    }
    if (enemyLoot.value !== "default") {
      const [lootKind, id] = enemyLoot.value.split(":");
      overrides.loot = lootKind ? [{ kind: lootKind, id }] : [];
    }
    saveEnemyPlacement(RoomFiles.readEnemyChoice({ kind, overrides }));
  } catch (error) {
    byId("enemy-editor-error").textContent = error.message;
  }
});

const chestEditor = byId("chest-editor");
const lootMode = byId("loot-mode");
const lootContent = byId("loot-content");

function openChestEditor(point, index, chest) {
  editedChest = { point, index, chest, entry: active };
  lootMode.querySelector('[value="legacy"]')?.remove();
  if (chest && !chest.loot) lootMode.add(new Option("Bisherige Beute", "legacy"));
  lootMode.value = chest?.loot?.mode ?? (chest ? "legacy" : "fixed");
  renderLootChoices();
  if (chest?.loot?.mode === "fixed") lootContent.value = `${chest.loot.kind}:${chest.loot.id}`;
  if (chest?.loot?.mode === "random") lootContent.value = chest.loot.pool;
  updateLootDetail();
  chestEditor.showModal();
}

function renderLootChoices() {
  lootContent.replaceChildren();
  lootContent.disabled = lootMode.value === "legacy";
  if (lootMode.value === "legacy") {
    lootContent.add(new Option(RoomFiles.chestLabel(editedChest.chest), ""));
  } else if (lootMode.value === "random") {
    Object.entries(RoomFiles.lootPools).forEach(([id, name]) => lootContent.add(new Option(name, id)));
  } else {
    lootContent.append(...lootOptions());
    if (editedChest.chest?.item) lootContent.value = `item:${editedChest.chest.item}`;
  }
  byId("loot-content-label").textContent = lootMode.value === "random" ? "Beutepool" : "Inhalt";
  updateLootDetail();
}

function updateLootDetail() {
  const [kind, id] = lootContent.value.split(":");
  byId("loot-detail").textContent = lootMode.value === "legacy"
    ? "Der Gegenstand ist fest. Der Run-Seed bestimmt, ob mit 35 % Chance eine Fähigkeit dazukommt."
    : lootMode.value === "random" ? "Der Run-Seed zieht einen Fund aus diesem Pool."
      : RoomFiles.lootDetail({ kind, id });
}

lootMode.addEventListener("change", renderLootChoices);
lootContent.addEventListener("change", updateLootDetail);
byId("chest-cancel").addEventListener("click", () => chestEditor.close());
byId("chest-form").addEventListener("submit", event => {
  event.preventDefault();
  const { point, index, chest, entry } = editedChest;
  if (entry !== active) return;
  const [kind, id] = lootContent.value.split(":");
  const replacement = lootMode.value === "legacy" ? chest : {
    ...point, type: "chest", loot: lootMode.value === "fixed" ? { mode: "fixed", kind, id } : { mode: "random", pool: lootContent.value },
  };
  if (replacement !== chest) {
    const same = object => object?.x === point.x && object?.y === point.y;
    const room = active.room;
    const replacedExit = room.objects.some(object => same(object) && object.type === "exit");
    room.objects = room.objects.filter(object => !same(object));
    if (same(room.start)) room.start = null;
    room.objects.push(replacement);
    const pruned = pruneLinks();
    persist([active], pruned);
    renderGrid();
    showResize();
    if (pruned || replacedExit) renderOrder();
    else validate();
  }
  chestEditor.close();
  focusCell(index);
});

function renderRoomList() {
  roomSelect.replaceChildren(...data.rooms.map(entry => new Option(entry.room.name || "Unbenannter Raum", entry.id)));
  roomSelect.value = active.id;
}

function campaignRooms() {
  return data.order.map(id => data.rooms.find(entry => entry.id === id)?.room);
}

function validLinks() {
  const rooms = campaignRooms();
  return data.links.filter(link => rooms[link.from]?.objects.some(exit =>
    exit.type === "exit" && exit.x === link.x && exit.y === link.y));
}

function pruneLinks() {
  const links = validLinks();
  const changed = links.length !== data.links.length;
  data.links = links;
  return changed;
}

function roomReferences(id) {
  const positions = data.order.flatMap((roomId, index) => roomId === id ? [index] : []);
  if (!positions.length) return "";
  const rooms = campaignRooms();
  const incoming = rooms.flatMap((room, from) => (room?.objects ?? []).filter(exit => exit.type === "exit")
    .filter(exit => RoomFiles.campaignExits(data.links, rooms.length, from, exit).some(choice => positions.includes(choice.destination)))
    .map(exit => `${room.name} (${exit.x + 1}, ${exit.y + 1})`));
  return `Der Raum steht an Position ${positions.map(index => index + 1).join(", ")} der Kampagne.` +
    (incoming.length ? ` Ausgänge dorthin: ${incoming.join("; ")}.` : "") +
    " Passe die Ausgänge an und entferne den Raum aus der Kampagne, bevor du ihn löschst.";
}

async function deleteActiveRoom() {
  const entry = active;
  const references = roomReferences(entry.id);
  if (references) {
    statusLine.textContent = references;
    return;
  }
  if (!confirm(`„${entry.room.name || "Unbenannter Raum"}“ dauerhaft löschen?`)) return;

  const main = document.querySelector("main");
  main.inert = true;
  try {
    await saves;
    if (active !== entry) return;
    const { status, data: latest } = await RoomFiles.deleteRoom(entry.id, entry.revision);
    if (status === "used") {
      statusLine.textContent = "Der Raum wird in der Kampagne eines anderen Tabs verwendet. Lade den Editor neu, um die Verknüpfungen zu sehen.";
      return;
    }
    if (status === "changed") {
      statusLine.textContent = "Der Raum wurde in einem anderen Tab bearbeitet. Lade den Editor neu und prüfe den aktuellen Entwurf.";
      return;
    }
    data.rooms = latest.rooms;
    active = data.rooms[0] ?? addRoom(RoomFiles.blank());
    history.replaceState(null, "", "maker.html");
    conflictNotice = "";
    render();
    statusLine.textContent = "Raum gelöscht.";
  } catch {
    statusLine.textContent = "Der Browser konnte den Raum nicht löschen.";
  } finally {
    main.inert = false;
    roomSelect.focus();
  }
}

function renderExitLinks(index, exit, rooms, exitIndex) {
  const group = document.createElement("fieldset");
  group.className = "exit-links";
  const title = document.createElement("legend");
  title.textContent = `Ausgang ${exit.x + 1}, ${exit.y + 1}`;
  group.append(title);
  const source = { from: index, x: exit.x, y: exit.y };
  const stored = RoomFiles.exitLinks(data.links, index, exit);
  const links = stored.length ? [...stored] : [{ ...source, to: "next", shop: true, upgrade: true }];
  const standard = index + 1 < rooms.length ? index + 1 : null;
  const targets = rooms.map((room, i) => [i, `${i + 1}. ${room?.name || "Unbenannter Raum"}`]);
  targets.push([null, "Kampagne beenden"]);
  const saveLinks = () => {
    data.links = data.links.filter(link => !stored.includes(link));
    data.links.push(...links.filter(link => link.to !== "next" || link.shop === false || link.upgrade === false));
    persist([], true);
    renderOrder();
    return byId("campaign-order").children[index].querySelectorAll(".exit-links")[exitIndex];
  };
  links.forEach((link, i) => {
    const line = document.createElement("div");
    line.className = "exit-link";
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Ziel ${i + 1} für Ausgang ${exit.x + 1}, ${exit.y + 1}`);
    const available = targets.filter(([to]) => !links.some((other, j) => j !== i && other.to === to));
    if (links.length === 1) available.unshift(["next", "Standardfolge"]);
    for (const [to, name] of available) select.append(new Option(name, String(to)));
    select.value = String(link.to);
    select.addEventListener("change", () => {
      links[i] = { ...link, to: available.find(([to]) => String(to) === select.value)[0] };
      saveLinks().querySelectorAll("select")[i].focus();
    });
    line.append(select);
    for (const [key, name] of [["shop", "Händler"], ["upgrade", "Aufstieg"]]) {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = link[key] ?? true;
      input.disabled = link.to === null || (link.to === "next" && standard === null);
      input.addEventListener("change", () => {
        links[i] = { ...link, [key]: input.checked };
        saveLinks().querySelectorAll(".exit-link")[i].querySelectorAll("input")[key === "shop" ? 0 : 1].focus();
      });
      const label = document.createElement("label");
      label.append(input, name);
      line.append(label);
    }
    if (links.length > 1) {
      const remove = control("Ziel entfernen", () => {
        links.splice(i, 1);
        saveLinks().querySelectorAll("select")[Math.min(i, links.length - 1)].focus();
      });
      line.append(remove);
    }
    group.append(line);
  });
  const used = new Set(links.map(link => link.to === "next" ? standard : link.to));
  const unused = targets.find(([to]) => to !== index && !used.has(to));
  const add = control("Weiteres Ziel hinzufügen", () => {
    if (links[0].to === "next") links[0] = { ...links[0], to: standard };
    links.push({ ...source, to: unused[0], shop: false, upgrade: false });
    saveLinks().querySelectorAll("select")[links.length - 1].focus();
  });
  add.disabled = !unused;
  group.append(add);
  return group;
}

function renderOrder() {
  const field = byId("campaign-order");
  const rooms = campaignRooms();
  field.replaceChildren(...rooms.map((room, index) => {
    const item = document.createElement("li");
    item.textContent = room?.name || "Unbenannter Raum";
    const change = (newIndex, remove = false) => {
      const incoming = data.links.filter(link => link.to === index && link.from !== index);
      if (remove && incoming.length) {
        const exits = incoming.map(link => `${rooms[link.from]?.name} (${link.x + 1}, ${link.y + 1})`);
        statusLine.textContent = `Ändere zuerst die Ausgänge, die hierher führen: ${exits.join(", ")}.`;
        return;
      }
      const indices = data.order.map((_, i) => i);
      const [moved] = indices.splice(index, 1);
      if (!remove) indices.splice(newIndex, 0, moved);
      data.order = indices.map(i => data.order[i]);
      data.links = data.links.map(link => ({
        ...link, from: indices.indexOf(link.from), to: typeof link.to === "number" ? indices.indexOf(link.to) : link.to,
      })).filter(link => link.from !== -1 && link.to !== -1);
      persist([], true);
      renderOrder();
      field.children[Math.min(newIndex, field.children.length - 1)]?.querySelector("button:not(:disabled)")?.focus();
    };
    const up = control("↑", () => change(index - 1));
    up.setAttribute("aria-label", `Raum ${index + 1} nach oben`);
    up.disabled = index === 0;
    const down = control("↓", () => change(index + 1));
    down.setAttribute("aria-label", `Raum ${index + 1} nach unten`);
    down.disabled = index === rooms.length - 1;
    const remove = control("Entfernen", () => change(index, true));
    remove.setAttribute("aria-label", `Raum ${index + 1} aus Kampagne entfernen`);
    item.append(up, down, remove);
    const exits = (room?.objects ?? []).filter(object => object.type === "exit");
    exits.forEach((exit, exitIndex) => item.append(renderExitLinks(index, exit, rooms, exitIndex)));
    return item;
  }));
  validate();
}

function render() {
  activeCell = 0;
  showEnemyProfile(brush.type === "enemy" ? { kind: brush.value } : null);
  renderRoomList();
  roomName.value = active.room.name;
  byId("room-stage").value = active.room.stage ?? 0;
  byId("room-theme").value = active.room.theme ?? "";
  updateRoomDimensions();
  byId("campaign-name").value = data.campaignName;
  renderGrid();
  showResize();
  renderOrder();
}

function exportFile(value, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 4, ...value }, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  statusLine.textContent = "JSON exportiert.";
}

roomSelect.addEventListener("change", () => {
  conflictNotice = "";
  active = data.rooms.find(entry => entry.id === roomSelect.value);
  history.replaceState(null, "", "maker.html");
  persist();
  render();
});
roomName.addEventListener("change", () => {
  const name = roomName.value.trim();
  roomName.value = active.room.name;
  if (!name || RoomFiles.uniqueRoomName(name, data.rooms, active.id) !== name) {
    statusLine.textContent = name ? "Dieser Raumname ist bereits vergeben." : "Gib dem Raum einen Namen.";
    return;
  }
  if (name === active.room.name) return;
  roomName.value = active.room.name = name;
  persist([active]);
  renderRoomList();
  renderOrder();
});
byId("room-stage").addEventListener("change", event => {
  active.room.stage = Number(event.target.value);
  persist([active]);
});
byId("room-theme").append(...Object.entries(Ruin.themes).map(([id, theme]) => new Option(theme.name, id)));
byId("room-theme").addEventListener("change", event => {
  active.room.theme = event.target.value;
  persist([active]);
  renderRoomArt();
});
byId("export-backup").addEventListener("click", async () => {
  const stored = await saves ? await RoomFiles.load() : data;
  const indices = new Map(stored.rooms.map(({ id }, index) => [id, index]));
  exportFile({
    type: "backup", rooms: stored.rooms.map(entry => entry.room),
    order: stored.order.map(id => indices.get(id)), name: stored.campaignName,
    links: stored === data ? validLinks() : stored.links,
  }, "dice-rpg-mapmaker-sicherung.json");
});
byId("new-room").addEventListener("click", () => {
  active = addRoom(RoomFiles.blank());
  history.replaceState(null, "", "maker.html");
  persist([active]);
  render();
  roomName.select();
});
byId("delete-room").addEventListener("click", deleteActiveRoom);
byId("export-room").addEventListener("click", () => exportFile({ type: "room", room: active.room }, "dice-rpg-raum.json"));
byId("test-room").addEventListener("click", async () => {
  if (await saves) location.href = `index.html?test=${encodeURIComponent(active.id)}`;
});
byId("campaign-name").addEventListener("input", event => {
  data.campaignName = event.target.value;
  persist([], true);
});
byId("add-room").addEventListener("click", () => {
  if (data.order.length >= 30) return;
  const from = data.order.length;
  data.order.push(active.id);
  for (const exit of active.room.objects.filter(object => object.type === "exit")) {
    data.links.push({ from, x: exit.x, y: exit.y, to: "next", shop: false, upgrade: false });
  }
  persist([], true);
  renderOrder();
});
byId("export-campaign").addEventListener("click", () => exportFile({
  type: "campaign",
  name: data.campaignName.trim() || "Eigene Kampagne",
  rooms: campaignRooms(),
  links: validLinks(),
}, "dice-rpg-kampagne.json"));
byId("play-campaign").addEventListener("click", async () => {
  if (await saves) location.href = "index.html?play=campaign";
});
byId("import-button").addEventListener("click", () => byId("import-file").click());
byId("import-file").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    if (file.size > 8 * 1024 * 1024) throw new Error("Die Datei ist größer als 8 MB.");
    const { rooms, name, links, backup, order } = RoomFiles.decode(JSON.parse(await file.text()));
    const replaceCampaign = backup || Boolean(name);
    if (replaceCampaign && data.order.length && !confirm("Die Raumfolge der aktuellen Kampagne durch den Import ersetzen? Deine Räume bleiben erhalten.")) return;
    const imported = rooms.map(addRoom);
    active = imported[0] ?? active;
    history.replaceState(null, "", "maker.html");
    if (replaceCampaign) {
      data.order = backup ? order.map(index => imported[index].id) : imported.map(entry => entry.id);
      data.campaignName = name;
      data.links = links;
    }
    render();
    if (await persist(imported, replaceCampaign)) statusLine.textContent = backup ? "Sicherung importiert."
      : name ? `${name} importiert.` : "Raum importiert.";
  } catch (error) {
    statusLine.textContent = `Import fehlgeschlagen: ${error.message}`;
  }
});

const widthInput = byId("room-width");
const heightInput = byId("room-height");
const resizeInfo = byId("resize-info");
widthInput.max = RoomFiles.widthLimit;
heightInput.max = RoomFiles.heightLimit;

function updateRoomDimensions() {
  widthInput.value = active.room.tiles[0].length;
  heightInput.value = active.room.tiles.length;
  showResize();
}

function showResize() {
  const room = active.room;
  const [width, height] = [widthInput.valueAsNumber, heightInput.valueAsNumber];
  const oldWidth = room.tiles[0].length;
  const oldHeight = room.tiles.length;
  const valid = widthInput.validity.valid && heightInput.validity.valid && Number.isInteger(width) && Number.isInteger(height);
  [...grid.children].forEach((cell, index) => {
    cell.toggleAttribute("data-clipped", valid && (index % oldWidth >= width || Math.floor(index / oldWidth) >= height));
  });
  byId("resize-room").disabled = !valid || (width === oldWidth && height === oldHeight);
  if (!valid) {
    resizeInfo.textContent = "Wähle 5–48 Spalten und 5–36 Zeilen.";
    return;
  }
  const clipped = oldWidth * oldHeight - Math.min(width, oldWidth) * Math.min(height, oldHeight);
  const clippedObjects = [room.start, ...room.objects].filter(point => point && (point.x >= width || point.y >= height));
  resizeInfo.textContent = clipped ? `${clipped} Felder werden abgeschnitten${clippedObjects.length ? `, darunter ${clippedObjects.length} Platzierung(en)` : ""}.`
    : "";
}

widthInput.addEventListener("input", showResize);
heightInput.addEventListener("input", showResize);
byId("resize-room").addEventListener("click", () => {
  if (byId("resize-room").disabled) return;
  const room = active.room;
  const [width, height] = [widthInput.valueAsNumber, heightInput.valueAsNumber];
  if (resizeInfo.textContent && !confirm(`${resizeInfo.textContent} Raum verkleinern?`)) return;
  room.tiles = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) =>
    room.tiles[y]?.[x] ?? (x === 0 || y === 0 || x === width - 1 || y === height - 1 ? "#" : ".")).join(""));
  const fits = point => point.x < width && point.y < height;
  if (room.start && !fits(room.start)) room.start = null;
  room.objects = room.objects.filter(fits);
  const pruned = pruneLinks();
  persist([active], pruned);
  render();
});

Promise.all([RoomFiles.load(), Ruin.loadArt()]).then(([saved]) => {
  data = saved;
  active = data.rooms.find(room => room.id === (requestedRoom ?? data.activeId)) ?? data.rooms[0];
  const isNew = !active;
  if (isNew) active = addRoom(RoomFiles.blank());
  render();
  document.querySelector("main").inert = false;
  if (isNew) persist([active]);
});
