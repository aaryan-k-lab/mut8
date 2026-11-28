# MUT8: Survival of the Weirdest

A single-player 3D evolutionary survival game, packaged as a Chrome (MV3) extension with a
popup, a side panel, and a full-tab mode. Built with React, TypeScript, Three.js, React Three
Fiber, Drei, postprocessing, Zustand and Tailwind CSS. No external assets: every model, texture,
sound and icon is procedural.

## Run it

```bash
npm install
npm run dev        # play in the browser at http://localhost:5173
npm run build      # production build into dist/
```

### Load as a Chrome extension
1. `npm run build`
2. Open `chrome://extensions`, enable **Developer mode**
3. **Load unpacked** and select the `dist/` folder
4. Click the toolbar icon (800×600 popup). From the menu you can open the **side panel** or a **full tab**
   (recommended for long sessions: the popup closes when it loses focus).

## How to play
| Action | Input |
| --- | --- |
| Move | W A S D / arrows (relative to camera) |
| Look | Click the world to capture the mouse, or drag |
| Bite | Left click / E / J (soft auto-aim) |
| Dash (brief invulnerability) | Space / Shift |
| Mutation ability | Q (Pulse, Acid spit, or Ink, depending on mutations) |
| Zoom / rotate | Mouse wheel / Z, C |
| Pause | Esc / P |

* **Engulf** anything under ~2/3 your size on contact; bite everything else.
* Biomass fills the evolution meter, and each level offers **3 mutations** biased by the DNA you've eaten.
  Slots: head, dorsal, limbs, tail, integument, and core. A new mutation replaces whatever is in its slot.
* **14 hidden synergies** trigger when specific pairs are combined.
* **Critical injuries** (a hit of 20%+ max HP, or dropping under 30% HP) sever a random mutation.
* **Death** ends the run. You keep discoveries, genome points, rank, achievements, and cosmetics.
* Epochs escalate every 80s and unlock new species. A **Leviathan** arrives every 4th epoch.
* The **Daily Challenge** uses the same seed and modifiers for every player on a given UTC day.

## Architecture
```
src/game/     pure TS simulation: sim.ts (player, AI, combat, spawning, hazards, weather),
              world.ts (procedural terrain), mutations / synergies / species / weather / daily
              data, stats.ts, achievements.ts, audio.ts (WebAudio synth), input.ts, fx.ts (event bus)
src/state/    meta.ts (persistent progression via chrome.storage / localStorage), session.ts
              (sim <-> UI bridge), leaderboard.ts (provider interface: local + remote-ready)
src/render/   R3F scene: procedural creature rig + 25 animated body parts, environment
              shaders (caustics, sway, acid), GPU particles, weather, camera, menus
src/ui/       HUD, overlays, Phylogeny Tree, Encyclopedia, Customize, Achievements, Records,
              Settings, Daily
```
The simulation never touches React. Renderers read entity objects every frame, and the HUD polls
a snapshot at 10 Hz, which keeps React re-renders minimal.

**Remote leaderboard:** set `VITE_LEADERBOARD_URL` at build time to an API exposing
`POST /scores` and `GET /scores?board=&limit=`. Entries carry a build tag and a signature,
which a server must re-validate.

`npm run icons` regenerates the extension icons.
