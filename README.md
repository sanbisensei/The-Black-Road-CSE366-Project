# The Black Road

A text-and-map adventure game where enemy difficulty isn't hand-picked — it's **evolved live**
by a Genetic Algorithm to match a win-rate the player chooses, and route planning is powered by
**A\* search** re-scored against real, live threats on the map.

> Fight your way from the Village Outskirts to the Black Castle. Every enemy you meet had its
> strength decided, moments before you got there, by an algorithm racing simulated fights against
> your current power.

---

## What makes this an AI project

This isn't just a game with an "AI" label slapped on it — two real algorithms drive the core
mechanics, plus a simulation technique that keeps them honest:

| System | Algorithm | What it actually does |
|---|---|---|
| Route planning | **A\* Search** | Finds the lowest-danger path to the Black Castle. Edge cost = terrain danger + the strength of any live enemy currently standing there — not just static terrain values. |
| Difficulty scaling | **Genetic Algorithm** | The instant you meet an enemy, a population of candidate strengths evolves (tournament selection, blended crossover, random mutation) across several generations until one candidate's simulated win-rate against your *current* power matches a target you set before the game starts. |
| Honesty check | **Monte Carlo simulation** | A\* only sums cost — it can't see that survival probabilities multiply, or that HP carries over between fights. This replays entire routes hundreds of times with the real combat math to report an actual survival percentage, catching cases where the "cheapest" route isn't the safest one. |

Every enemy's difficulty is computed against **your power at the exact moment you meet them** —
not a value baked in when the world was generated — so difficulty always tracks how strong you've
actually grown over the run.

---

## Features

- 8-location map, procedurally populated with enemies, allies, prisoners, and items
- Turn-based combat with power/HP progression
- **Adjustable target win-rate** — set your own difficulty (10%–95%) on the start screen; every
  regular enemy's GA target is exactly that number, with the Black Castle boss kept a little
  tougher on purpose
- **"Show the algorithm's work" GA panel** — click any tuned enemy's name to open a breakdown of
  every generation the GA tried: full candidate population, each one's simulated win-rate and
  fitness, ending in an explicit "Final Selection" round showing exactly which candidate became
  the enemy you're facing
- A\* "suggested safest route" overlay on the map, recalculated against live enemy strength
- Rescue/talk/take/rest systems, inventory, and a run log

---

## Project structure

```
.
├── the_black_road_updated.jsx           # The playable game — React app
├── the_black_road_python_reference.ipynb# Read-only Python port of the game logic,
│                                         # heavily annotated for non-JS teammates
└── README.md
```

The `.jsx` file is the actual game (React + Recharts for the GA convergence chart + lucide-react
for icons). The `.ipynb` is **not meant to be played** — it's a 1-to-1 port of the algorithms
(no UI) with markdown explanations before every function, built so teammates who know Python but
not JavaScript can read and understand exactly how A\*, the GA, and the Monte Carlo check work,
without needing to run anything themselves (it ships with its outputs already executed and saved).

---

## Running the game

The `.jsx` file expects a React environment with these dependencies:

```bash
npm install react recharts lucide-react
```

Drop `the_black_road_updated.jsx` into a React project (e.g. Vite or Create React App) as a
component and render `<AdventureGame />`, or open it directly in a React-capable sandbox
(CodeSandbox, StackBlitz, Claude Artifacts, etc.).

## Reading the Python reference

```bash
pip install nbformat notebook
jupyter notebook the_black_road_python_reference.ipynb
```

Or just open it on GitHub / in any Jupyter-compatible viewer — every cell's output is already
saved, so it's readable top to bottom without execution.

---

## How the difficulty pipeline works, end to end

1. Player sets a target win-rate on the start screen (e.g. 50%).
2. World generates: map, danger ratings, and *placeholder* enemy strengths (thrown away later).
3. Player walks into a location with a live enemy for the first time.
4. The Genetic Algorithm runs immediately, using the player's power **right now**, evolving a
   population of candidate strengths across several generations until one lands close to the
   target win-rate.
5. That candidate becomes the enemy's real strength for the fight.
6. Optionally, the player asks A\* for a suggested route, or checks the Monte Carlo survival
   ranking for a second opinion on which route is *actually* safest to walk.

---

## Known limitations

- A\*'s route cost is based on live enemy strength at *already-visited or currently-observable*
  locations; enemies you haven't met yet still carry placeholder strength until the GA tunes them
  on arrival, so A\*'s cost estimate for unexplored nodes is approximate.
- A\* optimizes summed cost, not multiplied survival probability — use the Monte Carlo ranking
  for a route's real survival odds, especially on longer paths.

---

## Tech stack

- React (hooks-based, single component)
- Recharts (GA convergence chart)
- lucide-react (icons)
- Python 3 (algorithm reference port, no external dependencies beyond the standard library)

---

## License

*Add your license here (e.g. MIT).*
