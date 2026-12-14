"use strict";

const byId = id => document.getElementById(id);
const data = RoomFiles.load();
const statusLine = byId("maker-status");
const roomSelect = byId("room-select");
const roomName = byId("room-name");
const grid = byId("grid");

const requestedRoom = new URLSearchParams(location.search).get("room");
let active = data.rooms.find(room => room.id === (requestedRoom ?? data.activeId)) ?? data.rooms[0];
let brush = { type: "tile", value: ".", label: "Boden" };
let activeCell = 0;

function control(text, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", action);
  return button;
}

function persist() {
  try {
    data.activeId = active.id;
    RoomFiles.save(data);
    statusLine.textContent = "Auf diesem Gerät gespeichert.";
    return true;
  } catch {
    statusLine.textContent = "Der Browser konnte nicht speichern. Exportiere deine Arbeit als JSON.";
    return false;
  }
}

function addRoom(room) {
  const entry = { id: crypto.randomUUID(), room };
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
  byId("play-campaign").disabled = !data.order.length ||
    data.order.some(id => !RoomFiles.playable(data.rooms.find(entry => entry.id === id)?.room));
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
  if (brush.type === "tile") {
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
    else if (brush.type === "chest") room.objects.push({ ...point, type: "chest", item: brush.value });
    else if (brush.type === "enemy") room.objects.push({ ...point, type: "enemy", kind: brush.value });
  }
  persist();
  renderGrid();
  focusCell(index);
  validate();
}

function renderGrid() {
  const room = active.room;
  const width = room.tiles[0].length;
  grid.style.setProperty("--columns", width);
  const cells = room.tiles.flatMap((row, y) => [...row].map((tile, x) => {
    const placed = room.objects.find(object => object.x === x && object.y === y);
    const start = room.start?.x === x && room.start?.y === y;
    const mark = start ? ["●", "Start"] : placed?.type === "enemy" ? ["⚔", Ruin.enemies[placed.kind].name]
      : placed?.type === "chest" ? ["▣", `Truhe · ${RoomFiles.itemTypes[placed.item]}`]
        : placed?.type === "exit" ? ["⇥", "Ausgang"] : ["", ""];
    const index = y * width + x;
    const cell = control(mark[0], () => paint(x, y, index));
    cell.dataset.tile = tile;
    cell.tabIndex = index === activeCell ? 0 : -1;
    cell.setAttribute("aria-label", `Feld ${x + 1}, ${y + 1} · ${RoomFiles.tiles[tile]}${mark[1] ? ` · ${mark[1]}` : ""}`);
    cell.title = mark[1] || RoomFiles.tiles[tile];
    cell.addEventListener("focus", () => {
      if (grid.children[activeCell]) grid.children[activeCell].tabIndex = -1;
      activeCell = index;
      cell.tabIndex = 0;
    });
    return cell;
  }));
  grid.replaceChildren(...cells);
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
    brush = { type, value, label };
    document.querySelectorAll(".maker-tools [aria-pressed]").forEach(node => {
      node.setAttribute("aria-pressed", String(node === button));
    });
  });
  button.setAttribute("aria-pressed", String(brush.type === type && brush.value === value));
  byId(parent).append(button);
}
Object.entries(RoomFiles.tiles).forEach(([value, name]) => addBrush("tiles", "tile", value, name));
addBrush("objects", "start", "", "Startpunkt");
addBrush("objects", "exit", "", "Ausgang");
Object.entries(RoomFiles.itemTypes).forEach(([value, name]) => addBrush("objects", "chest", value, `Truhe · ${name}`));
Object.entries(Ruin.enemies).forEach(([value, enemy]) => addBrush("objects", "enemy", value, enemy.name));
addBrush("objects", "clear", "", "Platzierung löschen");

function renderRoomList() {
  roomSelect.replaceChildren(...data.rooms.map(entry => new Option(entry.room.name || "Unbenannter Raum", entry.id)));
  roomSelect.value = active.id;
}

function renderOrder() {
  const field = byId("campaign-order");
  field.replaceChildren(...data.order.map((id, index) => {
    const item = document.createElement("li");
    item.textContent = data.rooms.find(entry => entry.id === id)?.room.name || "Unbenannter Raum";
    const change = (newIndex, remove = false) => {
      const [moved] = data.order.splice(index, 1);
      if (!remove) data.order.splice(newIndex, 0, moved);
      persist();
      renderOrder();
      field.children[Math.min(newIndex, field.children.length - 1)]?.querySelector("button:not(:disabled)")?.focus();
    };
    const up = control("↑", () => change(index - 1));
    up.setAttribute("aria-label", `Raum ${index + 1} nach oben`);
    up.disabled = index === 0;
    const down = control("↓", () => change(index + 1));
    down.setAttribute("aria-label", `Raum ${index + 1} nach unten`);
    down.disabled = index === data.order.length - 1;
    const remove = control("Entfernen", () => change(index, true));
    remove.setAttribute("aria-label", `Raum ${index + 1} aus Kampagne entfernen`);
    item.append(up, down, remove);
    return item;
  }));
  validate();
}

function render() {
  activeCell = 0;
  renderRoomList();
  roomName.value = active.room.name;
  byId("campaign-name").value = data.campaignName;
  renderGrid();
  renderOrder();
}

function exportFile(value, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, ...value }, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  statusLine.textContent = "JSON exportiert.";
}

roomSelect.addEventListener("change", () => {
  active = data.rooms.find(entry => entry.id === roomSelect.value);
  history.replaceState(null, "", "maker.html");
  persist();
  render();
});
roomName.addEventListener("input", () => {
  active.room.name = roomName.value;
  persist();
  renderRoomList();
  renderOrder();
});
byId("new-room").addEventListener("click", () => {
  active = addRoom(RoomFiles.blank());
  history.replaceState(null, "", "maker.html");
  persist();
  render();
  roomName.select();
});
byId("export-room").addEventListener("click", () => exportFile({ type: "room", room: active.room }, "dice-rpg-raum.json"));
byId("test-room").addEventListener("click", () => {
  if (persist()) location.href = `index.html?test=${encodeURIComponent(active.id)}`;
});
byId("campaign-name").addEventListener("input", event => {
  data.campaignName = event.target.value;
  persist();
});
byId("add-room").addEventListener("click", () => {
  if (data.order.length >= 30) return;
  data.order.push(active.id);
  persist();
  renderOrder();
});
byId("export-campaign").addEventListener("click", () => exportFile({
  type: "campaign",
  name: data.campaignName.trim() || "Eigene Kampagne",
  rooms: data.order.map(id => data.rooms.find(entry => entry.id === id).room),
}, "dice-rpg-kampagne.json"));
byId("play-campaign").addEventListener("click", () => {
  if (persist()) location.href = "index.html?play=campaign";
});
byId("import-button").addEventListener("click", () => byId("import-file").click());
byId("import-file").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    if (file.size > 1024 * 1024) throw new Error("Die Datei ist größer als 1 MB.");
    const { rooms, name } = RoomFiles.decode(JSON.parse(await file.text()));
    if (name && data.order.length && !confirm("Die Raumfolge der aktuellen Kampagne durch den Import ersetzen? Deine Räume bleiben erhalten.")) return;
    const imported = rooms.map(addRoom);
    active = imported[0];
    history.replaceState(null, "", "maker.html");
    if (name) {
      data.order = imported.map(entry => entry.id);
      data.campaignName = name;
    }
    if (persist()) statusLine.textContent = name ? `${name} importiert.` : "Raum importiert.";
    render();
  } catch (error) {
    statusLine.textContent = `Import fehlgeschlagen: ${error.message}`;
  }
});

if (!active) active = addRoom(RoomFiles.blank());
persist();
render();
