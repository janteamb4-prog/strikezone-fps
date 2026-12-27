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


## Controls and gameplay update
- Movement uses client-side box collision against map structures, with server-side coarse movement validation.
- Right mouse button aims down sights; mouse wheel cycles primary, secondary, melee and grenade slots.
- Lobby loadout selection includes M4, AK-47, MP5, SCAR-H, M249, M1014 and M24, plus a pistol, knife and frag grenades.
- Weapon silhouettes are procedural Three.js models; opponent avatars use segmented humanoid meshes, uniforms, helmet, boots and a visible rifle.
- Bullet tracers and impact markers show the raycast impact; map geometry blocks shots. Incoming damage has a red vignette and direction notice.
- Settings include mouse sensitivity and editable keyboard event-code fields.

Note: This remains a prototype. Collision, server-authoritative hit validation, weapon balance, grenade simulation, animation, and anti-cheat need further production hardening. The current melee and grenade slots are visual/action placeholders rather than full damage systems.


## Multiplayer combat update (v0.3)
- Squad staging lobby: players join, ready up, and a 3-second shared countdown starts when at least two connected players are ready.
- Server-authoritative health, elimination, and 10-second respawn.
- Remote operator weapon visibility, replicated weapon selection, and basic run/idle limb animation.
- Crouch (C or Ctrl), sprint (Shift), slide (Shift while moving), right-click scope overlay, and grenade throw/explosion with area damage.
- Grenade key: G. Select the grenade using the mouse wheel before throwing.

This remains a browser FPS prototype. It uses simplified capsule-like operator models, approximate server hit validation, and a basic grenade trajectory/area-damage model; it is not production-grade competitive netcode or photorealistic animation. The shared lobby requires at least two players to start.


## Latest lobby and combat additions

- The first player to join becomes lobby host. If the host disconnects, host control transfers to the next connected player.
- The host can remove players who have not readied up while the lobby is waiting.
- The host can start the match once at least two players have joined; the server then marks the current roster ready and runs the shared countdown.
- Weapon fire broadcasts a shot event so other clients animate the remote weapon/arms. Opposing operators have a red emissive uniform highlight.
- Bullet hits continue to be validated by the server and reduce health; lethal hits trigger the kill and respawn flow.

## Lobby browser (multi-room)

The lobby screen includes a room browser. Players can refresh the open-lobby list, select a room by its displayed name and short join code, or create a named lobby. The creator becomes that room's host. Each room has its own player roster, ready state, host controls, match countdown, scores, and game state; players in one room do not appear in another room. The default `PUBLIC` room remains available. Room codes are short, generated join identifiers, not passwords.

To create a lobby, enter a name in **New lobby name** and choose **Create lobby**. To join an existing lobby, select it in the list and press **Join Squad**. Use **Refresh** to update the browser. The lobby list only shows rooms that are waiting and have free slots.


### Lobby controls update
- The lobby browser lists every waiting lobby, including the public room, with its join code, host, and player count.
- Select a lobby in the browser, then press Join Squad. Creating a custom lobby automatically selects it; press Join Squad to enter it.
- The lobby host can start the match for everyone in that same lobby once at least two players have joined.
- The host can delete a custom lobby while it is waiting. All players in that lobby are returned to the lobby browser. The public room cannot be deleted.
