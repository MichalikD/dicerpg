"use strict";

const RoomFiles = (() => {
  const storageKey = "dicerpg.mapmaker.v1";
  const tiles = { "#": "Wand", ".": "Boden", "~": "Wasser", "^": "Glut", m: "Mooswand", o: "Säule" };
  const cellKey = ({ x, y }) => `${x},${y}`;
  const lootPools = { items: "Verbrauchsitems", abilities: "W6-Fähigkeiten", mixed: "Items und Fähigkeiten" };

  function readLoot(loot) {
    if (loot?.mode === "random" && Object.hasOwn(lootPools, loot.pool)) return { mode: "random", pool: loot.pool };
    if (loot?.mode === "fixed") {
      const catalog = loot.kind === "item" ? Rules.items : loot.kind === "ability" ? Rules.actions : {};
      const id = loot.kind === "ability" ? Rules.playerActionId(loot.id) : loot.id;
      if (Object.hasOwn(catalog, id)) return { mode: "fixed", kind: loot.kind, id };
    }
    throw new Error("Die Truhe enthält eine unbekannte Beute oder einen unbekannten Beutepool.");
  }

  function lootName({ kind, id }) {
    return (kind === "item" ? Rules.items : Rules.actions)[id].name;
  }

  function chestLabel(chest) {
    if (!chest.loot) return `${Rules.items[chest.item ?? "potion"].name} · möglicher Fähigkeitsbonus`;
    return chest.loot.mode === "fixed" ? lootName(chest.loot) : `Zufällig · ${lootPools[chest.loot.pool]}`;
  }

  const lootTiers = [
    { name: "Gewöhnlich", items: ["potion"], abilities: ["blade", "fire", "shield", "heal"] },
    { name: "Ungewöhnlich", items: ["salt"], abilities: ["feint", "cool", "frost"] },
    { name: "Selten", items: ["bomb"], abilities: ["iron", "emberLance", "renew"] },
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
    const bonusPool = ["feint", "heal", "shield"];
    const bonus = chest.rewards ?? (random() < .35 ? [bonusPool[Math.floor(random() * bonusPool.length)]] : []);
    return [...loot, ...bonus.map(id => ({ kind: "ability", id }))];
  }

  const widthLimit = 48;
  const heightLimit = 36;
  const renamedEnemies = {
    sentinel: "stoneSentinel",
    cinder: "cinderWalker",
    breaker: "basaltBreaker",
    shell: "slateCreeper",
    flamesentinel: "flameSentinel",
    depths: "depthSentinel",
    roots: "rootColossus",
  };
  let database;

  function currentEnemyKind(kind) {
    return Object.hasOwn(renamedEnemies, kind) ? renamedEnemies[kind] : kind;
  }

  function migrateIds(data) {
    for (const { room } of data.rooms) {
      for (const object of room.objects) {
        if (object.type === "chest" && object.loot?.kind === "ability") object.loot.id = Rules.playerActionId(object.loot.id);
        if (object.type !== "enemy") continue;
        for (const choice of object.options ?? [object]) {
          if (choice.profile) {
            choice.profile.attacks = choice.profile.attacks.map(Rules.enemyActionId);
            if (choice.profile.rewards) choice.profile.rewards = choice.profile.rewards.map(Rules.playerActionId);
          } else {
            choice.kind = currentEnemyKind(choice.kind);
          }
        }
      }
    }

    const records = data.bestiary;
    for (const [oldId, id] of Object.entries(renamedEnemies)) {
      const old = records?.[oldId];
      if (!old) continue;
      const current = records[id];
      if (!current) {
        records[id] = old;
      } else {
        current.wins += old.wins;
        for (const [move, effects] of Object.entries(old.seen)) {
          current.seen[move] = [...new Set([...(current.seen[move] ?? []), ...effects])];
        }
      }
      delete records[oldId];
    }
    for (const { profile, seen } of Object.values(records ?? {})) {
      if (profile.attacks) profile.attacks = profile.attacks.map(Rules.enemyActionId);
      if (Object.hasOwn(seen, "ember")) {
        seen.emberStrike = [...new Set([...(seen.emberStrike ?? []), ...seen.ember])];
        delete seen.ember;
      }
    }
    return data;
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
        const data = migrateIds(read.result ?? legacyData());
        result = change(data);
        store.put(data, "library");
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
    });
  }

  function load() {
    return transaction(data => data).catch(() => migrateIds(legacyData()));
  }

  function updateBestiary(records, opponent, seen, won) {
    const id = opponent.profileId;
    const previous = records[id];
    const observed = { ...previous?.seen };
    for (const [move, effects] of Object.entries(seen)) {
      observed[move] = [...new Set([...(observed[move] ?? []), ...effects])];
    }
    const { name, rank, milestones, attacks, health, initiative, gold, power } = opponent;
    records[id] = { wins: (previous?.wins ?? 0) + Number(won), seen: observed,
      profile: { name, rank, milestones, attacks, health, initiative, gold, power } };
    return records[id];
  }

  function recordEncounter(opponent, seen, won) {
    return transaction(data => {
      data.bestiary ??= {};
      return updateBestiary(data.bestiary, opponent, seen, won);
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
        const saved = { id: conflict ? crypto.randomUUID() : entry.id, revision: conflict ? 1 : (entry.revision ?? 0) + 1,
          room: conflict ? { ...entry.room, name: entry.room.name.slice(0, 60 - suffix.length) + suffix } : entry.room };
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

  function readEnemyProfile(value) {
    const name = typeof value?.name === "string" ? value.name.trim() : "";
    const { id, rank, hue, health, initiative, power, gold, milestones } = value ?? {};
    const attacks = Array.isArray(value?.attacks) ? value.attacks.map(Rules.enemyActionId) : null;
    const rewards = Array.isArray(value?.rewards) ? value.rewards.map(Rules.playerActionId) : value?.rewards;
    const within = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
    if (!name || name.length > 60 || typeof id !== "string" ||
      !/^custom-[a-f0-9-]{36}$/.test(id) || !Object.hasOwn(Ruin.ranks, rank) || !Object.hasOwn(Ruin.hues, hue) ||
      !within(health, 1, 200) || !within(initiative, 0, 20) || !within(power, -3, 10) || !within(gold, 0, 50) ||
      !Array.isArray(attacks) || attacks.length > 40 || new Set(attacks).size < 3 ||
      !attacks.every(move => Object.hasOwn(Rules.actions, move)) ||
      !Array.isArray(milestones) || milestones.length !== 3 ||
      !milestones.every((count, i) => within(count, i ? milestones[i - 1] + 1 : 1, 200)) ||
      (rewards !== undefined && (!Array.isArray(rewards) || rewards.length > 3 ||
        !rewards.every(ability => Object.hasOwn(Rules.actions, ability))))) {
      throw new Error("Gib dem Profil einen Namen, mindestens drei Aktionen und drei ansteigende Kompendiumsschwellen.");
    }
    return { id, name, rank, hue, health, initiative, power, gold, attacks: [...attacks],
      milestones: [...milestones], ...(rewards?.length ? { rewards: [...rewards] } : {}) };
  }

  function readEnemyChoice(choice) {
    if (choice?.profile) return { profile: readEnemyProfile(choice.profile) };
    const kind = currentEnemyKind(choice?.kind);
    if (Object.hasOwn(Ruin.enemies, kind)) return { kind };
    throw new Error("Ein Gegnerprofil ist unbekannt.");
  }

  function readRoom(value) {
    const grid = value?.tiles;
    if (!Array.isArray(grid) || grid.length < 5 || grid.length > heightLimit || typeof grid[0] !== "string" ||
      grid[0].length < 5 || grid[0].length > widthLimit ||
      !grid.every(row => typeof row === "string" && row.length === grid[0].length && [...row].every(tile => Object.hasOwn(tiles, tile)))) {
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
    const theme = ["moss", "deep", "ember"].includes(value.theme) ? value.theme : null;
    return { name: typeof value.name === "string" ? value.name.trim().slice(0, 60) : "", tiles: [...grid], start, objects,
      ...(stage ? { stage } : {}), ...(theme ? { theme } : {}) };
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
        objects: room.objects.map(object => {
          if (object.type !== "enemy") return object;
          const { kind, profile } = object.options?.[0] ?? object;
          return Ruin.enemy(kind, { x: object.x, y: object.y, guardian: object.required,
            ...(profile ? { profile } : {}), ...(object.options ? { options: object.options } : {}) });
        }),
      };
    } catch {
      return null;
    }
  }

  function campaignExit(links, count, from, exit) {
    const link = links.find(link => link.from === from && link.x === exit.x && link.y === exit.y);
    const standard = from + 1 < count ? from + 1 : null;
    const destination = link && link.to !== "next" ? link.to : standard;
    return { destination, shop: link?.shop ?? true, upgrade: link?.upgrade ?? true, custom: Boolean(link) };
  }

  function campaignIssues(rooms, links) {
    if (!rooms.length || rooms.some(room => !room)) return ["Jeder Kampagnenraum braucht einen spielbaren Entwurf."];
    const targets = rooms.map((room, from) => room.objects.filter(object => object.type === "exit")
      .map(exit => campaignExit(links, rooms.length, from, exit).destination));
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
      const seen = new Set();
      for (const link of links) {
        if (!link || !roomIndex(link.from) || (link.to !== null && link.to !== "next" && !roomIndex(link.to)) ||
          ["shop", "upgrade"].some(key => link[key] !== undefined && typeof link[key] !== "boolean") ||
          !rooms[link.from].objects.some(exit => exit.type === "exit" && exit.x === link.x && exit.y === link.y)) {
          throw new Error("Eine Verbindung verweist auf einen fehlenden Ausgang oder Raum.");
        }
        const key = `${link.from}:${link.x},${link.y}`;
        if (seen.has(key)) throw new Error("Ein Ausgang hat mehrere Ziele.");
        seen.add(key);
      }
      return { rooms, name: String(value.name ?? "").trim().slice(0, 60) || "Eigene Kampagne", links };
    }
    throw new Error("Wähle eine Raum- oder Kampagnendatei mit bis zu 30 Räumen.");
  }

  return { tiles, lootPools, lootName, chestLabel, chestContents, lootQuality, widthLimit, heightLimit, load, save, recordEncounter, updateBestiary, deleteRoom, blank, readEnemyProfile, readRoom, problems, playable, campaignExit, campaignIssues, decode };
})();
