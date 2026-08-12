"use client";

import React, { useState, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Sword,
  MessageCircle,
  HandHeart,
  Package,
  Heart,
  Skull,
  MapPin,
  Zap,
  RotateCcw,
  ScrollText,
  Route,
  Dna,
  ChevronDown,
  ChevronUp,
  Percent,
} from "lucide-react";

// ==================================================================
// WORLD DATA
// ==================================================================

const LOCATION_DEFS = [
  {
    id: 0,
    name: "VILLAGE OUTSKIRTS",
    x: 60,
    y: 300,
    desc: "Where your journey begins. Quiet, for now.",
  },
  {
    id: 1,
    name: "WHISPERING FOREST",
    x: 210,
    y: 150,
    desc: "Twisted trees. Something moves between them.",
  },
  {
    id: 2,
    name: "SUNKEN CAVE",
    x: 210,
    y: 430,
    desc: "Damp stone, dripping water, old bones.",
  },
  {
    id: 3,
    name: "OLD RUINS",
    x: 380,
    y: 60,
    desc: "Broken pillars of a forgotten kingdom.",
  },
  {
    id: 4,
    name: "RIVER CROSSING",
    x: 380,
    y: 280,
    desc: "The only safe ford for miles.",
  },
  {
    id: 5,
    name: "SWAMP HOLLOW",
    x: 380,
    y: 490,
    desc: "Thick mud, thicker silence.",
  },
  {
    id: 6,
    name: "IRON MOUNTAIN",
    x: 560,
    y: 160,
    desc: "Cold wind, sheer rock, distant howls.",
  },
  {
    id: 7,
    name: "BLACK CASTLE",
    x: 560,
    y: 420,
    desc: "The end of the road. Something waits inside.",
  },
];

const EDGES = [
  [0, 1],
  [0, 2],
  [1, 3],
  [1, 4],
  [2, 4],
  [2, 5],
  [3, 6],
  [4, 6],
  [4, 7],
  [5, 7],
  [6, 7],
];
const POS_BY_ID = Object.fromEntries(
  LOCATION_DEFS.map((d) => [d.id, { x: d.x, y: d.y }]),
);

const ENEMY_NAMES = [
  "Grukk the Cruel",
  "Vex Shadowfang",
  "Ashen Marauder",
  "Bramblehide",
  "Rot Knight",
  "Skarn Bloodtusk",
  "Nyx the Silent",
  "Crag Bonebreaker",
];
const FRIEND_NAMES = [
  "Old Tobias",
  "Wren the Scout",
  "Brother Aldric",
  "Mira Stormcaller",
];
const VILLAGER_NAMES = [
  "Farmer Cobb",
  "Widow Hale",
  "Little Pip",
  "Gaffer Nudd",
];
const PRISONER_NAMES = [
  "Captive Elin",
  "Shackled Bram",
  "The Nameless One",
  "Fettered Iris",
];
const WEAPON_NAMES = [
  "Rusted Sword",
  "Iron Axe",
  "War Hammer",
  "Silver Dagger",
  "Cracked Spear",
];
const POTION_NAMES = ["Elixir of Vigor", "Potion of Strength", "Vial of Fury"];
const HEAL_POTION_NAMES = [
  "Vial of Mending",
  "Tonic of Renewal",
  "Draught of Second Wind",
];
const LORE_NAMES = [
  "Old Map Fragment",
  "Brass Key",
  "Faded Locket",
  "Strange Rune",
];

const TALK_LINES = {
  enemy: [
    '"You shouldn\'t have come here."',
    "It snarls and says nothing more.",
    '"Turn back while you still can."',
  ],
  friend: [
    '"Careful up ahead, traveler."',
    "\"I've seen worse days. You'll manage.\"",
    '"Take this advice: trust no shadow."',
  ],
  villager: [
    '"Strange times we live in."',
    '"Mind the roads after dark."',
    '"Haven\'t seen a soul in days."',
  ],
  prisoner: [
    '"Please... get me out of here."',
    '"They chained me for nothing."',
    '"Free me and I\'ll owe you my life."',
  ],
};

let uid = 0;
const nextId = () => uid++;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// ==================================================================
// ALGORITHM 1 — A* SEARCH (safest route to the Black Castle)
// Edge cost now factors in TWO things: the terrain's danger rating,
// AND the actual live enemy strength standing in that location right
// now. A location with danger 0 but a strong live enemy in it is no
// longer treated as "safe" just because the terrain looks calm.
// The heuristic is scaled straight-line distance to the goal, kept
// small so it stays admissible against the cost, which is >= 1/step.
// ==================================================================

function euclidean(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function heuristic(id, goalId) {
  return euclidean(POS_BY_ID[id], POS_BY_ID[goalId]) / 60;
}

// How much live danger is actually standing in a location right now —
// this is what the old cost function ignored entirely.
function locationThreat(loc) {
  return loc.characters
    .filter((c) => c.role === "enemy" && c.alive)
    .reduce((sum, c) => sum + c.strength, 0);
}

function edgeCost(destLoc) {
  // terrain danger + a weighted penalty for live enemy strength present
  return 1 + destLoc.danger * 3 + locationThreat(destLoc) * 0.15;
}

function computeAStar(startId, goalId, locs) {
  const byId = Object.fromEntries(locs.map((l) => [l.id, l]));
  const open = new Set([startId]);
  const cameFrom = {};
  const g = {};
  const f = {};
  locs.forEach((l) => {
    g[l.id] = Infinity;
    f[l.id] = Infinity;
  });
  g[startId] = 0;
  f[startId] = heuristic(startId, goalId);

  while (open.size > 0) {
    let current = null;
    for (const id of open)
      if (current === null || f[id] < f[current]) current = id;

    if (current === goalId) {
      const path = [current];
      let c = current;
      while (cameFrom[c] !== undefined) {
        c = cameFrom[c];
        path.unshift(c);
      }
      return { path, cost: g[goalId] };
    }

    open.delete(current);
    for (const nb of byId[current].connections) {
      const tentative = g[current] + edgeCost(byId[nb]);
      if (tentative < g[nb]) {
        cameFrom[nb] = current;
        g[nb] = tentative;
        f[nb] = tentative + heuristic(nb, goalId);
        open.add(nb);
      }
    }
  }
  return null;
}

// ==================================================================
// PATH SURVIVABILITY — Monte Carlo simulation across a whole route
// A* minimizes SUMMED edge cost. That is not the same as maximizing
// the chance you survive every fight on the route in a row: survival
// probabilities MULTIPLY, not add, and HP carries over from fight to
// fight instead of resetting to full. This enumerates every simple
// route from here to the Castle and, for each one, plays it out many
// times using the exact same combat math as fight(), tracking real
// HP/power the whole way, and reports the fraction of playthroughs
// that make it to the goal alive.
// ==================================================================

function enumerateSimplePaths(startId, goalId, locs, maxPaths = 60) {
  const byId = Object.fromEntries(locs.map((l) => [l.id, l]));
  const results = [];
  const visited = new Set([startId]);
  const path = [startId];

  function dfs(node) {
    if (results.length >= maxPaths) return;
    if (node === goalId) {
      results.push([...path]);
      return;
    }
    for (const nb of byId[node].connections) {
      if (visited.has(nb)) continue;
      visited.add(nb);
      path.push(nb);
      dfs(nb);
      path.pop();
      visited.delete(nb);
    }
  }
  dfs(startId);
  return results;
}

// Resolves a single fight to completion using the exact fight() math,
// starting from whatever HP/power the hero actually has at that point.
function resolveFight(hp, power, enemy, danger) {
  let playerHP = hp;
  let enemyHP = enemy.health;
  let rounds = 0;
  while (playerHP > 0 && enemyHP > 0 && rounds < 60) {
    const playerDamage = Math.max(
      3,
      Math.round(power * 0.35 + rand(0, 14) - enemy.strength * 0.1),
    );
    enemyHP -= playerDamage;
    if (enemyHP <= 0) break;
    const enemyDamage = Math.max(
      2,
      Math.round(
        enemy.strength * 0.25 + danger * 4 + rand(0, 10) - power * 0.05,
      ),
    );
    playerHP -= enemyDamage;
    rounds++;
  }
  return {
    survived: playerHP > 0,
    playerHP: Math.max(0, playerHP),
    power: playerHP > 0 ? power + 2 : power,
  };
}

// Plays the whole path out `trials` times, fighting every live enemy at
// every stop in order, HP and power carried the entire way — no reset
// to full health between fights, exactly like the real game.
function simulatePathSurvival(path, locs, startHP, startPower, trials = 200) {
  const byId = Object.fromEntries(locs.map((l) => [l.id, l]));
  let successes = 0;
  for (let t = 0; t < trials; t++) {
    let hp = startHP;
    let power = startPower;
    let alive = true;
    for (let i = 1; i < path.length && alive; i++) {
      const loc = byId[path[i]];
      const enemies = loc.characters.filter(
        (c) => c.role === "enemy" && c.alive,
      );
      for (const enemy of enemies) {
        const result = resolveFight(hp, power, enemy, loc.danger);
        hp = result.playerHP;
        power = result.power;
        if (!result.survived) {
          alive = false;
          break;
        }
      }
    }
    if (alive) successes++;
  }
  return successes / trials;
}

function rankPathsBySurvival(startId, goalId, locs, startHP, startPower) {
  const paths = enumerateSimplePaths(startId, goalId, locs);
  const scored = paths.map((path) => ({
    path,
    survival: simulatePathSurvival(path, locs, startHP, startPower, 200),
    cost: path
      .slice(1)
      .reduce((sum, id) => sum + edgeCost(locs.find((l) => l.id === id)), 0),
  }));
  scored.sort((a, b) => b.survival - a.survival);
  return scored;
}

function samePath(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return a.every((id, i) => id === b[i]);
}

// ==================================================================
// ALGORITHM 2 — GENETIC ALGORITHM (evolves enemy difficulty)
// Chromosome: a single real-valued gene, the enemy's strength.
// Fitness: how close the simulated win-probability against the
// player's current power is to a target win-rate (closer to 0 = fitter).
// The simulation below mirrors the REAL fight() combat rules exactly
// (mutual damage per round, danger-scaled counterattacks) so the GA is
// optimizing against the game's actual mechanics, not an approximation.
// Selection: tournament (k=3). Crossover: blend of two parents.
// Mutation: random jitter applied with probability 0.3.
// ==================================================================

function simulateWinProb(playerPower, enemyStrength, danger, trials) {
  let wins = 0;
  for (let t = 0; t < trials; t++) {
    let playerHP = 100; // baseline full health for the simulation
    let enemyHP = Math.round(enemyStrength * 1.3 + 17); // avg maxHealth for this strength
    let rounds = 0;
    while (playerHP > 0 && enemyHP > 0 && rounds < 60) {
      const playerDamage = Math.max(
        3,
        Math.round(playerPower * 0.35 + rand(0, 14) - enemyStrength * 0.1),
      );
      enemyHP -= playerDamage;
      if (enemyHP <= 0) break;
      const enemyDamage = Math.max(
        2,
        Math.round(
          enemyStrength * 0.25 + danger * 4 + rand(0, 10) - playerPower * 0.05,
        ),
      );
      playerHP -= enemyDamage;
      rounds++;
    }
    if (enemyHP <= 0) wins++;
  }
  return wins / trials;
}

function tournamentSelect(population, fitnesses, k = 3) {
  let bestIdx = null;
  for (let i = 0; i < k; i++) {
    const idx = rand(0, population.length - 1);
    if (bestIdx === null || fitnesses[idx] > fitnesses[bestIdx]) bestIdx = idx;
  }
  return population[bestIdx];
}

// Evaluates a whole population against the real fight math and returns
// each candidate's strength, its simulated win-rate against the player,
// and its fitness (how close that win-rate is to the target).
function evaluatePopulation(population, playerPower, danger, targetWinProb) {
  return population.map((s) => {
    const winProb = simulateWinProb(playerPower, s, danger, 80);
    return {
      strength: Math.round(s),
      winProb,
      fitness: -Math.abs(winProb - targetWinProb),
    };
  });
}

function evolveEnemyStrength(
  targetWinProb,
  playerPower,
  danger,
  { generations = 20, popSize = 14 } = {},
) {
  let population = Array.from({ length: popSize }, () => rand(10, 100));
  // Full transparency log: every generation's entire population, sorted
  // best-fitness-first, so the UI can show exactly what the GA
  // considered and rejected on the way to its answer.
  const generationRecords = [];

  for (let gen = 0; gen < generations; gen++) {
    const evaluated = evaluatePopulation(
      population,
      playerPower,
      danger,
      targetWinProb,
    );
    const ranked = [...evaluated].sort((a, b) => b.fitness - a.fitness);
    generationRecords.push({
      gen: gen + 1,
      label: `Generation ${gen + 1}`,
      candidates: ranked,
      isFinal: false,
    });

    const fitnesses = evaluated.map((e) => e.fitness);
    const newPop = [];
    for (let i = 0; i < popSize; i++) {
      const parentA = tournamentSelect(population, fitnesses);
      const parentB = tournamentSelect(population, fitnesses);
      let child = (parentA + parentB) / 2; // crossover: blend
      if (Math.random() < 0.3) child += rand(-10, 10); // mutation
      child = Math.max(5, Math.min(120, child));
      newPop.push(child);
    }
    population = newPop;
  }

  // One more evaluation on the last bred population — this is the round
  // the final answer actually comes from, so it gets its own labeled
  // "Final Selection" entry instead of being an invisible extra step.
  const finalEvaluated = evaluatePopulation(
    population,
    playerPower,
    danger,
    targetWinProb,
  );
  const finalRanked = [...finalEvaluated].sort((a, b) => b.fitness - a.fitness);
  generationRecords.push({
    gen: generations + 1,
    label: "Final Selection",
    candidates: finalRanked,
    isFinal: true,
  });

  const best = finalRanked[0];
  return { strength: best.strength, winProb: best.winProb, generationRecords };
}

function bfsDepths(startId, locs) {
  const byId = Object.fromEntries(locs.map((l) => [l.id, l]));
  const depth = { [startId]: 0 };
  const queue = [startId];
  while (queue.length) {
    const cur = queue.shift();
    for (const nb of byId[cur].connections) {
      if (depth[nb] === undefined) {
        depth[nb] = depth[cur] + 1;
        queue.push(nb);
      }
    }
  }
  return depth;
}

// ==================================================================
// WORLD GENERATION
// ==================================================================

function makeCharacter(roleOverride, strengthOverride) {
  const role =
    roleOverride || pick(["enemy", "enemy", "friend", "villager", "prisoner"]);
  const namePool = {
    enemy: ENEMY_NAMES,
    friend: FRIEND_NAMES,
    villager: VILLAGER_NAMES,
    prisoner: PRISONER_NAMES,
  }[role];
  const strength =
    strengthOverride ?? (role === "enemy" ? rand(20, 55) : rand(5, 25));
  const maxHealth = Math.round(strength * 1.3 + rand(10, 25));
  return {
    id: nextId(),
    name: pick(namePool),
    role,
    fightable: role === "enemy" || Math.random() < 0.2,
    rescuable: role === "prisoner",
    talkable: role !== "enemy" || Math.random() < 0.4,
    strength,
    maxHealth,
    health: maxHealth,
    alive: true,
    rescued: false,
  };
}

// Items now come in three usable flavors: weapons/power-potions boost
// power, heal-potions restore HP (the only way to recover health besides
// resting at the village). Lore items are unusable flavor/collectibles.
function makeItem() {
  const usable = Math.random() < 0.6;
  if (!usable) {
    return {
      id: nextId(),
      name: pick(LORE_NAMES),
      takeable: true,
      usable: false,
      kind: "lore",
      addpower: 0,
      healamount: 0,
      taken: false,
      used: false,
    };
  }
  const kind = pick(["weapon", "potion_power", "potion_heal"]);
  if (kind === "potion_heal") {
    return {
      id: nextId(),
      name: pick(HEAL_POTION_NAMES),
      takeable: true,
      usable: true,
      kind,
      addpower: 0,
      healamount: rand(20, 40),
      taken: false,
      used: false,
    };
  }
  const name = kind === "weapon" ? pick(WEAPON_NAMES) : pick(POTION_NAMES);
  return {
    id: nextId(),
    name,
    takeable: true,
    usable: true,
    kind,
    addpower: rand(8, 22),
    healamount: 0,
    taken: false,
    used: false,
  };
}

// targetWinRate is the player-chosen dial (0.10–0.95), set on the start
// screen. Every regular enemy's GA target IS that number directly — no
// hidden depth curve. The boss is kept a bit tougher than your chosen
// number on purpose (still capped at a 10% floor) so the final fight
// stays a fight; everything else is exactly what you asked for.
function generateWorld(targetWinRate = 0.5) {
  uid = 0;
  const skeleton = LOCATION_DEFS.map((def) => ({
    ...def,
    connections: EDGES.filter((e) => e.includes(def.id)).map((e) =>
      e[0] === def.id ? e[1] : e[0],
    ),
  }));
  bfsDepths(0, skeleton); // kept for potential future use; no longer drives target

  const locations = skeleton.map((def) => {
    const isStart = def.id === 0;
    const isBoss = def.id === 7;
    const danger = isBoss ? 3 : rand(0, 3);
    let characters = [];
    let objects = [];

    if (isStart) {
      characters = [makeCharacter("villager")];
      objects = Math.random() < 0.5 ? [makeItem()] : [];
    } else if (isBoss) {
      characters = [makeCharacter("enemy")]; // placeholder strength; GA-tuned on arrival
      objects = [];
    } else {
      const cCount = rand(0, 2);
      const oCount = rand(0, 2);
      characters = Array.from({ length: cCount }, () => makeCharacter()); // placeholder strengths
      objects = Array.from({ length: oCount }, () => makeItem());
    }

    const target = isBoss ? Math.max(0.1, targetWinRate - 0.15) : targetWinRate;
    const genConfig = isBoss
      ? { generations: 25, popSize: 16 }
      : { generations: 12, popSize: 10 };

    return {
      ...def,
      danger,
      characters,
      objects,
      target,
      genConfig,
      isBoss,
      tuned: false,
    };
  });

  return { locations, gaRecords: [] };
}

// Runs the GA for every living enemy in a location, using the player's
// ACTUAL power right now — not a stale value from world-generation time.
// This is what keeps difficulty meaningful as the player grows stronger.
function tuneLocation(loc, currentPlayerPower) {
  const newRecords = [];
  const updatedCharacters = loc.characters.map((c) => {
    if (c.role !== "enemy" || !c.alive) return c;
    const { strength, winProb, generationRecords } = evolveEnemyStrength(
      loc.target,
      currentPlayerPower,
      loc.danger,
      loc.genConfig,
    );
    newRecords.push({
      characterId: c.id,
      name: c.name,
      locationId: loc.id,
      locationName: loc.name,
      strength,
      winProb,
      target: loc.target,
      generationRecords,
      // legacy shape kept so the existing convergence chart keeps working unchanged
      history: generationRecords.map((g) => g.candidates[0].fitness),
      isBoss: loc.isBoss,
      ...loc.genConfig,
    });
    const maxHealth = Math.round(strength * 1.3 + rand(10, 25));
    return { ...c, strength, maxHealth, health: maxHealth };
  });
  return {
    updatedLocation: { ...loc, characters: updatedCharacters, tuned: true },
    newRecords,
  };
}

// ==================================================================
// COMPONENT
// ==================================================================

export default function AdventureGame() {
  // Nothing is generated until the player picks a target win-rate on the
  // start screen and hits Start — that number gets baked into every
  // enemy's GA target for this run.
  const [gameStarted, setGameStarted] = useState(false);
  const [winRateTarget, setWinRateTarget] = useState(50); // percent, player-controlled
  const [locations, setLocations] = useState([]);
  const [gaRecords, setGaRecords] = useState([]);
  const [selectedGaId, setSelectedGaId] = useState(null);
  const [currentId, setCurrentId] = useState(0);
  const [player, setPlayer] = useState({
    health: 100,
    maxHealth: 100,
    power: 30,
    inventory: [],
  });
  const [log, setLog] = useState([
    "You arrive at the Village Outskirts. The road east leads into the unknown.",
  ]);
  const [visited, setVisited] = useState(() => new Set([0]));
  const [gameOver, setGameOver] = useState(null);
  const [astarResult, setAstarResult] = useState(null);
  const [survivalResults, setSurvivalResults] = useState([]);
  const [showAiPanel, setShowAiPanel] = useState(false);
  // "Show my faculty" GA transparency modal: which enemy is open, and
  // which generation of its evolution we're currently looking at.
  const [gaModalCharId, setGaModalCharId] = useState(null);
  const [gaModalGenIndex, setGaModalGenIndex] = useState(0);

  const current = locations.find((l) => l.id === currentId);
  // Decision-tree gate: you cannot safely rescue a prisoner while a live
  // enemy is still in the same location — the Rescue button locks until
  // every enemy here is defeated.
  const hasLiveEnemy =
    !!current && current.characters.some((c) => c.role === "enemy" && c.alive);

  const pushLog = useCallback(
    (msg) => setLog((prev) => [msg, ...prev].slice(0, 8)),
    [],
  );

  const updateLocation = (id, patch) =>
    setLocations((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    );

  function enterLocation(id, powerAtArrival) {
    const loc = locations.find((l) => l.id === id);
    if (
      !loc ||
      loc.tuned ||
      !loc.characters.some((c) => c.role === "enemy" && c.alive)
    )
      return;
    const { updatedLocation, newRecords } = tuneLocation(loc, powerAtArrival);
    setLocations((prev) =>
      prev.map((l) => (l.id === id ? updatedLocation : l)),
    );
    if (newRecords.length) {
      setGaRecords((r) => [...r, ...newRecords]);
      setSelectedGaId((sel) => sel ?? newRecords[0].characterId);
    }
  }

  function move(id) {
    if (gameOver || !current.connections.includes(id)) return;
    // Movement lock: can't leave a location while an enemy here is still alive.
    if (hasLiveEnemy) {
      pushLog(
        "An enemy blocks your way out — defeat them before you can move on.",
      );
      return;
    }
    setCurrentId(id);
    setVisited((prev) => new Set(prev).add(id));
    setAstarResult(null);
    setSurvivalResults([]);
    pushLog(`You travel to ${locations.find((l) => l.id === id).name}.`);
    enterLocation(id, player.power);
  }

  function fight(charId) {
    if (gameOver) return;
    const target = current.characters.find((c) => c.id === charId);
    if (!target || !target.alive) return;

    // your blow — scales with power, a little RNG, softened by their strength
    const playerDamage = Math.max(
      3,
      Math.round(player.power * 0.35 + rand(0, 14) - target.strength * 0.1),
    );
    const targetHealth = Math.max(0, target.health - playerDamage);
    const defeated = targetHealth <= 0;

    updateLocation(current.id, {
      characters: current.characters.map((c) =>
        c.id === charId ? { ...c, health: targetHealth, alive: !defeated } : c,
      ),
    });

    if (defeated) {
      setPlayer((p) => ({ ...p, power: p.power + 2 }));
      pushLog(
        `You hit ${target.name} for ${playerDamage} damage, defeating them! (+2 power)`,
      );
      if (current.id === 7) {
        setGameOver("win");
        pushLog("The Black Castle falls silent. You have won.");
      }
      return;
    }

    // they hit back — scaled by the location's danger, not just their strength
    const enemyDamage = Math.max(
      2,
      Math.round(
        target.strength * 0.25 +
          current.danger * 4 +
          rand(0, 10) -
          player.power * 0.05,
      ),
    );
    const newHealth = Math.max(0, player.health - enemyDamage);
    setPlayer((p) => ({ ...p, health: newHealth }));
    pushLog(
      `You hit ${target.name} for ${playerDamage} damage. They strike back for ${enemyDamage} (danger ${current.danger} adds to their hit).`,
    );
    if (newHealth <= 0) {
      setGameOver("lose");
      pushLog("You collapse. Your journey ends here.");
    }
  }

  function talk(charId) {
    if (gameOver) return;
    const target = current.characters.find((c) => c.id === charId);
    if (target) pushLog(`${target.name}: ${pick(TALK_LINES[target.role])}`);
  }

  function rescue(charId) {
    if (gameOver) return;
    const target = current.characters.find((c) => c.id === charId);
    if (!target || target.rescued) return;
    // Guard against rescuing while a live enemy is still in this location.
    if (hasLiveEnemy) {
      pushLog("An enemy still lurks here — defeat them first.");
      return;
    }
    updateLocation(current.id, {
      characters: current.characters.map((c) =>
        c.id === charId ? { ...c, rescued: true } : c,
      ),
    });
    setPlayer((p) => ({ ...p, power: p.power + 5 }));
    pushLog(`You free ${target.name}. They pledge their aid. (+5 power)`);
  }

  function take(itemId) {
    if (gameOver) return;
    const item = current.objects.find((o) => o.id === itemId);
    if (!item || item.taken) return;
    updateLocation(current.id, {
      objects: current.objects.map((o) =>
        o.id === itemId ? { ...o, taken: true } : o,
      ),
    });
    setPlayer((p) => ({ ...p, inventory: [...p.inventory, item] }));
    pushLog(`You take the ${item.name}.`);
  }

  function useItem(itemId) {
    if (gameOver) return;
    const item = player.inventory.find((i) => i.id === itemId);
    if (!item || !item.usable) return;
    if (item.kind === "potion_heal") {
      setPlayer((p) => ({
        ...p,
        health: Math.min(p.maxHealth, p.health + item.healamount),
        inventory: p.inventory.filter((i) => i.id !== itemId),
      }));
      pushLog(`You drink the ${item.name}. (+${item.healamount} HP)`);
    } else {
      setPlayer((p) => ({
        ...p,
        power: p.power + item.addpower,
        inventory: p.inventory.filter((i) => i.id !== itemId),
      }));
      pushLog(`You use the ${item.name}. (+${item.addpower} power)`);
    }
  }

  // Healing system: the only full restore in the game. Keeps you from
  // being permanently punished for damage taken many fights ago.
  function restAtVillage() {
    if (gameOver || current.id !== 0 || player.health >= player.maxHealth)
      return;
    setPlayer((p) => ({ ...p, health: p.maxHealth }));
    pushLog("You rest at the Village Outskirts. Health fully restored.");
  }

  function findSafestPath() {
    const result = computeAStar(currentId, 7, locations);
    setAstarResult(result);
    if (result) {
      const names = result.path.map(
        (id) => locations.find((l) => l.id === id).name,
      );
      pushLog(
        `A* route to the Castle: ${names.join(" \u2192 ")} (cost ${result.cost.toFixed(1)}).`,
      );
    } else {
      pushLog("A* found no path to the Castle.");
    }
  }

  function startGame() {
    const w = generateWorld(winRateTarget / 100);
    setLocations(w.locations);
    setGaRecords([]);
    setSelectedGaId(null);
    setCurrentId(0);
    setPlayer({ health: 100, maxHealth: 100, power: 30, inventory: [] });
    setLog([
      "You arrive at the Village Outskirts. The road east leads into the unknown.",
    ]);
    setVisited(new Set([0]));
    setGameOver(null);
    setAstarResult(null);
    setGaModalCharId(null);
    setGameStarted(true);
  }

  // Restart keeps whatever win-rate this run was using — no need to
  // re-pick it every time you die.
  function restart() {
    startGame();
  }

  // Back to the slider screen to pick a different win-rate for the next run.
  function returnToSettings() {
    setGameStarted(false);
  }

  const healthPct = Math.round((player.health / player.maxHealth) * 100);
  const pathIds = astarResult ? astarResult.path : [];
  const selectedGa =
    gaRecords.find((r) => r.characterId === selectedGaId) || gaRecords[0];
  const chartData = selectedGa
    ? selectedGa.history.map((fit, i) => ({
        gen: i + 1,
        fitness: Number(fit.toFixed(3)),
      }))
    : [];

  const gaModalRecord =
    gaModalCharId !== null
      ? gaRecords.find((r) => r.characterId === gaModalCharId)
      : null;
  const gaModalGen = gaModalRecord
    ? gaModalRecord.generationRecords[gaModalGenIndex]
    : null;

  if (!gameStarted) {
    return (
      <div
        className="min-h-screen w-full flex items-center justify-center p-6"
        style={{
          background: "#F2EFE9",
          color: "#1A1A1A",
          fontFamily: "'Arial Black', Helvetica, sans-serif",
        }}
      >
        <div
          className="w-full max-w-md border-2 p-6"
          style={{ borderColor: "#1A1A1A", background: "#D8CFB8" }}
        >
          <h1
            className="tracking-tight mb-2"
            style={{
              fontSize: "clamp(1.6rem,4vw,2.4rem)",
              letterSpacing: "-0.02em",
            }}
          >
            THE BLACK ROAD
          </h1>
          <p className="font-sans text-sm mb-6" style={{ opacity: 0.75 }}>
            Before you set out, decide how hard the road should be. A Genetic
            Algorithm evolves every enemy's strength, live, to hit this win-rate
            against your current power.
          </p>

          <p className="font-sans text-xs uppercase tracking-widest mb-2 flex items-center gap-1">
            <Dna size={12} /> Target Win-Rate
          </p>
          <div className="flex items-center gap-3 mb-1">
            <input
              type="range"
              min="10"
              max="95"
              step="5"
              value={winRateTarget}
              onChange={(e) => setWinRateTarget(Number(e.target.value))}
              className="flex-1"
            />
            <span
              className="font-sans text-sm border-2 px-2 py-1"
              style={{
                borderColor: "#1A1A1A",
                minWidth: 52,
                textAlign: "center",
              }}
            >
              {winRateTarget}%
            </span>
          </div>
          <p className="font-sans text-xs mb-6" style={{ opacity: 0.6 }}>
            The GA will evolve every regular enemy's strength so your simulated
            chance to beat them is close to {winRateTarget}%. The Black Castle
            boss is kept a little tougher on purpose, around{" "}
            {Math.max(10, winRateTarget - 15)}%.
          </p>

          <button
            onClick={startGame}
            className="w-full border-2 px-3 py-3 text-sm font-sans uppercase tracking-widest hover:bg-black hover:text-white transition-colors"
            style={{ borderColor: "#1A1A1A" }}
          >
            Start Journey
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full relative"
      style={{
        background: "#F2EFE9",
        color: "#1A1A1A",
        fontFamily: "'Arial Black', Helvetica, sans-serif",
      }}
    >
      <div
        className="pointer-events-none fixed inset-0 z-50"
        style={{
          opacity: 0.05,
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      <div
        className="border-b-2 px-6 py-4 flex items-center justify-between flex-wrap gap-2"
        style={{ borderColor: "#1A1A1A" }}
      >
        <div>
          <h1
            className="tracking-tight"
            style={{
              fontSize: "clamp(1.8rem,4vw,3rem)",
              letterSpacing: "-0.02em",
            }}
          >
            THE BLACK ROAD
          </h1>
          <p
            className="font-sans text-xs uppercase tracking-widest"
            style={{ opacity: 0.55 }}
          >
            Target win-rate this run: {winRateTarget}%
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAiPanel((s) => !s)}
            className="flex items-center gap-2 border-2 px-3 py-2 text-xs font-sans tracking-wide uppercase hover:bg-black hover:text-white transition-colors"
            style={{ borderColor: "#1A1A1A" }}
          >
            <Dna size={14} /> AI Systems{" "}
            {showAiPanel ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
          <button
            onClick={returnToSettings}
            className="flex items-center gap-2 border-2 px-3 py-2 text-xs font-sans tracking-wide uppercase hover:bg-black hover:text-white transition-colors"
            style={{ borderColor: "#1A1A1A" }}
          >
            <Percent size={14} /> Change Win-Rate
          </button>
          <button
            onClick={restart}
            className="flex items-center gap-2 border-2 px-3 py-2 text-xs font-sans tracking-wide uppercase hover:bg-black hover:text-white transition-colors"
            style={{ borderColor: "#1A1A1A" }}
          >
            <RotateCcw size={14} /> Restart
          </button>
        </div>
      </div>

      {showAiPanel && (
        <div
          className="border-b-2 px-6 py-4"
          style={{ borderColor: "#1A1A1A", background: "#D8CFB8" }}
        >
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <p className="font-sans text-xs uppercase tracking-widest mb-2 flex items-center gap-1">
                <Route size={12} /> A* Search
              </p>
              <p className="font-sans text-sm mb-2" style={{ opacity: 0.8 }}>
                Finds the lowest-cost route to the Black Castle. Edge cost = 1 +
                danger&times;3 + (live enemy strength in that
                location)&times;0.15 &mdash; a location with a strong enemy
                standing in it now costs more than an empty one, even if its
                terrain danger is low. Heuristic = straight-line distance to the
                goal, scaled down to stay admissible.
              </p>
              <button
                onClick={findSafestPath}
                className="border-2 px-3 py-2 text-xs font-sans uppercase hover:bg-black hover:text-white"
                style={{ borderColor: "#1A1A1A" }}
              >
                Find Safest Path From Here
              </button>
              {astarResult && (
                <p className="font-sans text-xs mt-2">
                  Path:{" "}
                  {astarResult.path
                    .map((id) => locations.find((l) => l.id === id).name)
                    .join(" \u2192 ")}{" "}
                  &mdash; total cost {astarResult.cost.toFixed(1)}
                </p>
              )}
            </div>
            <div>
              <p className="font-sans text-xs uppercase tracking-widest mb-2 flex items-center gap-1">
                <Dna size={12} /> Genetic Algorithm
              </p>
              <p className="font-sans text-sm mb-2" style={{ opacity: 0.8 }}>
                Every enemy's strength is evolved live, the moment you first
                enter their location, using your <em>actual current power</em>{" "}
                at that moment ({gaRecords.length} enemies tuned so far this
                run). Tournament selection, blend crossover, random mutation.
                Fitness rewards a strength whose simulated win-rate against your
                power matches a target difficulty for that location's depth.
              </p>
              {gaRecords.length === 0 && (
                <p className="font-sans text-xs" style={{ opacity: 0.6 }}>
                  No enemies tuned yet &mdash; move to a location with one to
                  see it evolve.
                </p>
              )}
              {gaRecords.length > 0 && (
                <select
                  value={selectedGaId}
                  onChange={(e) => setSelectedGaId(Number(e.target.value))}
                  className="border-2 px-2 py-1 text-xs font-sans mb-2 w-full bg-transparent"
                  style={{ borderColor: "#1A1A1A" }}
                >
                  {gaRecords.map((r) => (
                    <option key={r.characterId} value={r.characterId}>
                      {r.isBoss ? "\u2605 " : ""}
                      {r.name} &mdash; {r.locationName}
                    </option>
                  ))}
                </select>
              )}
              {selectedGa && (
                <>
                  <div style={{ width: "100%", height: 140 }}>
                    <ResponsiveContainer>
                      <LineChart data={chartData}>
                        <CartesianGrid stroke="#1A1A1A" strokeOpacity={0.15} />
                        <XAxis
                          dataKey="gen"
                          tick={{ fontSize: 10 }}
                          label={{
                            value: "generation",
                            position: "insideBottom",
                            offset: -2,
                            fontSize: 10,
                          }}
                        />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="fitness"
                          stroke="#E4402C"
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <p
                    className="font-sans text-xs mt-1"
                    style={{ opacity: 0.7 }}
                  >
                    Population {selectedGa.popSize}, {selectedGa.generations}{" "}
                    generations &mdash; target{" "}
                    {Math.round(selectedGa.target * 100)}% player win chance
                    &mdash; converged strength: {selectedGa.strength}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {gameOver && (
        <div
          className="border-b-2 px-6 py-4 text-center"
          style={{
            borderColor: "#1A1A1A",
            background: gameOver === "win" ? "#2B3A8F" : "#E4402C",
            color: "#F2EFE9",
          }}
        >
          <p className="font-sans text-sm uppercase tracking-widest mb-1">
            {gameOver === "win" ? "Victory" : "Game Over"}
          </p>
          <p style={{ fontSize: "1.4rem" }}>
            {gameOver === "win"
              ? "You have conquered the Black Castle."
              : "Your journey ends in darkness."}
          </p>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-0">
        <div
          className="md:col-span-2 border-r-2 p-4"
          style={{ borderColor: "#1A1A1A" }}
        >
          <p
            className="font-sans text-xs uppercase tracking-widest mb-2"
            style={{ opacity: 0.6 }}
          >
            Map
          </p>
          <svg viewBox="0 0 640 550" className="w-full h-auto">
            {EDGES.map(([a, b], i) => {
              const la = LOCATION_DEFS.find((l) => l.id === a);
              const lb = LOCATION_DEFS.find((l) => l.id === b);
              return (
                <line
                  key={i}
                  x1={la.x}
                  y1={la.y}
                  x2={lb.x}
                  y2={lb.y}
                  stroke="#1A1A1A"
                  strokeWidth="1.5"
                  opacity="0.35"
                />
              );
            })}
            {pathIds.length > 1 &&
              pathIds.slice(0, -1).map((id, i) => {
                const a = POS_BY_ID[id];
                const b = POS_BY_ID[pathIds[i + 1]];
                return (
                  <line
                    key={`p${i}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="#2B3A8F"
                    strokeWidth="4"
                    strokeDasharray="6 4"
                  />
                );
              })}
            {LOCATION_DEFS.map((def) => {
              const isCurrent = def.id === currentId;
              const isVisited = visited.has(def.id);
              // Adjacent nodes are only actually reachable if there's no live
              // enemy holding the current location — movement is locked otherwise.
              const isReachable =
                current.connections.includes(def.id) && !hasLiveEnemy;
              const isLockedNeighbor =
                current.connections.includes(def.id) && hasLiveEnemy;
              const loc = locations.find((l) => l.id === def.id);
              const hasEnemyHere = loc.characters.some(
                (c) => c.role === "enemy" && c.alive,
              );
              return (
                <g
                  key={def.id}
                  onClick={() => move(def.id)}
                  style={{ cursor: isReachable ? "pointer" : "default" }}
                >
                  <circle
                    cx={def.x}
                    cy={def.y}
                    r={isCurrent ? 16 : 11}
                    fill={
                      isCurrent ? "#E4402C" : isVisited ? "#1A1A1A" : "#D8CFB8"
                    }
                    stroke="#1A1A1A"
                    strokeWidth={isReachable && !isCurrent ? 2 : 1}
                    opacity={isLockedNeighbor ? 0.35 : 1}
                  />
                  {hasEnemyHere && def.id !== currentId && (
                    <text
                      x={def.x}
                      y={def.y + 4}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#F2EFE9"
                    >
                      !
                    </text>
                  )}
                  {isLockedNeighbor && (
                    <text
                      x={def.x}
                      y={def.y + 4}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#1A1A1A"
                    >
                      &#128274;
                    </text>
                  )}
                  <text
                    x={def.x}
                    y={def.y - 20}
                    textAnchor="middle"
                    fontSize="9"
                    fontFamily="Arial"
                    letterSpacing="0.05em"
                    fill="#1A1A1A"
                    opacity={isLockedNeighbor ? 0.4 : 1}
                  >
                    {def.name}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="font-sans text-xs mt-2" style={{ opacity: 0.6 }}>
            {hasLiveEnemy
              ? "\u{1F512} Movement locked \u2014 defeat the enemy at your location before traveling."
              : "Click a connected node to travel. Dashed blue line = A* suggested route (recalculates against live enemy strength, not just terrain)."}
          </p>

          <div
            className="mt-6 border-t-2 pt-3"
            style={{ borderColor: "#1A1A1A" }}
          >
            <p
              className="font-sans text-xs uppercase tracking-widest mb-2 flex items-center gap-1"
              style={{ opacity: 0.6 }}
            >
              <ScrollText size={12} /> Log
            </p>
            <div
              className="font-sans text-sm space-y-1"
              style={{ maxHeight: 140, overflowY: "auto" }}
            >
              {log.map((entry, i) => (
                <p key={i} style={{ opacity: i === 0 ? 1 : 0.55 }}>
                  {entry}
                </p>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4">
          <div className="border-2 p-3 mb-4" style={{ borderColor: "#1A1A1A" }}>
            <p
              className="font-sans text-xs uppercase tracking-widest mb-2"
              style={{ opacity: 0.6 }}
            >
              Player
            </p>
            <div className="flex items-center gap-2 mb-1">
              <Heart size={14} />
              <div
                className="flex-1 h-3 border"
                style={{ borderColor: "#1A1A1A" }}
              >
                <div
                  className="h-full"
                  style={{
                    width: `${healthPct}%`,
                    background: healthPct > 30 ? "#2B3A8F" : "#E4402C",
                  }}
                />
              </div>
              <span className="font-sans text-xs">
                {player.health}/{player.maxHealth}
              </span>
            </div>
            <div className="flex items-center gap-2 font-sans text-sm">
              <Zap size={14} /> Power: {player.power}
            </div>
          </div>

          <div className="border-2 p-3 mb-4" style={{ borderColor: "#1A1A1A" }}>
            <p
              className="font-sans text-xs uppercase tracking-widest mb-1 flex items-center gap-1"
              style={{ opacity: 0.6 }}
            >
              <MapPin size={12} /> Location
            </p>
            <p className="mb-1" style={{ fontSize: "1.1rem" }}>
              {current.name}
            </p>
            <p className="font-sans text-sm mb-1" style={{ opacity: 0.75 }}>
              {current.desc}
            </p>
            <p className="font-sans text-xs uppercase" style={{ opacity: 0.6 }}>
              Danger: {"\u2620".repeat(current.danger) || "none"}
            </p>
            {hasLiveEnemy && (
              <p
                className="font-sans text-xs mt-1"
                style={{ color: "#E4402C" }}
              >
                &#128274; Locked here until the enemy is defeated.
              </p>
            )}
            {current.id === 0 && (
              <button
                onClick={restAtVillage}
                disabled={player.health >= player.maxHealth}
                className="mt-2 flex items-center gap-1 border-2 px-2 py-1 text-xs font-sans uppercase hover:bg-black hover:text-white disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-inherit"
                style={{ borderColor: "#1A1A1A" }}
              >
                <Heart size={11} /> Rest &amp; Heal
              </button>
            )}
          </div>

          <div className="border-2 p-3 mb-4" style={{ borderColor: "#1A1A1A" }}>
            <p
              className="font-sans text-xs uppercase tracking-widest mb-2"
              style={{ opacity: 0.6 }}
            >
              Characters
            </p>
            {hasLiveEnemy &&
              current.characters.some((c) => c.rescuable && !c.rescued) && (
                <p
                  className="font-sans text-xs mb-2"
                  style={{ color: "#E4402C" }}
                >
                  &#9888; An enemy still lurks here &mdash; defeat them before
                  attempting a rescue.
                </p>
              )}
            {current.characters.length === 0 && (
              <p className="font-sans text-sm" style={{ opacity: 0.5 }}>
                No one here.
              </p>
            )}
            {current.characters.map((c) => {
              const estMin = Math.max(
                2,
                Math.round(
                  c.strength * 0.25 +
                    current.danger * 4 +
                    0 -
                    player.power * 0.05,
                ),
              );
              const estMax = Math.max(
                2,
                Math.round(
                  c.strength * 0.25 +
                    current.danger * 4 +
                    10 -
                    player.power * 0.05,
                ),
              );
              const gaRecord = gaRecords.find((r) => r.characterId === c.id);
              return (
                <div
                  key={c.id}
                  className="mb-2 pb-2 border-b"
                  style={{ borderColor: "#D8CFB8" }}
                >
                  <p className="font-sans text-sm flex items-center gap-1">
                    {!c.alive && <Skull size={12} />}{" "}
                    {gaRecord ? (
                      <button
                        onClick={() => {
                          setGaModalCharId(c.id);
                          setGaModalGenIndex(
                            gaRecord.generationRecords.length - 1,
                          );
                        }}
                        className="hover:opacity-60"
                        style={{
                          textDecoration: "underline",
                          textDecorationStyle: "dotted",
                          textUnderlineOffset: "3px",
                        }}
                        title="See how the Genetic Algorithm chose this enemy's strength"
                      >
                        {c.name}
                      </button>
                    ) : (
                      c.name
                    )}{" "}
                    <span style={{ opacity: 0.5 }}>
                      ({c.role}
                      {c.rescued ? ", rescued" : ""})
                    </span>
                    {gaRecord && <Dna size={11} style={{ opacity: 0.5 }} />}
                  </p>
                  {c.alive && c.fightable && (
                    <div className="flex items-center gap-2 mt-1">
                      <div
                        className="flex-1 h-2 border"
                        style={{ borderColor: "#1A1A1A" }}
                      >
                        <div
                          className="h-full"
                          style={{
                            width: `${Math.round((c.health / c.maxHealth) * 100)}%`,
                            background: "#E4402C",
                          }}
                        />
                      </div>
                      <span
                        className="font-sans text-xs"
                        style={{ opacity: 0.6 }}
                      >
                        HP {c.health}/{c.maxHealth} &middot; str {c.strength}{" "}
                        &middot; hits for ~{estMin}-{estMax} (danger{" "}
                        {current.danger})
                      </span>
                    </div>
                  )}
                  {c.alive && (
                    <div className="flex gap-2 mt-1">
                      {c.fightable && (
                        <button
                          onClick={() => fight(c.id)}
                          className="flex items-center gap-1 border px-2 py-1 text-xs font-sans hover:bg-black hover:text-white"
                          style={{ borderColor: "#1A1A1A" }}
                        >
                          <Sword size={11} /> Fight
                        </button>
                      )}
                      {c.talkable && (
                        <button
                          onClick={() => talk(c.id)}
                          className="flex items-center gap-1 border px-2 py-1 text-xs font-sans hover:bg-black hover:text-white"
                          style={{ borderColor: "#1A1A1A" }}
                        >
                          <MessageCircle size={11} /> Talk
                        </button>
                      )}
                      {c.rescuable &&
                        !c.rescued &&
                        (hasLiveEnemy ? (
                          <button
                            disabled
                            title="An enemy still lurks here — defeat them first"
                            className="flex items-center gap-1 border px-2 py-1 text-xs font-sans opacity-40 cursor-not-allowed"
                            style={{ borderColor: "#1A1A1A" }}
                          >
                            <HandHeart size={11} /> Rescue
                          </button>
                        ) : (
                          <button
                            onClick={() => rescue(c.id)}
                            className="flex items-center gap-1 border px-2 py-1 text-xs font-sans hover:bg-black hover:text-white"
                            style={{ borderColor: "#1A1A1A" }}
                          >
                            <HandHeart size={11} /> Rescue
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-2 p-3 mb-4" style={{ borderColor: "#1A1A1A" }}>
            <p
              className="font-sans text-xs uppercase tracking-widest mb-2"
              style={{ opacity: 0.6 }}
            >
              Objects
            </p>
            {current.objects.filter((o) => !o.taken).length === 0 && (
              <p className="font-sans text-sm" style={{ opacity: 0.5 }}>
                Nothing here.
              </p>
            )}
            {current.objects
              .filter((o) => !o.taken)
              .map((o) => (
                <div
                  key={o.id}
                  className="mb-2 flex items-center justify-between"
                >
                  <p className="font-sans text-sm">
                    {o.name}{" "}
                    {o.kind === "potion_heal" && (
                      <span style={{ opacity: 0.5 }}>(+{o.healamount} HP)</span>
                    )}
                    {o.usable && o.kind !== "potion_heal" && (
                      <span style={{ opacity: 0.5 }}>
                        (+{o.addpower} power)
                      </span>
                    )}
                  </p>
                  <button
                    onClick={() => take(o.id)}
                    className="border px-2 py-1 text-xs font-sans hover:bg-black hover:text-white"
                    style={{ borderColor: "#1A1A1A" }}
                  >
                    Take
                  </button>
                </div>
              ))}
          </div>

          <div className="border-2 p-3" style={{ borderColor: "#1A1A1A" }}>
            <p
              className="font-sans text-xs uppercase tracking-widest mb-2 flex items-center gap-1"
              style={{ opacity: 0.6 }}
            >
              <Package size={12} /> Inventory
            </p>
            {player.inventory.length === 0 && (
              <p className="font-sans text-sm" style={{ opacity: 0.5 }}>
                Empty.
              </p>
            )}
            {player.inventory.map((i) => (
              <div
                key={i.id}
                className="mb-2 flex items-center justify-between"
              >
                <p className="font-sans text-sm">
                  {i.name}{" "}
                  {i.kind === "potion_heal" && (
                    <span style={{ opacity: 0.5 }}>(+{i.healamount} HP)</span>
                  )}
                  {i.usable && i.kind !== "potion_heal" && (
                    <span style={{ opacity: 0.5 }}>(+{i.addpower} power)</span>
                  )}
                </p>
                {i.usable && (
                  <button
                    onClick={() => useItem(i.id)}
                    className="border px-2 py-1 text-xs font-sans hover:bg-black hover:text-white"
                    style={{ borderColor: "#1A1A1A" }}
                  >
                    {i.kind === "potion_heal" ? "Drink" : "Use"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {gaModalRecord && gaModalGen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ background: "rgba(26,26,26,0.75)" }}
          onClick={() => setGaModalCharId(null)}
        >
          <div
            className="w-full max-w-2xl border-2 max-h-[85vh] overflow-y-auto"
            style={{
              borderColor: "#1A1A1A",
              background: "#F2EFE9",
              color: "#1A1A1A",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="border-b-2 px-5 py-4 flex items-start justify-between"
              style={{ borderColor: "#1A1A1A", background: "#D8CFB8" }}
            >
              <div>
                <p
                  className="font-sans text-xs uppercase tracking-widest mb-1 flex items-center gap-1"
                  style={{ opacity: 0.6 }}
                >
                  <Dna size={12} /> Genetic Algorithm &mdash; How This Enemy Was
                  Chosen
                </p>
                <p style={{ fontSize: "1.3rem" }}>{gaModalRecord.name}</p>
                <p className="font-sans text-xs" style={{ opacity: 0.7 }}>
                  {gaModalRecord.locationName}
                  {gaModalRecord.isBoss ? " · Final Boss" : ""}
                </p>
              </div>
              <button
                onClick={() => setGaModalCharId(null)}
                className="border-2 px-2 py-1 text-xs font-sans hover:bg-black hover:text-white"
                style={{ borderColor: "#1A1A1A" }}
              >
                Close
              </button>
            </div>

            <div className="px-5 py-4">
              <div className="grid grid-cols-3 gap-2 mb-4 font-sans text-xs">
                <div
                  className="border-2 p-2"
                  style={{ borderColor: "#1A1A1A" }}
                >
                  <p
                    style={{ opacity: 0.6 }}
                    className="uppercase tracking-widest mb-1"
                  >
                    Target win-rate
                  </p>
                  <p style={{ fontSize: "1.1rem" }}>
                    {Math.round(gaModalRecord.target * 100)}%
                  </p>
                </div>
                <div
                  className="border-2 p-2"
                  style={{ borderColor: "#1A1A1A" }}
                >
                  <p
                    style={{ opacity: 0.6 }}
                    className="uppercase tracking-widest mb-1"
                  >
                    Chosen strength
                  </p>
                  <p style={{ fontSize: "1.1rem" }}>{gaModalRecord.strength}</p>
                </div>
                <div
                  className="border-2 p-2"
                  style={{ borderColor: "#1A1A1A" }}
                >
                  <p
                    style={{ opacity: 0.6 }}
                    className="uppercase tracking-widest mb-1"
                  >
                    Achieved win-rate
                  </p>
                  <p style={{ fontSize: "1.1rem" }}>
                    {Math.round(gaModalRecord.winProb * 100)}%
                  </p>
                </div>
              </div>

              <p className="font-sans text-sm mb-3" style={{ opacity: 0.8 }}>
                Each generation is a population of {gaModalRecord.popSize}{" "}
                candidate strengths. Every candidate is simulated against your
                power many times; the ones whose simulated win-rate lands
                closest to the {Math.round(gaModalRecord.target * 100)}% target
                survive to breed the next generation (tournament selection,
                blended crossover, occasional mutation).
              </p>

              <div
                className="flex items-center justify-between mb-2 border-2 p-2"
                style={{ borderColor: "#1A1A1A" }}
              >
                <button
                  onClick={() => setGaModalGenIndex((i) => Math.max(0, i - 1))}
                  disabled={gaModalGenIndex === 0}
                  className="border-2 px-2 py-1 text-xs font-sans hover:bg-black hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-inherit"
                  style={{ borderColor: "#1A1A1A" }}
                >
                  &larr; Prev
                </button>
                <p className="font-sans text-xs uppercase tracking-widest">
                  {gaModalGen.label}{" "}
                  <span style={{ opacity: 0.5 }}>
                    ({gaModalGenIndex + 1} /{" "}
                    {gaModalRecord.generationRecords.length})
                  </span>
                </p>
                <button
                  onClick={() =>
                    setGaModalGenIndex((i) =>
                      Math.min(
                        gaModalRecord.generationRecords.length - 1,
                        i + 1,
                      ),
                    )
                  }
                  disabled={
                    gaModalGenIndex ===
                    gaModalRecord.generationRecords.length - 1
                  }
                  className="border-2 px-2 py-1 text-xs font-sans hover:bg-black hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-inherit"
                  style={{ borderColor: "#1A1A1A" }}
                >
                  Next &rarr;
                </button>
              </div>

              {gaModalGen.isFinal && (
                <p
                  className="font-sans text-xs mb-2 px-2 py-1"
                  style={{ background: "#2B3A8F", color: "#F2EFE9" }}
                >
                  This is the population the final strength was picked from
                  &mdash; the top row is what actually walked into the game.
                </p>
              )}

              <div
                className="font-sans text-xs mb-4"
                style={{ maxHeight: 260, overflowY: "auto" }}
              >
                <div
                  className="grid grid-cols-4 gap-2 py-1 border-b-2 uppercase tracking-widest"
                  style={{ borderColor: "#1A1A1A", opacity: 0.6 }}
                >
                  <span>Rank</span>
                  <span>Strength</span>
                  <span>Win% vs you</span>
                  <span>Fitness</span>
                </div>
                {gaModalGen.candidates.map((cand, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-4 gap-2 py-1 border-b"
                    style={{
                      borderColor: "#D8CFB8",
                      background: i === 0 ? "#E4402C22" : "transparent",
                      fontWeight: i === 0 ? "bold" : "normal",
                    }}
                  >
                    <span>
                      {i === 0
                        ? gaModalGen.isFinal
                          ? "\u2605 selected"
                          : "best"
                        : i + 1}
                    </span>
                    <span>{cand.strength}</span>
                    <span>{Math.round(cand.winProb * 100)}%</span>
                    <span>{cand.fitness.toFixed(3)}</span>
                  </div>
                ))}
              </div>

              <div style={{ width: "100%", height: 120 }}>
                <ResponsiveContainer>
                  <LineChart
                    data={gaModalRecord.generationRecords.map((g) => ({
                      gen: g.gen,
                      best: Number(g.candidates[0].fitness.toFixed(3)),
                    }))}
                  >
                    <CartesianGrid stroke="#1A1A1A" strokeOpacity={0.15} />
                    <XAxis dataKey="gen" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="best"
                      stroke="#2B3A8F"
                      strokeWidth={2}
                      dot={{ r: gaModalGenIndex >= 0 ? 2 : 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="font-sans text-xs mt-1" style={{ opacity: 0.6 }}>
                Best fitness (0 = perfect match to target) across all{" "}
                {gaModalRecord.generationRecords.length} rounds. Fitness
                converges toward 0 as the population gets closer to your{" "}
                {Math.round(gaModalRecord.target * 100)}% target.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
