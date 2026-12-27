# STRIKEZONE — Online First-Person PvP FPS

A browser-based multiplayer FPS prototype built with **JavaScript, Three.js, Node.js, Express and Socket.IO**. It is designed to be pushed to GitHub and deployed as a single web service on Render.

## Included

- First-person camera, mouse pointer-lock aiming, WASD movement, sprint and jump
- Hitscan assault rifle, magazine/reload loop, hit marker and weapon view model
- Team Deathmatch teams, shared score, kill feed, respawns and round timer
- Live multiplayer state over Socket.IO
- Procedurally-built industrial depot map with containers, warehouse, pipes, barrels, crates, rubble and light poles
- PBR-style materials, directional shadows, fog, ACES tone mapping and weapon lighting
- Render Blueprint (`render.yaml`) and health endpoint (`/health`)

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies Socket.IO to the local Node server on port 3000.

For a production-style local run:

```bash
npm run build
npm start
```

Then open `http://localhost:3000`.

## Deploy with GitHub + Render

1. Create a GitHub repository named `strikezone-fps`.
2. Upload/push the contents of this folder to the repository root.
3. In Render, choose **New + → Blueprint** and connect the GitHub repository.
4. Render reads `render.yaml`, installs dependencies, builds the client and starts the Node/Socket.IO server.
5. Open the generated `onrender.com` URL. Share it with friends to join the same match.

A single Render web service serves the static Vite build and hosts Socket.IO, so no separate frontend hosting or database is required for this prototype.

## Controls

| Action | Control |
|---|---|
| Move | W A S D |
| Aim | Mouse |
| Fire | Left mouse |
| Sprint | Shift |
| Jump | Space |
| Reload | R |
| Pause / release mouse | Esc |

Use a desktop browser with keyboard and mouse. The first click after deployment may be needed to lock the mouse.

## Important technical scope

This is an original browser FPS prototype inspired by broad arena-shooter conventions (team deathmatch, hitscan rifle, sprint, jump, reload, respawn and scoreboard). It does **not** use Call of Duty code, maps, models, sounds, branding or other proprietary assets.

The scene uses Three.js physically based materials, shadow maps, ACES tone mapping, fog and dynamic lighting. These techniques create a more grounded real-time look, but this is **not hardware ray tracing**. True path-traced visuals generally require a more specialized renderer and substantially more GPU budget.

The current multiplayer code is a playable foundation, not production-grade competitive netcode. It has basic server-side input bounds, fire-rate checks and hit-distance validation, but client movement and target selection still need stronger server authority, lag compensation, collision/occlusion validation, anti-cheat, matchmaking, persistent accounts, moderation and load testing before a public competitive launch. Render's free instances may sleep and can have cold-start delays.

## Next production milestones

- Move all player movement/physics and hit validation fully server-side
- Add proper collision capsules, cover occlusion and lag compensation
- Replace procedural geometry with licensed high-quality GLB environment/weapon/character assets
- Add animation rigging, footstep/weapon audio, recoil patterns, ADS, attachments and multiple weapons
- Add party/lobby flow, matchmaking, persistent stats and ranked progression
- Add dedicated game regions, monitoring and load testing
