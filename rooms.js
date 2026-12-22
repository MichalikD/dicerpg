"use strict";

const RoomFiles = (() => {
  const storageKey = "dicerpg.mapmaker.v1";
  const cellKey = ({ x, y }) => `${x},${y}`;
  const lootPools = { items: "Verbrauchsitems", abilities: "W6-Fähigkeiten", mixed: "Items und Fähigkeiten" };
  const lootTypes = {
    item: { label: "Verbrauchsitems", catalog: Rules.items },
    ability: { label: "W6-Fähigkeiten", catalog: Rules.actions },
  };

  function readLootEntry(entry) {
    const { kind, id } = entry ?? {};
    if (Object.hasOwn(lootTypes, kind) && Object.hasOwn(lootTypes[kind].catalog, id)) return { kind, id };
    throw new Error("Die Beute ist unbekannt.");
  }

  function readLoot(loot) {
    if (loot?.mode === "random" && Object.hasOwn(lootPools, loot.pool)) return { mode: "random", pool: loot.pool };
    if (loot?.mode === "fixed") return { mode: "fixed", ...readLootEntry(loot) };
    throw new Error("Die Truhe enthält eine unbekannte Beute oder einen unbekannten Beutepool.");
  }

  function lootName({ kind, id, amount }) {
    return kind === "gold" ? `${amount} Gold` : lootTypes[kind].catalog[id].name;
  }

  function lootDetail({ kind, id }) {
    const entry = lootTypes[kind]?.catalog[id];
    if (!entry) return "";
    return kind === "ability" ? Rules.actionDetail(entry) : entry.summary;
  }

  function chestLabel(chest) {
    if (!chest.loot) return `${Rules.items[chest.item ?? "potion"].name} · möglicher Fähigkeitsbonus`;
    return chest.loot.mode === "fixed" ? lootName(chest.loot) : `Zufällig · ${lootPools[chest.loot.pool]}`;
  }

  const lootTiers = [
    { name: "Gewöhnlich", items: ["potion"], abilities: ["bladeStrike", "fireBurst", "raiseShield", "healing"] },
    { name: "Ungewöhnlich", items: ["salt"], abilities: ["bladeFeint", "coolingBlast", "coldCrystal"] },
    { name: "Selten", items: ["bomb"], abilities: ["ironShield", "emberLance", "lifeSpring", "allOrNothing"] },
  ];

  function lootQuality(w20) {
    return lootTiers[w20 >= 19 ? 2 : w20 >= 13 ? 1 : 0];
  }

  function chestContents(chest, random, canCollect, quality) {
    if (chest.loot?.mode === "fixed") return [chest.loot];
    if (chest.loot?.mode === "random") {
      const candidates = [];
      const tier = quality ?? lootQuality(1 + Math.floor(random() * 20));
      if (chest.loot.pool !== "abilities") {
        for (const id of tier.items) candidates.push({ kind: "item", id });
      }
      if (chest.loot.pool !== "items") {
        for (const id of tier.abilities.filter(canCollect)) candidates.push({ kind: "ability", id });
      }
      return candidates.length ? [candidates[Math.floor(random() * candidates.length)]] : [{ kind: "gold", amount: 2 }];
    }
    const loot = chest.type === "chest" ? [{ kind: "item", id: chest.item ?? "potion" }] : [];
    const bonusPool = ["bladeFeint", "healing", "raiseShield"];
    const bonus = chest.rewards ?? (random() < .35 ? [bonusPool[Math.floor(random() * bonusPool.length)]] : []);
    return [...loot, ...bonus.map(id => ({ kind: "ability", id }))];
  }

  const widthLimit = 48;
  const heightLimit = 36;
  const roomNameLimit = 60;
  let database;

  const roomNameKey = name => name.trim().normalize("NFC").toLocaleLowerCase("de");

  function uniqueRoomName(value, rooms, excludeId) {
    const name = value.trim().slice(0, roomNameLimit).trimEnd() || "Neuer Raum";
    const used = new Set(rooms.filter(entry => entry.id !== excludeId).map(entry => roomNameKey(entry.room.name)));
    let candidate = name;
    for (let number = 2; used.has(roomNameKey(candidate)); number++) {
      const suffix = ` (${number})`;
      candidate = name.slice(0, roomNameLimit - suffix.length).trimEnd() + suffix;
    }
    return candidate;
  }

  function legacyData() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      return {
        rooms: Array.isArray(data?.rooms) ? data.rooms : [],
        order: Array.isArray(data?.order) ? data.order : [],
        campaignName: typeof data?.campaignName === "string" ? data.campaignName : "",
        activeId: typeof data?.activeId === "string" ? data.activeId : null,
        links: [],
      };
    } catch {
      return { rooms: [], order: [], campaignName: "", activeId: null, links: [] };
    }
  }

  function openDatabase() {
    database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open("dicerpg-mapmaker", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("work");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return database;
  }

  async function transaction(change) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("work", "readwrite");
      const store = tx.objectStore("work");
      const read = store.get("library");
      let result;
      read.onsuccess = () => {
        const data = read.result ?? legacyData();
        result = change(data);
        store.put(data, "library");
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
    });
  }

  function repairRoomNames(data) {
    const seen = new Set();
    for (const entry of data.rooms) {
      const name = entry.room.name.trim().slice(0, roomNameLimit).trimEnd();
      const key = roomNameKey(name);
      const unique = key && !seen.has(key) ? name : uniqueRoomName(name, data.rooms, entry.id);
      if (unique !== entry.room.name) {
        entry.room.name = unique;
        entry.revision = (entry.revision ?? 0) + 1;
      }
      seen.add(roomNameKey(unique));
    }
    return data;
  }

  function load() {
    return transaction(repairRoomNames).catch(() => repairRoomNames(legacyData()));
  }

  function updateBestiary(records, id, seen, won) {
    const previous = records[id];
    const observed = { ...previous?.seen };
    for (const [move, effects] of Object.entries(seen)) {
      observed[move] = [...new Set([...(observed[move] ?? []), ...effects])];
    }
    records[id] = { wins: (previous?.wins ?? 0) + Number(won), seen: observed };
    return records[id];
  }

  function recordEncounter(id, seen, won) {
    return transaction(data => {
      data.bestiary ??= {};
      return updateBestiary(data.bestiary, id, seen, won);
    });
  }

  function save({ entries, campaign, activeId }) {
    return transaction(data => {
      const changes = [];
      const deleted = new Set(data.deletedRooms ?? []);
      for (const entry of entries) {
        const index = data.rooms.findIndex(room => room.id === entry.id);
        const existing = data.rooms[index];
        const removed = deleted.has(entry.id);
        const conflict = removed || (existing && (existing.revision ?? 0) !== (entry.revision ?? 0));
        const suffix = removed ? " (Kopie nach Löschen)" : " (Tab-Konflikt)";
        const name = conflict ? entry.room.name.slice(0, roomNameLimit - suffix.length) + suffix : entry.room.name;
        const saved = { id: conflict ? crypto.randomUUID() : entry.id, revision: conflict ? 1 : (entry.revision ?? 0) + 1,
          room: { ...entry.room, name: uniqueRoomName(name, data.rooms, conflict ? undefined : entry.id) } };
        if (conflict || !existing) data.rooms.push(saved);
        else data.rooms[index] = saved;
        changes.push({ original: entry.id, saved, conflict: Boolean(conflict), existing: conflict ? existing : null, removed });
        if (activeId === entry.id) activeId = saved.id;
      }
      const campaignConflict = campaign && ((campaign.revision ?? 0) !== (data.campaignRevision ?? 0) ||
        campaign.order.some(id => deleted.has(id)));
      if (campaign && !campaignConflict) {
        const replacements = new Map(changes.map(change => [change.original, change.saved.id]));
        data.order = campaign.order.map(id => replacements.get(id) ?? id);
        data.links = campaign.links;
        data.campaignName = campaign.name;
        data.campaignRevision = (data.campaignRevision ?? 0) + 1;
      }
      data.activeId = deleted.has(activeId) ? data.rooms[0]?.id ?? null : activeId;
      return { changes, rooms: data.rooms, deletedRooms: [...deleted], campaignConflict, campaignRevision: data.campaignRevision ?? 0 };
    });
  }

  function deleteRoom(id, revision) {
    return transaction(data => {
      const entry = data.rooms.find(room => room.id === id);
      if (data.order.includes(id)) return { status: "used", data };
      if (entry && (entry.revision ?? 0) !== (revision ?? 0)) return { status: "changed", data };
      if (entry) {
        data.rooms = data.rooms.filter(room => room.id !== id);
        data.deletedRooms = [...(data.deletedRooms ?? []), id];
      }
      if (data.activeId === id) data.activeId = data.rooms[0]?.id ?? null;
      return { status: "deleted", data };
    });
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

  function readEnemyChoice(choice) {
    const { kind, overrides } = choice ?? {};
    if (!Object.hasOwn(Rules.enemies, kind)) throw new Error("Wähle einen vorhandenen Gegnertyp.");
    if (overrides === undefined) return { kind };
    if (!overrides || typeof overrides !== "object" || Array.isArray(overrides)) {
      throw new Error("Die Gegneranpassungen sind ungültig.");
    }

    const changes = {};
    for (const [field, value] of Object.entries(overrides)) {
      if (Object.hasOwn(Rules.enemyStatLimits, field)) {
        const [min, max] = Rules.enemyStatLimits[field];
        if (!Number.isInteger(value) || value < min || value > max) throw new Error("Prüfe die Gegnerwerte.");
        changes[field] = value;
      } else if (field === "actionWeights") {
        const entries = value && typeof value === "object" && !Array.isArray(value) ? Object.entries(value) : [];
        if (entries.length < Rules.enemyActionMinimum || !entries.every(([id, weight]) =>
          Object.hasOwn(Rules.actions, id) && Number.isInteger(weight) && weight >= 1 && weight <= Rules.enemyWeightLimit)) {
          throw new Error(`Wähle mindestens ${Rules.enemyActionMinimum} Aktionen und gib ihnen Gewichte von 1 bis ${Rules.enemyWeightLimit}.`);
        }
        changes.actionWeights = Object.fromEntries(entries);
      } else if (field === "loot") {
        if (!Array.isArray(value) || value.length > 1) throw new Error("Wähle höchstens einen Eintrag als Gegner-Loot.");
        changes.loot = value.map(readLootEntry);
      } else {
        throw new Error("Name, Rang und Aussehen sind durch den Gegnertyp festgelegt.");
      }
    }
    return Object.keys(changes).length ? { kind, overrides: changes } : { kind };
  }

  function readRoom(value) {
    const grid = value?.tiles;
    if (!Array.isArray(grid) || grid.length < 5 || grid.length > heightLimit || typeof grid[0] !== "string" ||
      grid[0].length < 5 || grid[0].length > widthLimit ||
      !grid.every(row => typeof row === "string" && row.length === grid[0].length && [...row].every(tile => Object.hasOwn(Ruin.tiles, tile)))) {
      throw new Error("Ein Raum braucht ein rechteckiges Raster mit 5–48 Spalten und 5–36 Zeilen.");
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
      if (object.type === "chest") {
        if (Object.hasOwn(object, "loot")) return { ...cell, type: "chest", loot: readLoot(object.loot) };
        if (Object.hasOwn(Rules.items, object.item)) return { ...cell, type: "chest", item: object.item };
      }
      if (object.type === "enemy") {
        const placement = { ...cell, type: "enemy", required: object.required === true };
        if (Array.isArray(object.options)) {
          if (object.options.length < 2 || object.options.length > 20) throw new Error("Wähle für den Gegnerpool 2–20 Profile.");
          return { ...placement, options: object.options.map(readEnemyChoice) };
        }
        return { ...placement, ...readEnemyChoice(object) };
      }
      throw new Error("Ein Objekt oder Gegner ist unbekannt.");
    });
    const start = value.start == null ? null : position(value.start);
    const cells = [...(start ? [start] : []), ...objects].map(cellKey);
    if (new Set(cells).size !== cells.length) throw new Error("Start und Objekte dürfen sich kein Feld teilen.");
    const stage = [1, 2].includes(value.stage) ? value.stage : 0;
    const theme = Object.hasOwn(Ruin.themes, value.theme) ? value.theme : null;
    return { name: typeof value.name === "string" ? value.name.trim().slice(0, roomNameLimit).trimEnd() : "", tiles: [...grid], start, objects,
      ...(stage ? { stage } : {}), ...(theme ? { theme } : {}) };
  }

  function problems(room) {
    const issues = [];
    if (!room.name.trim()) issues.push("Gib dem Raum einen Namen.");
    if (!room.start) issues.push("Setze einen Startpunkt.");
    if (!room.objects.some(object => object.type === "exit")) issues.push("Setze mindestens einen Ausgang.");
    if (room.objects.some(object => object.type === "enemy" &&
      (object.options ?? [object]).some(choice => !Object.hasOwn(Rules.enemies, choice.kind)))) {
      issues.push("Ersetze unbekannte Gegner durch vorhandene Gegnertypen.");
    }
    if (room.start) {
      if (!Ruin.walkable(room, room.start.x, room.start.y)) {
        issues.push("Der Startpunkt braucht begehbaren Boden.");
      } else {
        const queue = [room.start];
        const landings = new Set([cellKey(room.start)]);
        const seen = new Set(landings);
        for (const { x, y } of queue) {
          for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
            const path = Ruin.movementPath(room, { x, y }, { x: x + dx, y: y + dy });
            for (const point of path) seen.add(cellKey(point));
            const landing = path.at(-1);
            if (!landing || landings.has(cellKey(landing))) continue;
            landings.add(cellKey(landing));
            queue.push(landing);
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

  function placeObjects(objects) {
    return objects.flatMap(object => {
      if (object.type !== "enemy") return [object];
      const { kind, overrides } = object.options?.[0] ?? object;
      if (!Object.hasOwn(Rules.enemies, kind)) return [];
      return [Ruin.enemy(kind, { x: object.x, y: object.y, guardian: object.required, overrides, options: object.options })];
    });
  }

  function playable(value) {
    try {
      const room = readRoom(value);
      if (problems(room).length) return null;
      return { ...room, objects: placeObjects(room.objects) };
    } catch {
      return null;
    }
  }

  function exitLinks(links, from, exit) {
    return links.filter(link => link.from === from && link.x === exit.x && link.y === exit.y);
  }

  function campaignExits(links, count, from, exit) {
    const matches = exitLinks(links, from, exit);
    const standard = from + 1 < count ? from + 1 : null;
    if (!matches.length) return [{ destination: standard, shop: true, upgrade: true, custom: false }];
    return matches.map(({ to, shop = true, upgrade = true }) => ({
      destination: to === "next" ? standard : to, shop, upgrade, custom: true,
    }));
  }

  function campaignIssues(rooms, links) {
    if (!rooms.length || rooms.some(room => !room)) return ["Jeder Kampagnenraum braucht einen spielbaren Entwurf."];
    const targets = rooms.map((room, from) => room.objects.filter(object => object.type === "exit")
      .flatMap(exit => campaignExits(links, rooms.length, from, exit).map(choice => choice.destination)));
    const reachable = new Set([0]);
    for (const from of reachable) {
      for (const to of targets[from]) if (to !== null) reachable.add(to);
    }
    const canFinish = new Set();
    while (true) {
      const size = canFinish.size;
      targets.forEach((destinations, from) => {
        if (destinations.some(to => to === null || canFinish.has(to))) canFinish.add(from);
      });
      if (canFinish.size === size) break;
    }
    return rooms.flatMap((room, i) => !reachable.has(i) ? [`${i + 1}. ${room.name} ist vom Kampagnenstart aus unerreichbar.`]
      : canFinish.has(i) ? [] : [`Von ${i + 1}. ${room.name} führt kein Weg zum Kampagnenende.`]);
  }

  function decode(value) {
    if (![1, 2, 3, 4].includes(value?.version)) throw new Error("Diese Dateiversion wird nicht unterstützt.");
    if (value.type === "room") return { rooms: [readRoom(value.room)], name: "", links: [] };
    if (value.version === 4 && value.type === "backup" && Array.isArray(value.rooms) && Array.isArray(value.order)
        && value.order.length <= 30 && value.order.every(index => Number.isInteger(index) && index >= 0 && index < value.rooms.length)) {
      const rooms = value.rooms.map(readRoom);
      const links = value.order.length
        ? decode({ ...value, type: "campaign", rooms: value.order.map(index => rooms[index]) }).links : [];
      return { rooms, order: value.order, links, name: String(value.name ?? "").trim().slice(0, 60), backup: true };
    }
    if (value.type === "campaign" && Array.isArray(value.rooms) && value.rooms.length >= 1 && value.rooms.length <= 30) {
      const rooms = value.rooms.map(readRoom);
      const links = value.version >= 2 ? value.links : [];
      if (!Array.isArray(links) || links.length > 5000) throw new Error("Die Ausgangsverbindungen sind ungültig.");
      const roomIndex = i => Number.isInteger(i) && i >= 0 && i < rooms.length;
      const targets = new Map();
      for (const link of links) {
        if (!link || !roomIndex(link.from) || (link.to !== null && link.to !== "next" && !roomIndex(link.to)) ||
          ["shop", "upgrade"].some(key => link[key] !== undefined && typeof link[key] !== "boolean") ||
          !rooms[link.from].objects.some(exit => exit.type === "exit" && exit.x === link.x && exit.y === link.y)) {
          throw new Error("Eine Verbindung verweist auf einen fehlenden Ausgang oder Raum.");
        }
        const key = `${link.from}:${cellKey(link)}`;
        if (!targets.has(key)) targets.set(key, new Set());
        const choices = targets.get(key);
        if (choices.has(link.to) || (choices.size && (link.to === "next" || choices.has("next")))) {
          throw new Error("Wähle für eine Weggabelung unterschiedliche, feste Ziele.");
        }
        choices.add(link.to);
      }
      return { rooms, name: String(value.name ?? "").trim().slice(0, 60) || "Eigene Kampagne", links };
    }
    throw new Error("Wähle eine Raum- oder Kampagnendatei mit bis zu 30 Räumen.");
  }

  return { lootPools, lootTypes, lootName, lootDetail, chestLabel, chestContents, lootQuality, widthLimit, heightLimit,
    load, save, recordEncounter, updateBestiary, deleteRoom, blank, uniqueRoomName, readEnemyChoice, readRoom, problems,
    placeObjects, playable, exitLinks, campaignExits, campaignIssues, decode };
})();
