# Crossy Stroad

An arcade browser game about walking through car-dependent suburbs.

**One pedestrian. Infinite traffic. Absolutely no sidewalks.**

## Play

```bash
npm install
npm run dev
```

Open the local URL Vite prints. Use WASD or arrow keys on desktop, or swipe / the on-screen pad on mobile.

## Modes

- **Endless Stroad** — hop forward through stroads, parking lots, highways, and missing sidewalks.
- **Take the Bus** — a choose-your-own-adventure trip to a job interview, with buses, walks you play yourself, and a last mile problem.
- **Daily Challenge** — three a day, one for each mode, with special rules. The map, errands and traffic are the same for everyone and on every retry, and all three change at midnight. The bus ones are eight separate stories, in `src/data/stories.js`.

Scores, achievements, settings, and progress are stored in `localStorage` on this device.
