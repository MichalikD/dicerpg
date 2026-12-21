"use strict";

const Rules = (() => {
  const baseStats = { life: 22, damage: 0, initiative: 1 };
  const initialFaces = ["blade", "fire", "shield", "heal", "blade", "fire"];
  const dice = { w6: 6, w20: 20 };
  const effects = { armorTurns: 2, maxArmor: 6, burnDamage: 2, stagger: 3, extinguishAt: 11 };
  const guard = { cost: 2, block: 2 };
  const actions = {
    blade: { name: "Klingenhieb", symbol: "⚔", impact: [4, 6, 8], effect: "Schaden",
      status: "break", threshold: 16,
      trait: "Brechen ab W20 16",
      detail: "Ab W20 16: Der Gegner ist gebrochen. Sein nächster Schadensangriff ist um bis zu 3 schwächer." },
    fire: { name: "Feuerstoß", symbol: "🔥", impact: [1, 3, 5], effect: "Schaden",
      status: "burn", threshold: 7,
      trait: "Brand ab W20 7",
      detail: "Ab W20 7 setzt der Feuerstoß den Gegner in Brand. Nach seinem Zug würfelt er auf Löschen. Ab W20 11 erlischt der Brand, sonst verliert er 2 LP." },
    frost: { name: "Kältekristall", symbol: "❄", impact: [1, 3, 5], effect: "Schaden",
      status: "freeze", threshold: 16,
      trait: "Einfrieren ab W20 16",
      detail: "Ab W20 16 friert der Gegner ein und setzt seine nächste Aktion aus. Ein bestehender Brand kann weiterwirken." },
    cool: { name: "Kühlstoß", symbol: "❄", impact: [1, 3, 5], effect: "Schaden",
      status: "extinguish", threshold: 7,
      trait: "Löscht deinen Brand ab W20 7",
      detail: "Ab W20 7 löscht der Kühlstoß deinen Brand, bevor ein Löschwurf nötig wird." },
    feint: { name: "Klingenfinte", symbol: "↗", impact: [1, 3, 5], effect: "Schaden",
      status: "strip", threshold: 7,
      trait: "Entfernt Panzer ab W20 7",
      detail: "Ab W20 7 entfernt die Finte den aktuellen Panzer des Gegners, bevor sie Schaden verursacht." },
    shield: { name: "Schild", symbol: "🛡", impact: [2, 4, 6], effect: "Rüstung",
      trait: "Hält 2 Gegneraktionen",
      detail: "Rüstung fängt Schaden ab und hält zwei Gegneraktionen, einschließlich der laufenden. Ein neuer Schild verwendet den höheren Wert aus übriger und neu gewürfelter Rüstung und startet die Dauer neu." },
    iron: { name: "Eisenschild", symbol: "🛡", impact: [2, 4, 6], effect: "Rüstung", armorTurns: 3,
      trait: "Hält 3 Gegneraktionen",
      detail: "Rüstung fängt Schaden ab und hält drei Gegneraktionen, einschließlich der laufenden. Ein neuer Schild verwendet den höheren Rüstungswert und startet seine eigene Dauer." },
    heal: { name: "Heilung", symbol: "✚", impact: [2, 4, 6], effect: "Heilung",
      detail: "Stellt sofort LP bis zum Maximum wieder her." },
    emberLance: { name: "Glutlanze", symbol: "✹", impact: [2, 6, 11], effect: "Schaden",
      detail: "Verursacht sofort Schaden. Ein hoher W20-Wurf entfaltet die volle Wirkung." },
    renew: { name: "Lebensquell", symbol: "✚", impact: [3, 5, 8], effect: "Heilung",
      detail: "Stellt sofort LP bis zum Maximum wieder her." },
    light: { name: "Hieb", symbol: "⚔", impact: [3, 4, 5], effect: "Schaden" },
    heavy: { name: "Wuchthieb", symbol: "⚔", impact: [5, 6, 7], effect: "Schaden" },
    wait: { name: "Ausholen", symbol: "↗", effect: "Vorbereitung", prepares: "charged" },
    breakPrep: { name: "Brechhieb vorbereiten", symbol: "↗", effect: "Vorbereitung", prepares: "breaker" },
    breaker: { name: "Brechhieb", symbol: "⚔", impact: [5, 6, 7], effect: "Schaden",
      status: "break", needsHit: true, trait: "Bricht bei LP-Verlust" },
    ward: { name: "Panzerhaltung", symbol: "🛡", impact: [3, 3, 3], effect: "Rüstung",
      armorTurns: 0, trait: "Hält bis zum Verbrauch",
      detail: "Setzt die Rüstung auf 3. Sie hält bis zum Verbrauch." },
    charged: { name: "Schwerer Schlag", symbol: "⚔", impact: [8, 9, 10], effect: "Schaden" },
    emberStrike: { name: "Gluthieb", symbol: "🔥", impact: [3, 4, 5], effect: "Schaden",
      status: "burn", threshold: 7, needsHit: true, trait: "Brand bei LP-Verlust ab W20 7" },
  };
  const defaultAttacks = ["light", "heavy", "wait"];
  const statusDescription = {
    extinguish: "Löscht den eigenen Brand", burn: "Setzt das Ziel in Brand", break: "Bricht das Ziel",
    freeze: "Friert das Ziel für seine nächste Aktion ein", strip: "Entfernt die gegnerische Rüstung vor dem Treffer",
  };
  const statusLabel = { extinguish: "Eigener Brand erlischt", burn: "Brand", break: "Brechen", freeze: "Einfrieren" };
  const combatFields = {
    hero: { armor: "armor", armorTurns: "armorTurns", burning: "heroBurning", broken: "heroBroken", frozen: "heroFrozen", charged: "heroCharged" },
    enemy: { armor: "enemyArmor", armorTurns: "enemyArmorTurns", burning: "enemyBurning", broken: "enemyBroken", frozen: "enemyFrozen", charged: "charged" },
  };
  const items = {
    potion: { name: "Heiltrank", heal: 8, price: 4, summary: "+8 LP" },
    bomb: { name: "Glutbombe", damage: 4, price: 3, summary: "4 Schaden und Brand" },
    salt: { name: "Löschsalz", price: 3, summary: "Löscht deinen Brand sofort" },
  };

  function canUseItem(id, health, maxHealth, inCombat, burning = false) {
    return id === "potion" ? health < maxHealth : inCombat && (id === "bomb" || (id === "salt" && burning));
  }

  function potionRecovery(health, maxHealth) {
    return Math.min(maxHealth - health, items.potion.heal);
  }

  const playerActionId = id => id === "ember" ? "emberLance" : id;
  const enemyActionId = id => id === "ember" ? "emberStrike" : id;

  function preparationText(action) {
    return `${actions[action.prepares].name} vorbereitet`;
  }

  function actionDetail(action) {
    if (action.detail) return action.detail;
    if (action.prepares) return `Deine nächste ausgespielte W6-Aktion wird zu ${actions[action.prepares].name}.`;
    return action.status ? `${describeStatus(action)}.` : "Verursacht sofort Schaden.";
  }

  function describeStatus(action, withThreshold = true) {
    return statusDescription[action.status] + (action.needsHit ? " bei LP-Verlust" : "") +
      (withThreshold && action.threshold ? ` ab W20 ${action.threshold}` : "");
  }

  function chooseIntent(opponent, random, previous) {
    const moves = (opponent.attacks ?? defaultAttacks).map(enemyActionId);
    const choices = actions[previous]?.effect === "Rüstung" && moves.some(id => actions[id].effect !== "Rüstung")
      ? moves.filter(id => actions[id].effect !== "Rüstung") : moves;
    return choices[Math.floor(random() * choices.length)];
  }

  function enemyImpact(action, opponent) {
    return impact(action, { damage: opponent.power }).map(amount => action.effect === "Schaden" ? Math.max(1, amount) : amount);
  }

  function enemyActions(opponent, { damage = true, seen } = {}) {
    const choices = (opponent.attacks ?? defaultAttacks).map(enemyActionId);
    return [...new Set(choices)].flatMap(id => {
      const observed = seen?.[id] ?? (id === "emberStrike" ? seen?.ember : undefined);
      if (seen && !observed) return [];
      const action = actions[id];
      const move = action.prepares ? actions[action.prepares] : action;
      const parts = [];
      if (action.prepares) parts.push(`Kündigt ${move.name} für den nächsten Zug an.`);
      if (damage) {
        const [low, , high] = enemyImpact(move, opponent);
        const range = low === high ? low : `${low}–${high}`;
        if (move.effect === "Schaden") parts.push(`${range} Schaden vor Rüstung.`);
        if (move.effect === "Heilung") parts.push(`Heilt bis zu ${range} LP.`);
        if (move.effect === "Rüstung") parts.push(`Baut ${range} Rüstung auf.`);
      } else {
        if (move.effect === "Heilung") parts.push("Heilt sich.");
        if (move.effect === "Rüstung") parts.push("Baut Rüstung auf.");
      }
      if (move.status && (!seen || observed.includes(move.status))) parts.push(`${describeStatus(move, damage)}.`);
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
    return actions[fight.heroCharged ?? playerActionId(fight.faces[fight.roll.w6 - 1])];
  }

  function rollTier(w20) {
    return w20 >= 16 ? 2 : w20 >= 7 ? 1 : 0;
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
      const turns = action.armorTurns ?? effects.armorTurns;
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
      statusLabel[effect],
    ].filter(Boolean).join(" · ");
    return { amount, armor, effect, extra };
  }

  function applyAction(fight, actor, action, outcome) {
    const target = actor === "hero" ? "enemy" : "hero";
    const source = combatFields[actor];
    const defense = combatFields[target];
    const { amount, armor, effect } = outcome;
    fight[source.charged] = outcome.prepares ?? null;
    if (action.effect === "Heilung") {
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

  function frame(fight, text, actor, target, impactText, tone, roll = null, detail = "") {
    const { hero, enemy, armor, armorTurns, enemyBurning, heroBurning, heroBroken, enemyBroken,
      charged, heroCharged, enemyArmor, enemyArmorTurns } = fight;
    return { hero, enemy, armor, armorTurns, enemyBurning, heroBurning, heroBroken, enemyBroken,
      charged, heroCharged, enemyArmor, enemyArmorTurns, text, actor, target, impactText, tone, roll, detail };
  }

  function resolveBurn(fight, target, w20, frames, animate) {
    const burning = w20 < effects.extinguishAt;
    fight[`${target}Burning`] = burning;
    frames.push(frame(fight, animate ? "Löschwurf" : `Löschwurf · W20 ${w20}`, null, target, "", "burn",
      animate ? { w20 } : null, burning ? "Brand bleibt" : "Brand erlischt"));
    if (!burning) return;
    const damage = Math.min(fight[target], effects.burnDamage);
    fight[target] -= damage;
    const name = target === "hero" ? "Du brennst" : `${fight.opponent.name} brennt`;
    frames.push(frame(fight, name, null, target, `−${damage} LP`, "burn"));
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
    const rolls = damage || action.effect === "Heilung" || (action.effect === "Rüstung" && action.armorTurns !== 0);
    const w20 = rolls ? 1 + Math.floor(random() * dice.w20) : null;
    const rolled = enemyImpact(action, fight.opponent)[rollTier(w20)] ?? 0;
    const outcome = actionOutcome(fight, "enemy", action, w20, rolled, guarded);
    const observed = fight.charged
      ? Object.keys(actions).find(id => actions[id].prepares === fight.charged)
      : fight.intent;
    applyAction(fight, "enemy", action, outcome);
    advanceArmor(fight, "hero");
    const text = action.prepares ? `${fight.opponent.name} holt aus` : `${fight.opponent.name} setzt ${action.name} ein`;
    const { amount, effect, extra } = outcome;
    const impactText = damage ? (amount ? `−${amount} LP` : "Geblockt") :
      action.effect === "Heilung" ? `+${amount} LP` : action.effect === "Rüstung" ? `${amount} Rüstung` : "";
    return { ...frame(fight, text, damage ? "enemy" : null, damage ? "hero" : "enemy", impactText,
      damage && amount ? "damage" : "support", rolls ? { w20 } : null, extra),
      observation: { move: observed, effects: effect ? [effect] : [] } };
  }

  function enemyOpening(fight, random) {
    const before = frame(fight);
    const action = performEnemyAction(fight, random, false);
    if (!fight.hero) fight.phase = "lost";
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
    const before = frame(fight);
    const outcome = ability ? preview(fight, guarded) : null;
    let actionText;
    let abilityDetail;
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
      if (fight.heroBroken) abilityDetail = "Gebrochen · weniger Schaden";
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

    const attacked = before.enemy !== fight.enemy;
    const healed = fight.hero - before.hero;
    const shielded = ability?.effect === "Rüstung";
    const impactText = attacked || itemId === "bomb" || ability?.effect === "Schaden" ? `−${before.enemy - fight.enemy} LP`
      : shielded ? `${fight.armor} Rüstung` : frozen ? "Frost"
        : itemId === "potion" || ability?.effect === "Heilung" ? `+${healed} LP` : "";
    const damageAction = attacked || itemId === "bomb" || ability?.effect === "Schaden";
    const frames = [frame(fight, guarded ? `Abfangen · ${actionText}` : actionText, attacked ? "hero" : null,
      damageAction ? "enemy" : "hero", impactText, frozen ? "frost" : damageAction ? "damage" : "support", null, abilityDetail)];

    function enemyResponse() {
      const reactionIndex = fight.hero && fight.enemy ? frames.length : null;
      if (reactionIndex !== null) {
        if (fight.enemyFrozen) {
          fight.enemyFrozen = false;
          advanceArmor(fight, "hero");
          frames.push(frame(fight, "Eingefroren · Gegner setzt aus", null, "enemy", "Frost", "frost"));
        } else {
          frames.push(performEnemyAction(fight, random, guarded));
        }
        if (fight.hero && fight.enemy && fight.enemyBurning) {
          resolveBurn(fight, "enemy", 1 + Math.floor(statusRandom() * dice.w20), frames, true);
        }
      }

      if (!fight.enemy) {
        fight.phase = "reward";
      } else if (!fight.hero) {
        fight.phase = "lost";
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

  return { baseStats, initialFaces, dice, guard, effects, actions, playerActionId, enemyActionId, actionDetail, beginFight, validRoll, commitRoll,
    reroll, abilityFor, rolledAmount, preview, resolve, impact, enemyActions, initiative, enemyOpening, items, canUseItem, potionRecovery, rollTier };
})();
