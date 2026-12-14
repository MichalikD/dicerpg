"use strict";

const RoomFiles = (() => {
  const storageKey = "dicerpg.mapmaker.v1";
  const tiles = { "#": "Wand", ".": "Boden", "~": "Wasser", m: "Mooswand", o: "Säule" };
  const cellKey = ({ x, y }) => `${x},${y}`;
  const itemTypes = { potion: "Heiltrank", bomb: "Glutbombe" };

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      return {
        rooms: Array.isArray(data?.rooms) ? data.rooms : [],
        order: Array.isArray(data?.order) ? data.order : [],
        campaignName: typeof data?.campaignName === "string" ? data.campaignName : "",
        activeId: typeof data?.activeId === "string" ? data.activeId : null,
      };
    } catch {
      return { rooms: [], order: [], campaignName: "", activeId: null };
    }
  }

  function save(data) {
    localStorage.setItem(storageKey, JSON.stringify(data));
  }

  function blank() {
    return {
      name: "Neuer Raum",
      tiles: Array.from({ length: 11 }, (_, i) =>
        i === 0 || i === 10 ? "#".repeat(18) : "#" + ".".repeat(16) + "#"),
      start: null,
      objects: [],
    };
  }

  function readRoom(value) {
    const grid = value?.tiles;
    if (!Array.isArray(grid) || grid.length < 5 || grid.length > 20 || typeof grid[0] !== "string" ||
      grid[0].length < 5 || grid[0].length > 24 ||
      !grid.every(row => typeof row === "string" && row.length === grid[0].length && [...row].every(tile => Object.hasOwn(tiles, tile)))) {
      throw new Error("Ein Raum braucht ein rechteckiges Raster mit 5–24 Spalten und 5–20 Zeilen.");
    }
    const position = point => {
      if (!Number.isInteger(point?.x) || !Number.isInteger(point?.y) ||
        point.x < 0 || point.x >= grid[0].length || point.y < 0 || point.y >= grid.length) {
        throw new Error("Eine Platzierung liegt außerhalb des Raums.");
      }
      return { x: point.x, y: point.y };
    };
    if (!Array.isArray(value.objects) || value.objects.length > grid.length * grid[0].length) {
      throw new Error("Die Raumdatei enthält keine gültige Objektliste.");
    }
    const objects = value.objects.map(object => {
      const cell = position(object);
      if (object.type === "exit") return { ...cell, type: "exit" };
      if (object.type === "chest" && Object.hasOwn(itemTypes, object.item)) return { ...cell, type: "chest", item: object.item };
      if (object.type === "enemy" && Object.hasOwn(Ruin.enemies, object.kind)) return { ...cell, type: "enemy", kind: object.kind };
      throw new Error("Ein Objekt oder Gegner ist unbekannt.");
    });
    const start = value.start == null ? null : position(value.start);
    const cells = [...(start ? [start] : []), ...objects].map(cellKey);
    if (new Set(cells).size !== cells.length) throw new Error("Start und Objekte dürfen sich kein Feld teilen.");
    return { name: typeof value.name === "string" ? value.name.trim().slice(0, 60) : "", tiles: [...grid], start, objects };
  }

  function problems(room) {
    const issues = [];
    if (!room.name.trim()) issues.push("Gib dem Raum einen Namen.");
    if (!room.start) issues.push("Setze einen Startpunkt.");
    if (!room.objects.some(object => object.type === "exit")) issues.push("Setze mindestens einen Ausgang.");
    if (room.start) {
      if (!Ruin.walkable(room, room.start.x, room.start.y)) {
        issues.push("Der Startpunkt braucht begehbaren Boden.");
      } else {
        const queue = [room.start];
        const seen = new Set([cellKey(room.start)]);
        for (const { x, y } of queue) {
          for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
            const next = { x: x + dx, y: y + dy };
            const key = cellKey(next);
            if (!seen.has(key) && Ruin.walkable(room, next.x, next.y)) {
              seen.add(key);
              queue.push(next);
            }
          }
        }
        const label = { exit: "Ausgang", chest: "Truhe", enemy: "Gegner" };
        for (const object of room.objects) {
          if (!seen.has(cellKey(object))) issues.push(`${label[object.type]} bei ${object.x + 1}, ${object.y + 1} ist vom Start aus unerreichbar.`);
        }
      }
    }
    return issues;
  }

  function playable(value) {
    try {
      const room = readRoom(value);
      if (problems(room).length) return null;
      return {
        ...room,
        objects: room.objects.map(object => object.type === "enemy"
          ? Ruin.enemy(object.kind, { x: object.x, y: object.y })
          : object),
      };
    } catch {
      return null;
    }
  }

  function decode(value) {
    if (value?.version !== 1) throw new Error("Diese Dateiversion wird nicht unterstützt.");
    if (value.type === "room") return { rooms: [readRoom(value.room)], name: "" };
    if (value.type === "campaign" && Array.isArray(value.rooms) && value.rooms.length >= 1 && value.rooms.length <= 30) {
      return { rooms: value.rooms.map(readRoom), name: String(value.name ?? "").trim().slice(0, 60) || "Eigene Kampagne" };
    }
    throw new Error("Wähle eine Raum- oder Kampagnendatei mit bis zu 30 Räumen.");
  }

  return { tiles, itemTypes, load, save, blank, readRoom, problems, playable, decode };
})();
