# Emberfall

<p><img src="./docs/stack/javascript.svg" alt="JavaScript" height="32"> <img src="./docs/stack/threedotjs.svg" alt="Three.js" height="32"> <img src="./docs/stack/webgl.svg" alt="WebGL 2" height="32"> <img src="./docs/stack/esbuild.svg" alt="esbuild" height="32"> <img src="./docs/stack/playwright.svg" alt="Playwright" height="32"></p>

Race a lava wave down a 3.24 km volcanic slope. Carve through the eruption, switch between mine tunnels and wingsuit routes, then jump the cliff before the wave catches you.

**[Play in your browser](https://surzo18.github.io/Emberfall/Emberfall.html)** · [Slovenský návod](README.sk.md) · [Earlier builds](releases/)

[![Emberfall launch screen with a helicopter over the erupting volcano](screenshots/launch.jpg)](https://surzo18.github.io/Emberfall/Emberfall.html)

## First descent

Open the game in a WebGL 2 browser. Choose **Spustiť zjazd** to race or **Tréning → Voľná jazda** to practise. The interface is in Slovak. For offline play, download [the standalone HTML](https://github.com/surzo18/Emberfall/raw/refs/heads/main/Emberfall.html) and open it in Chrome.

| Input | Action |
|---|---|
| A / D | Steer |
| W / S | Boost or brake |
| Enter / Space | Jump when the takeoff prompt appears |
| Left / Right | Spin |
| Up / Down | Flip |
| V | Switch camera stabilization |
| Esc / P | Pause or resume |

## Screens from the game

| Upper slope | Mine route |
|---|---|
| ![First-person descent on the volcano](screenshots/descent.jpg) | ![Glowing path through a mine](screenshots/mine.jpg) |
| **Burning forest** | **Coastal approach** |
| ![Jump ramp between trees](screenshots/forest.jpg) | ![The downhill route near the coast](screenshots/coast.jpg) |

## How it works

The simulation, visuals and input handling are separate modules. [Course logic](src/course.js) advances a run and resolves collisions. [Routes](src/routes.js) handles forks and flight. [World rendering](src/world.js) builds the scene with Three.js, while [the camera](src/motion.js) follows the rider.

[The build script](build.mjs) bundles the JavaScript, styles, fonts and third-party notices into a single HTML file. The game synthesizes audio with Web Audio and generates its models and textures at runtime.

## How to review a landing

1. Start with [the trick tests](test/freestyle.test.js). They cover the timing decisions behind a single button press.
2. Follow the [trick logic](src/freestyle.js) into the [course simulation](src/course.js), then look at the [camera](src/motion.js). The rider can finish a rotation while the camera settles back onto the slope.
3. Run the [browser ride](test/ride.mjs) to check a 360, a flip and a late input in Chrome. The [route pilot](test/pilot.js) also lets the [full run](test/browser.mjs) exercise different outcomes.

[Game checks](https://github.com/surzo18/Emberfall/actions/workflows/check.yml) runs the Node tests and builds the offline HTML on each pull request and push to main. Browser checks run locally.

## Development

Use Node.js 24, npm and Chrome with WebGL 2. Run these commands from the repository root.

```sh
npm ci
npm test
npm run build
npm run test:browser
```

The browser tests exercise the ride in Chrome and write local captures to `artifacts/`. The gallery above comes from these test runs. The [Slovak guide](README.sk.md) covers the controls, challenges and source layout in detail.
