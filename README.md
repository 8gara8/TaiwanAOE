# 夜市帝國 · Age of Night Markets

A lightweight, single-player **browser RTS**. Run a Taiwanese night market: gather
ingredients, build stalls, train an army of aunties and scooter gangsters, and
destroy the rival market's wholesale truck — before they smash yours.

Built with **Next.js 14 + TypeScript + HTML5 Canvas + Tailwind**. No backend, no
accounts, everything runs in the browser.

## Quickstart

```bash
npm install
npm run dev
```

Open http://localhost:3000 and hit **開戰 Start**.

## How to play

- **Left-click / drag** — select your units (box-select multiple).
- **Right-click** — order: move on empty ground, **gather** on a 🥬 supply node,
  **attack** on an enemy.
- Select a **vendor auntie** → **Build…** → click the map to place a building (a
  vendor walks over and constructs it).
- **🚚 Wholesale Truck** trains vendors and is your drop-off — **protect it**.
- **🕹️ Claw Arcade** trains fighters; **⛩️ Temple** sells global blessings;
  **🅿️ Scooter Parking** raises your pop cap; **🍢 Food Stall** earns NT$.
- **Win** by destroying the rival's truck. **Lose** if yours falls.
- `Esc` cancels · `H` toggles help.

## Resources

- 🥬 **Ingredients (食材)** — gathered by vendors; spent on everything.
- 💵 **NT$ (新台幣)** — earned passively by food stalls; spent on fighters/upgrades.
- 🛵 **Pop cap (機車格)** — raised by scooter parking; limits army size.

Watch out for the occasional 🌀 **Typhoon**, which pauses all stall income.

## Project layout

```
app/         Next routing, layout, fonts, global styles
components/  React UI chrome (HUD bars, build menu, modals, toasts)
game/        Framework-agnostic engine (sim loop, render, AI, input, events)
lib/         Browser utilities (localStorage best-time)
```

The simulation is a plain TypeScript `Game` class driven by `requestAnimationFrame`.
React only reads a lightweight HUD snapshot (~10 Hz) and issues commands — it never
drives the frame loop.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Local dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Lint |

## Deploy to Vercel (GitHub → Vercel)

1. Push this repo to GitHub.
2. In Vercel: **Add New Project → import the repo**. Framework auto-detects as
   **Next.js**. No environment variables needed.
3. **Deploy.** Every push to `main` ships a production deploy; PRs get preview URLs.

No `output: 'export'`, no GitHub Actions file — Vercel's native Git integration
handles CI/CD.
