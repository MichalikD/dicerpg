"use strict";

const Rules = (() => {
  const baseStats = { life: 22, damage: 0, initiative: 1 };
  const initialFaces = ["bladeStrike", "fireBurst", "raiseShield", "healing", "bladeStrike", "fireBurst"];
  const dice = { w6: 6, w20: 20 };
  const rollStarts = [1, 7, 16];
  const rollBands = rollStarts.map((start, i) => [start, (rollStarts[i + 1] ?? dice.w20 + 1) - 1]);
  const effects = { armorTurns: 2, maxArmor: 6, burnDamage: 2, stagger: 3, extinguishAt: 11 };
  const guard = { cost: 2, block: 2 };
  const actions = {
    bladeStrike: { name: "Klingenhieb", symbol: "⚔", impact: [4, 6, 8], effect: "Schaden",
      status: "break", threshold: 16 },
    fireBurst: { name: "Feuerstoß", symbol: "🔥", impact: [1, 3, 5], effect: "Schaden",
      projectile: "fire", status: "burn", threshold: 7 },
    coldCrystal: { name: "Kältekristall", symbol: "❄", impact: [1, 3, 5], effect: "Schaden",
      projectile: "ice", status: "freeze", threshold: 16 },
    coolingBlast: { name: "Kühlstoß", symbol: "❄", impact: [1, 3, 5], effect: "Schaden",
      projectile: "ice", status: "extinguish", threshold: 7 },
    bladeFeint: { name: "Klingenfinte", symbol: "↗", impact: [1, 3, 5], effect: "Schaden",
      status: "strip", threshold: 7 },
    raiseShield: { name: "Schild", symbol: "🛡", impact: [2, 4, 6], effect: "Rüstung" },
    ironShield: { name: "Eisenschild", symbol: "🛡", impact: [2, 4, 6], effect: "Rüstung", armorTurns: 3 },
    healing: { name: "Heilung", symbol: "✚", impact: [2, 4, 6], effect: "Heilung" },
    emberLance: { name: "Glutlanze", symbol: "✹", impact: [2, 6, 11], effect: "Schaden", projectile: "fire",
      detail: "Verursacht sofort Schaden. Ein hoher W20-Wurf entfaltet die volle Wirkung." },
    lifeSpring: { name: "Lebensquell", symbol: "✚", impact: [3, 5, 8], effect: "Heilung" },
    strike: { name: "Hieb", symbol: "⚔", impact: [3, 4, 5], effect: "Schaden" },
    powerStrike: { name: "Wuchthieb", symbol: "⚔", impact: [5, 6, 7], effect: "Schaden" },
    windUp: { name: "Ausholen", symbol: "↗", effect: "Vorbereitung", prepares: "heavyBlow" },
    prepareBreakingStrike: { name: "Brechhieb vorbereiten", symbol: "↗", effect: "Vorbereitung", prepares: "breakingStrike" },
    breakingStrike: { name: "Brechhieb", symbol: "⚔", impact: [5, 6, 7], effect: "Schaden",
      status: "break", needsHit: true },
    armoredStance: { name: "Panzerhaltung", symbol: "🛡", impact: [3, 3, 3], effect: "Rüstung",
      armorTurns: 0 },
    heavyBlow: { name: "Schwerer Schlag", symbol: "⚔", impact: [8, 9, 10], effect: "Schaden" },
    emberStrike: { name: "Gluthieb", symbol: "🔥", impact: [3, 4, 5], effect: "Schaden",
      status: "burn", threshold: 7, needsHit: true },
    allOrNothing: { name: "Alles oder nichts", symbol: "⚖", effect: "LP-Verlust", lifeLoss: [
      { from: 1, self: 90, target: 0 },
      { from: 6, self: 50, target: 50 },
      { from: 16, self: 0, target: 100 },
    ] },
  };
  const defaultActionWeights = { strike: 1, powerStrike: 1, windUp: 1 };
  const enemyActionMinimum = 3;
  const enemyWeightLimit = 40;
  const enemyStatLimits = { health: [1, 200], initiative: [0, 20], power: [-3, 10], gold: [0, 50] };
  const ranks = {
    standard: { name: "Standard", milestones: [5, 10, 20] },
    elite: { name: "Elite", milestones: [2, 4, 8] },
    boss: { name: "Boss", milestones: [1, 2, 3] },
  };
  const hues = { moss: "Moos", stone: "Stein", basalt: "Basalt", ember: "Glut", deep: "Schiefer", frost: "Frost", mob: "Neutral" };
  const mossling = { family: "moss", name: "Moosling", health: 13, initiative: 0, power: -1,
    hue: "moss", gold: 3, actionWeights: { strike: 2, powerStrike: 1, windUp: 1 } };
  const stoneCrawler = { family: "stone", name: "Steinkriecher", health: 18, initiative: 0, power: 0,
    hue: "stone", gold: 4, actionWeights: { strike: 2, powerStrike: 1, windUp: 1 } };
  const basaltCrawler = { family: "basalt", name: "Basaltkriecher", health: 15, initiative: 0, power: -1,
    hue: "basalt", gold: 3, actionWeights: { prepareBreakingStrike: 1, strike: 3, powerStrike: 1 } };
  const cinderWalker = { family: "ember", name: "Glutläufer", health: 14, initiative: 1, power: -1,
    hue: "ember", gold: 4, actionWeights: { emberStrike: 2, strike: 1, windUp: 1 } };
  const slateCreeper = { family: "deep", name: "Schieferkriecher", health: 17, initiative: 0, power: -1,
    hue: "deep", gold: 4, actionWeights: { strike: 2, powerStrike: 1, armoredStance: 1 } };
  const frostGhost = { family: "frost", name: "Frostgeist", health: 12, initiative: 1, power: -1,
    hue: "frost", gold: 4, actionWeights: { coldCrystal: 1, strike: 2, windUp: 1 } };
  const mobScout = { family: "mob", name: "Mob-Späher", health: 9, initiative: 0, power: -1,
    hue: "mob", gold: 2, actionWeights: { strike: 4, powerStrike: 1, windUp: 1 } };
  const enemies = {
    mossling,
    mossSentinel: { ...mossling, rank: "elite", name: "Mooswächter", health: 20, power: 0, gold: 6,
      actionWeights: { ...mossling.actionWeights, windUp: 2 } },
    rootColossus: { ...mossling, rank: "boss", name: "Wurzelkoloss", health: 30, initiative: 2, power: 1, gold: 10,
      actionWeights: { strike: 1, emberStrike: 1, powerStrike: 1, windUp: 1 } },
    stoneCrawler,
    stoneSentinel: { ...stoneCrawler, rank: "elite", name: "Steinwächter", health: 21, initiative: 2, gold: 6,
      actionWeights: { strike: 1, powerStrike: 1, windUp: 2 } },
    stoneColossus: { ...stoneCrawler, rank: "boss", name: "Steinkoloss", health: 36, power: 2, gold: 12,
      actionWeights: { ...stoneCrawler.actionWeights, windUp: 3 }, loot: [{ kind: "ability", id: "ironShield" }] },
    basaltCrawler,
    basaltBreaker: { ...basaltCrawler, rank: "elite", name: "Basaltbrecher", health: 19, initiative: 1, power: 0, gold: 5,
      actionWeights: { ...basaltCrawler.actionWeights, strike: 2 } },
    basaltColossus: { ...basaltCrawler, rank: "boss", name: "Basaltkoloss", health: 32, power: 1, gold: 11,
      actionWeights: { ...basaltCrawler.actionWeights, prepareBreakingStrike: 3 }, loot: [{ kind: "ability", id: "breakingStrike" }] },
    cinderWalker,
    flameSentinel: { ...cinderWalker, rank: "elite", name: "Glutwächter", health: 20, initiative: 2, power: 0, gold: 6,
      actionWeights: { emberStrike: 2, windUp: 1, strike: 1 }, loot: [{ kind: "ability", id: "coolingBlast" }] },
    emberColossus: { ...cinderWalker, rank: "boss", name: "Glutkoloss", health: 27, initiative: 3, power: 1, gold: 11,
      actionWeights: { ...cinderWalker.actionWeights, emberStrike: 4 }, loot: [{ kind: "ability", id: "emberLance" }] },
    slateCreeper,
    depthSentinel: { ...slateCreeper, rank: "elite", name: "Tiefenwächter", health: 26, initiative: 2, power: 1, gold: 7,
      actionWeights: { armoredStance: 1, powerStrike: 1, strike: 1 }, loot: [{ kind: "ability", id: "lifeSpring" }] },
    depthColossus: { ...slateCreeper, rank: "boss", name: "Tiefenkoloss", health: 36, initiative: 2, power: 1, gold: 12,
      actionWeights: { ...slateCreeper.actionWeights, armoredStance: 3 }, loot: [{ kind: "ability", id: "armoredStance" }] },
    frostGhost,
    frostWarden: { ...frostGhost, rank: "elite", name: "Frostwächter", health: 19, initiative: 2, power: 0, gold: 6,
      actionWeights: { ...frostGhost.actionWeights, coldCrystal: 2 }, loot: [{ kind: "ability", id: "coolingBlast" }] },
    frostLord: { ...frostGhost, rank: "boss", name: "Frostfürst", health: 29, initiative: 2, power: 1, gold: 11,
      actionWeights: { ...frostGhost.actionWeights, coldCrystal: 3 }, loot: [{ kind: "ability", id: "coldCrystal" }] },
    mobScout,
    mobVeteran: { ...mobScout, rank: "elite", name: "Mob-Veteran", health: 15, initiative: 1, power: 0, gold: 5 },
    mob: { ...mobScout, rank: "boss", name: "Mob", health: 20, initiative: 2, power: 1, gold: 10 },
  };

  function enemyProfile({ kind, overrides }) {
    if (!Object.hasOwn(enemies, kind)) return null;
    const definition = enemies[kind];
    const rank = definition.rank ?? "standard";
    return { ...definition, ...overrides, id: kind, rank, milestones: ranks[rank].milestones };
  }

  const statuses = {
    extinguish: { label: "Eigener Brand erlischt", description: "Löscht den eigenen Brand" },
    burn: { label: "Brand", description: "Setzt das Ziel in Brand",
      detail: `Nach dem eigenen Zug wird auf Löschen gewürfelt. Ab W20 ${effects.extinguishAt} erlischt der Brand, sonst kostet er ${effects.burnDamage} LP.` },
    break: { label: "Brechen", description: "Bricht das Ziel",
      detail: `Der nächste Schadensangriff des Ziels ist um bis zu ${effects.stagger} schwächer.` },
    freeze: { label: "Einfrieren", description: "Friert das Ziel für seine nächste Aktion ein",
      detail: "Ein bestehender Brand kann weiterwirken." },
    strip: { label: "Entfernt Panzer", description: "Entfernt die gegnerische Rüstung vor dem Treffer" },
  };
  const combatFields = {
    hero: { armor: "armor", armorTurns: "armorTurns", burning: "heroBurning", broken: "heroBroken", frozen: "heroFrozen", charged: "heroCharged" },
    enemy: { armor: "enemyArmor", armorTurns: "enemyArmorTurns", burning: "enemyBurning", broken: "enemyBroken", frozen: "enemyFrozen", charged: "charged" },
  };
  const items = {
    potion: { name: "Heiltrank", heal: 8, price: 4, get summary() { return `+${this.heal} LP`; } },
    bomb: { name: "Glutbombe", damage: 4, price: 3, projectile: "bomb", get summary() { return `${this.damage} Schaden und Brand`; } },
    salt: { name: "Löschsalz", price: 3, summary: "Löscht deinen Brand sofort" },
  };

  function canUseItem(id, health, maxHealth, inCombat, burning = false) {
    return id === "potion" ? health < maxHealth : inCombat && (id === "bomb" || (id === "salt" && burning));
  }

  function potionRecovery(health, maxHealth) {
    return Math.min(maxHealth - health, items.potion.heal);
  }

  function preparationText(action) {
    return `${actions[action.prepares].name} vorbereitet`;
  }

  function actionDetail(action) {
    if (action.detail) return action.detail;
    if (action.lifeLoss) {
      return "Die Abzüge werden aus den aktuellen LP berechnet und abgerundet. LP-Verlust umgeht Rüstung. Bei gleichzeitigem K. o. endet der Run.";
    }
    if (action.prepares) return `Bereitet ${actions[action.prepares].name} für die nächste Aktion vor.`;
    if (action.effect === "Heilung") return "Stellt sofort LP bis zum Maximum wieder her.";
    if (action.effect === "Rüstung") {
      const turns = armorDuration(action);
      return turns ? `Rüstung fängt Schaden ab und hält ${turns} gegnerische Aktionen, einschließlich der laufenden. Ein neuer Schild verwendet den höheren Rüstungswert und startet die Dauer neu.`
        : `Setzt die Rüstung auf ${action.impact[0]}. Sie hält bis zum Verbrauch.`;
    }
    if (action.status) return [`${describeStatus(action)}.`, statuses[action.status].detail].filter(Boolean).join(" ");
    return "Verursacht sofort Schaden.";
  }

  function armorDuration(action) {
    return action.armorTurns ?? effects.armorTurns;
  }

  function actionTrait(action) {
    if (action.effect === "Rüstung") {
      const turns = armorDuration(action);
      return turns ? `Hält ${turns} gegnerische Aktionen` : "Hält bis zum Verbrauch";
    }
    return action.status ? describeStatus(action, true, statuses[action.status].label) : "";
  }

  function canGuard(action) {
    return !action.lifeLoss;
  }

  function lossText(self, target, unit) {
    if (self && self === target) return `Beide −${self} ${unit}`;
    return [self ? `Selbst −${self} ${unit}` : "", target ? `Ziel −${target} ${unit}` : ""]
      .filter(Boolean).join(" · ") || "Kein LP-Verlust";
  }

  function actionBands(action, stats) {
    if (action.lifeLoss) return action.lifeLoss.map(({ from, self, target }, i) => ({
      range: [from, (action.lifeLoss[i + 1]?.from ?? dice.w20 + 1) - 1],
      text: lossText(self, target, "%"),
    }));
    return impact(action, stats).map((amount, i) => ({ range: rollBands[i], text: `${amount} ${action.effect}` }));
  }

  function describeStatus(action, withThreshold = true, text = statuses[action.status].description) {
    return text + (action.needsHit ? " bei LP-Verlust" : "") +
      (withThreshold && action.threshold ? ` ab W20 ${action.threshold}` : "");
  }

  function chooseIntent(opponent, random, previous) {
    const moves = Object.entries(opponent.actionWeights ?? defaultActionWeights);
    const nonArmorMoves = actions[previous]?.effect === "Rüstung" ? moves.filter(([id]) => actions[id].effect !== "Rüstung") : moves;
    const choices = nonArmorMoves.length ? nonArmorMoves : moves;
    const total = choices.reduce((sum, [, weight]) => sum + weight, 0);
    let ticket = Math.floor(random() * total);
    for (const [id, weight] of choices) {
      if (ticket < weight) return id;
      ticket -= weight;
    }
  }

  function enemyImpact(action, opponent) {
    return impact(action, { damage: opponent.power }).map(amount => action.effect === "Schaden" ? Math.max(1, amount) : amount);
  }

  function enemyActions(opponent, { damage = true, observations = {}, observedOnly = false } = {}) {
    const choices = [...new Set([...Object.keys(opponent.actionWeights ?? defaultActionWeights), ...Object.keys(observations)])];
    return choices.flatMap(id => {
      const observed = observations[id];
      if (observedOnly && !observed) return [];
      const action = actions[id];
      if (!action) return [];
      const move = action.prepares ? actions[action.prepares] : action;
      const parts = [];
      if (action.prepares) parts.push(`Kündigt ${move.name} für den nächsten Zug an.`);
      if (move.lifeLoss) {
        parts.push(damage ? actionBands(move).map(({ range, text }) => `W20 ${range.join("–")}: ${text}`).join(" · ")
          : "Kann dem Anwender oder seinem Ziel einen Teil der aktuellen LP abziehen.");
      } else if (damage) {
        const [low, , high] = enemyImpact(move, opponent);
        const range = low === high ? low : `${low}–${high}`;
        if (move.effect === "Schaden") parts.push(`${range} Schaden vor Rüstung.`);
        if (move.effect === "Heilung") parts.push(`Heilt bis zu ${range} LP.`);
        if (move.effect === "Rüstung") parts.push(`Baut ${range} Rüstung auf.`);
      } else {
        if (move.effect === "Heilung") parts.push("Heilt sich.");
        if (move.effect === "Rüstung") parts.push("Baut Rüstung auf.");
      }
      if (move.status && (!observedOnly || observed.includes(move.status))) parts.push(`${describeStatus(move, damage)}.`);
      return [{ name: action.name, detail: parts.join(" ") }];
    });
  }

  function impact(ability, stats) {
    const bonus = ability.effect === "Schaden" ? stats.damage : 0;
    return ability.impact?.map(amount => amount + bonus) ?? [];
  }

  function beginFight({ faces, hero, stats, opponent }, random = Math.random) {
    return {
      faces,
      hero,
      stats,
      opponent,
      enemy: opponent.health,
      turn: 1,
      phase: "ability",
      roll: null,
      veto: 1,
      charged: null,
      heroCharged: null,
      enemyArmor: 0,
      enemyArmorTurns: 0,
      armor: 0,
      armorTurns: 0,
      enemyBurning: false,
      heroBurning: false,
      heroBroken: false,
      enemyBroken: false,
      heroFrozen: false,
      enemyFrozen: false,
      intent: chooseIntent(opponent, random),
    };
  }

  function validRoll(value, sides) {
    return Number.isInteger(value) && value >= 1 && value <= sides;
  }

  function commitRoll(fight, values) {
    if (fight.phase !== "ability" || fight.heroFrozen || !validRoll(values.w20, dice.w20) ||
      (!fight.heroCharged && !validRoll(values.w6, dice.w6))) return false;
    fight.roll = fight.heroCharged ? { w20: values.w20 } : { w6: values.w6, w20: values.w20 };
    fight.phase = "action";
    return true;
  }

  function reroll(fight, target, values) {
    if (fight.phase !== "action" || !fight.veto) return false;
    const keys = target === "both" ? Object.keys(dice) : [target];
    if (!keys.every(key => Object.hasOwn(fight.roll, key) && validRoll(values[key], dice[key]))) return false;
    for (const key of keys) fight.roll[key] = values[key];
    fight.veto--;
    return true;
  }

  function abilityFor(fight) {
    return actions[fight.heroCharged ?? fight.faces[fight.roll.w6 - 1]];
  }

  function rollTier(w20) {
    return w20 >= rollBands[2][0] ? 2 : w20 >= rollBands[1][0] ? 1 : 0;
  }

  function rolledAmount(fight) {
    return impact(abilityFor(fight), fight.stats)[rollTier(fight.roll.w20)] ?? 0;
  }

  function preview(fight, guarded = false) {
    return actionOutcome(fight, "hero", abilityFor(fight), fight.roll.w20, rolledAmount(fight), guarded);
  }

  function actionOutcome(fight, actor, action, w20, rolled, guarded) {
    const isHero = actor === "hero";
    const target = isHero ? "enemy" : "hero";
    if (action.lifeLoss) {
      const { self, target: percent } = action.lifeLoss.findLast(band => w20 >= band.from);
      const selfLoss = Math.floor(fight[actor] * self / 100);
      const amount = Math.floor(fight[target] * percent / 100);
      return { selfLoss, amount, extra: lossText(selfLoss, amount, "LP") };
    }
    const source = combatFields[actor];
    const defense = combatFields[target];
    const strength = Math.max(0, rolled - (isHero && guarded ? guard.cost : 0));
    if (action.prepares) {
      return { amount: 0, prepares: guarded && isHero ? null : action.prepares,
        extra: guarded && isHero ? "" : preparationText(action) };
    }
    if (action.effect === "Heilung") {
      const maxHealth = isHero ? fight.stats.life : fight.opponent.health;
      return { amount: Math.min(maxHealth - fight[actor], strength) };
    }
    if (action.effect === "Rüstung") {
      const turns = armorDuration(action);
      const amount = turns ? Math.min(effects.maxArmor, Math.max(fight[source.armor], strength)) : strength;
      return { amount, turns, extra: turns ? `${turns} gegnerische Aktionen` : "Hält bis zum Verbrauch" };
    }
    const weakened = fight[source.broken] ? Math.min(effects.stagger, strength) : 0;
    const blocked = !isHero && guarded ? Math.min(guard.block, strength - weakened) : 0;
    const incoming = strength - weakened - blocked;
    const status = (!isHero || !guarded) && w20 >= (action.threshold ?? 1) ? action.status : null;
    const strip = status === "strip";
    const armor = strip ? fight[defense.armor] : Math.min(fight[defense.armor], incoming);
    const amount = Math.min(fight[target], strip ? incoming : incoming - armor);
    let effect = null;
    if (strip && armor) effect = "strip";
    else if (status === "extinguish" && fight[source.burning]) effect = status;
    else if (status && !strip && status !== "extinguish" && amount < fight[target] && (!action.needsHit || amount)) effect = status;
    const extra = [
      weakened ? `Brechen −${weakened}` : "",
      blocked ? `Abfangen blockt ${blocked}` : "",
      armor ? `Panzer −${armor}` : "",
      effect !== "strip" ? statuses[effect]?.label : "",
    ].filter(Boolean).join(" · ");
    return { amount, armor, blockedDamage: blocked + (strip ? 0 : armor), effect, extra };
  }

  function applyAction(fight, actor, action, outcome) {
    const target = actor === "hero" ? "enemy" : "hero";
    const source = combatFields[actor];
    const defense = combatFields[target];
    const { amount, armor, effect } = outcome;
    fight[source.charged] = outcome.prepares ?? null;
    if (action.lifeLoss) {
      fight[actor] -= outcome.selfLoss;
      fight[target] -= amount;
    } else if (action.effect === "Heilung") {
      fight[actor] += amount;
    } else if (action.effect === "Rüstung") {
      fight[source.armor] = amount;
      fight[source.armorTurns] = outcome.turns;
    } else if (action.effect === "Schaden") {
      fight[source.broken] = false;
      fight[defense.armor] -= armor;
      fight[target] -= amount;
      if (effect === "extinguish") fight[source.burning] = false;
      if (effect === "burn") fight[defense.burning] = true;
      if (effect === "break") fight[defense.broken] = true;
      if (effect === "freeze") fight[defense.frozen] = true;
    }
  }

  function advanceArmor(fight, actor) {
    const { armor, armorTurns } = combatFields[actor];
    if (fight[armorTurns] > 0) {
      fight[armorTurns]--;
      if (!fight[armorTurns] || !fight[armor]) {
        fight[armorTurns] = 0;
        fight[armor] = 0;
      }
    }
  }

  function actionVisualEffect(action, outcome) {
    if (outcome?.amount > 0) {
      if (action.effect === "Heilung") return "heal";
      if (action.effect === "Rüstung") return "armor";
    }
    return outcome?.effect;
  }

  function attackImpact(amount, blockedDamage) {
    if (amount) return { text: `−${amount} LP`, tone: "damage" };
    return blockedDamage ? { text: "Geblockt", tone: "block" } : { text: "Kein Schaden", tone: "support" };
  }

  function frame(fight, text, actor, target, impactText, tone, roll = null, detail = "", visualEffect = null, blockedDamage = 0, projectile = null) {
    const { hero, enemy, armor, armorTurns, enemyBurning, heroBurning, heroFrozen, enemyFrozen, heroBroken, enemyBroken,
      charged, heroCharged, enemyArmor, enemyArmorTurns } = fight;
    return { hero, enemy, armor, armorTurns, enemyBurning, heroBurning, heroFrozen, enemyFrozen, heroBroken, enemyBroken,
      charged, heroCharged, enemyArmor, enemyArmorTurns, text, actor, target, impactText, tone, roll, detail, visualEffect, blockedDamage, projectile };
  }

  function lifeLossFrame(fight, text, actor, outcome, roll = null) {
    const target = outcome.amount ? (actor === "hero" ? "enemy" : "hero") : actor;
    const loss = outcome.amount || outcome.selfLoss;
    const impactText = loss && !(outcome.amount && outcome.selfLoss) ? `−${loss} LP` : "";
    return frame(fight, text, outcome.amount ? actor : null, target, impactText, loss ? "damage" : "support", roll, outcome.extra);
  }

  function resolveBurn(fight, target, w20, frames, animate) {
    const burning = w20 < effects.extinguishAt;
    fight[`${target}Burning`] = burning;
    frames.push(frame(fight, animate ? "Löschwurf" : `Löschwurf · W20 ${w20}`, null, target, "", "burn",
      animate ? { w20 } : null, burning ? "Brand bleibt" : "Brand erlischt", burning ? null : "extinguish"));
    if (!burning) return;
    const damage = Math.min(fight[target], effects.burnDamage);
    fight[target] -= damage;
    const name = target === "hero" ? "Du brennst" : `${fight.opponent.name} brennt`;
    frames.push(frame(fight, name, null, target, `−${damage} LP`, "burn", null, "", "burn"));
  }

  function initiative(fight, heroRoll, enemyRoll) {
    const heroTotal = heroRoll + fight.stats.initiative;
    const enemyTotal = enemyRoll + fight.opponent.initiative;
    return { heroRoll, enemyRoll, heroTotal, enemyTotal, heroFirst: heroTotal >= enemyTotal };
  }

  function advanceIntent(fight, random) {
    fight.intent = fight.charged ?? chooseIntent(fight.opponent, random, fight.intent);
  }

  function performEnemyAction(fight, random, guarded) {
    const action = actions[fight.intent];
    const damage = action.effect === "Schaden";
    const rolls = action.lifeLoss || damage || action.effect === "Heilung" || (action.effect === "Rüstung" && armorDuration(action) > 0);
    const w20 = rolls ? 1 + Math.floor(random() * dice.w20) : null;
    const rolled = enemyImpact(action, fight.opponent)[rollTier(w20)] ?? 0;
    const outcome = actionOutcome(fight, "enemy", action, w20, rolled, guarded);
    const observed = fight.charged
      ? Object.keys(actions).find(id => actions[id].prepares === fight.charged)
      : fight.intent;
    applyAction(fight, "enemy", action, outcome);
    advanceArmor(fight, "hero");
    const text = action.prepares ? `${fight.opponent.name} holt aus` : `${fight.opponent.name} setzt ${action.name} ein`;
    const { amount, effect, extra, blockedDamage } = outcome;
    const hit = damage ? attackImpact(amount, blockedDamage) : null;
    const visualEffect = actionVisualEffect(action, outcome);
    const impactText = hit ? hit.text : action.effect === "Heilung" ? `+${amount} LP`
      : action.effect === "Rüstung" ? `${amount} Rüstung` : "";
    const animation = action.lifeLoss ? lifeLossFrame(fight, text, "enemy", outcome, { w20 })
      : frame(fight, text, damage ? "enemy" : null, damage ? "hero" : "enemy", impactText,
        hit?.tone ?? visualEffect ?? "support", rolls ? { w20 } : null, extra, visualEffect, blockedDamage, action.projectile);
    return { ...animation,
      observation: { move: observed, effects: effect ? [effect] : [] } };
  }

  function enemyOpening(fight, random) {
    const before = frame(fight);
    const action = performEnemyAction(fight, random, false);
    if (!fight.hero) fight.phase = "lost";
    else if (!fight.enemy) fight.phase = "reward";
    else advanceIntent(fight, random);
    return { round: fight.turn, before, frames: [action], reactionIndex: null };
  }

  function resolve(fight, random = Math.random, itemId = null, guarded = false, statusRandom = random) {
    const frozen = fight.heroFrozen && fight.phase === "ability";
    if (fight.phase !== "action" && !((itemId || frozen) && fight.phase === "ability")) return null;
    if (frozen && (itemId || guarded)) return null;
    if (itemId && (guarded || !canUseItem(itemId, fight.hero, fight.stats.life, true, fight.heroBurning))) return null;

    const round = fight.turn;
    const ability = itemId || frozen ? null : abilityFor(fight);
    if (guarded && !canGuard(ability)) return null;
    const before = frame(fight);
    const outcome = ability ? preview(fight, guarded) : null;
    let actionText;
    let abilityDetail;
    let blockedDamage = outcome?.blockedDamage ?? 0;
    if (frozen) {
      fight.heroFrozen = false;
      actionText = "Eingefroren · Du setzt aus";
    } else if (itemId === "potion") {
      const restored = potionRecovery(fight.hero, fight.stats.life);
      fight.hero += restored;
      actionText = "Du trinkst einen Heiltrank";
    } else if (itemId === "salt") {
      fight.heroBurning = false;
      actionText = "Du setzt Löschsalz ein";
      abilityDetail = "Brand erlischt";
    } else if (itemId === "bomb") {
      const strength = Math.max(0, items.bomb.damage - (fight.heroBroken ? effects.stagger : 0));
      blockedDamage = Math.min(strength, fight.enemyArmor);
      abilityDetail = [
        fight.heroBroken ? "Gebrochen · weniger Schaden" : "",
        blockedDamage ? `Panzer −${blockedDamage}` : "",
      ].filter(Boolean).join(" · ");
      fight.heroBroken = false;
      const damage = Math.min(fight.enemy, Math.max(0, strength - fight.enemyArmor));
      fight.enemyArmor = Math.max(0, fight.enemyArmor - strength);
      fight.enemy -= damage;
      if (fight.enemy) fight.enemyBurning = true;
      actionText = "Du wirfst eine Glutbombe";
    } else {
      actionText = ability.name;
      abilityDetail = outcome.extra;
      applyAction(fight, "hero", ability, outcome);
    }
    advanceArmor(fight, "enemy");

    const healed = fight.hero - before.hero;
    const shielded = ability?.effect === "Rüstung";
    const damageAction = itemId === "bomb" || ability?.effect === "Schaden";
    const hit = damageAction ? attackImpact(before.enemy - fight.enemy, blockedDamage) : null;
    const impactText = hit ? hit.text
      : shielded ? `${fight.armor} Rüstung` : frozen ? "Frost"
        : itemId === "potion" || ability?.effect === "Heilung" ? `+${healed} LP` : "";
    const visualEffect = frozen ? "thaw" : itemId === "salt" ? "extinguish" : itemId === "potion" ? "heal"
      : itemId === "bomb" && fight.enemy ? "burn" : actionVisualEffect(ability, outcome);
    const frames = [ability?.lifeLoss ? lifeLossFrame(fight, actionText, "hero", outcome)
      : frame(fight, guarded ? `Abfangen · ${actionText}` : actionText, damageAction ? "hero" : null,
        damageAction ? "enemy" : "hero", impactText, frozen ? "frost" : hit?.tone ?? visualEffect ?? "support",
        null, abilityDetail, visualEffect, blockedDamage, ability?.projectile ?? items[itemId]?.projectile)];

    function enemyResponse() {
      const reactionIndex = fight.hero && fight.enemy ? frames.length : null;
      if (reactionIndex !== null) {
        if (fight.enemyFrozen) {
          fight.enemyFrozen = false;
          advanceArmor(fight, "hero");
          frames.push(frame(fight, "Eingefroren · Gegner setzt aus", null, "enemy", "Frost", "frost", null, "", "thaw"));
        } else {
          frames.push(performEnemyAction(fight, random, guarded));
        }
        if (fight.hero && fight.enemy && fight.enemyBurning) {
          resolveBurn(fight, "enemy", 1 + Math.floor(statusRandom() * dice.w20), frames, true);
        }
      }

      if (!fight.hero) {
        fight.phase = "lost";
      } else if (!fight.enemy) {
        fight.phase = "reward";
      } else {
        fight.turn++;
        fight.phase = "ability";
        fight.roll = null;
        advanceIntent(fight, random);
      }
      return reactionIndex;
    }

    if (fight.hero && fight.enemy && fight.heroBurning) {
      // The opponent's reaction is resolved only after the player accepts the final W20.
      let resolved = false;
      const acceptExtinguish = w20 => {
        if (resolved || !validRoll(w20, dice.w20)) return null;
        resolved = true;
        resolveBurn(fight, "hero", w20, frames, false);
        return { reactionIndex: enemyResponse() };
      };
      return { round, before, frames, reactionIndex: null, acceptExtinguish };
    }
    return { round, before, frames, reactionIndex: enemyResponse() };
  }

  return { baseStats, initialFaces, dice, rollBands, guard, effects, actions, ranks, hues, enemies, enemyProfile,
    enemyActionMinimum, enemyWeightLimit, enemyStatLimits, actionDetail, actionTrait, actionBands, canGuard, beginFight, validRoll, commitRoll,
    reroll, abilityFor, rolledAmount, preview, resolve, impact, enemyActions, initiative, enemyOpening, items, canUseItem, potionRecovery, rollTier };
})();
