# Strikezone 1.2 • The Depot graphics update

Team deathmatch on The Depot for 2–16 participants, including bots. This ZIP includes the source, built browser game, Node server, tests and deployment configuration.

## What to try first

- Hold **right mouse** with a firearm. The lens starts at **4×**. Scroll up or down while aiming for **2×, 3×, 4× or 6×**. Put the tip of the red chevron on the target. Release right mouse to return to your normal weapon view.
- Look across the loading yard toward the sunset. The new depot includes weathered siding, steel trusses, shipping containers, cranes and chain-link fencing. Moving players wear fitted gear and have articulated running, crouching and sliding poses.
- Choose **Settings → Graphics** before joining. **Balanced** is the default. **High** increases shadow resolution and the maximum display resolution. **Performance** lowers resolution and shadow detail and disables real-time reflection rays. The main settings apply immediately. Reload once to also update anti-aliasing and grass density. Your browser saves the setting when local storage is available.
- Enable hardware acceleration. Aiming renders a second view inside the lens. Try Performance if your computer struggles with this.

### Lighting and graphics limits

The game uses WebGL 2. Balanced and High trace reflection rays on wet asphalt against simplified static geometry and the sky. Moving players cast shadows but do not appear in puddle reflections. A baked ground map supplies ambient occlusion at every quality level. Direct sunlight uses shadow maps. This is hybrid rendering with no full-scene path tracing or hardware RTX requirement. The models are procedural, and distant scenery is a panorama.

The graphics ship in `public/graphics/`. The build copies them automatically. Developers can regenerate the 512 × 512 ground occlusion map with `node tools/bake.mjs` after editing the lighting geometry in `shared/lighting.js`. The bake traces 96 rays per texel and runs separately from the game server.

## Update an existing GitHub and Render installation

1. Extract the ZIP and open the inner **strikezone** folder. Check that **package.json** is directly inside it.
2. At the root of your **strikezone-fps** repository on **main**, use **Add file → Upload files**. Drag the contents of **strikezone** onto the page. Leave out **dist** and **node_modules**. Include **tools**, **client**, **shared**, **server**, **public**, **test** and the root files. Keep their folder structure. The ZIP and its outer folder do not go in the repository.
3. Confirm that **public/graphics/port.webp**, **public/graphics/occlusion.bin**, **client/src/optic.js** and **shared/lighting.js** are present. Commit the change. Tell players before redeploying because the server restart clears current rooms.
4. For the existing Render Web Service, keep its linked branch on **main**. The project uses `npm ci --include=dev && npm run build` and `npm start`. If automatic deployment is off, use **Manual Deploy → Deploy latest commit**.
5. Once the deployment is live, open the public URL and press **Ctrl + F5**. Check for **Settings → Graphics**. Try a lobby with one bot, then hold right mouse and use the scroll wheel to check the new optics.

## Play on Windows

1. Extract the entire ZIP. Install Node.js 22 or 24 with npm if you do not have it.
2. Double-click **Start-Strikezone.cmd**. The first run downloads dependencies. Keep the terminal open while hosting.
3. Open the address shown in the terminal if the browser does not open. Use a desktop browser with WebGL 2, a keyboard and a mouse.
4. Choose **Quick Play** to join an available lobby. If none exists you become the creator of a public lobby with five bots. Press **Start Match**, then **Enter Match** to capture the mouse.

## Play with friends

**Same network.** Use the host's network address shown in the terminal, such as `http://192.168.1.23:3000`. Open that address on the host before copying invites. If more than one address appears, use the one on the network shared with your friends. A link starting with localhost or 127.0.0.1 only works on the host's computer.

**Over the internet.** Deploy one copy of the Node service, then have everyone open the same public URL. The included render.yaml builds the client and starts the server. Put the contents of this project folder, including package-lock.json and render.yaml, at your repository root. Use that repository for a Render Blueprint or a Node hosting service with WebSocket and long polling support. The build command is `npm ci --include=dev && npm run build`, the start command is `npm start`, and the health endpoint is `/health`. Set the provider's PORT variable if required. This ZIP does not include an active hosted server.

**Invite.** The creator chooses **Copy invite** in the lobby. If copying is unavailable, use the selected URL or share the five-character code. A link pre-fills the code so the guest can set a callsign and primary weapon, then press **Join**. Guests can also click **Join** on a listed room or paste the link in the lobby code field. Codes only work on the server where they were created. Rooms are publicly listed and codes are identifiers, not passwords.

## Lobby rules

- **Create Lobby** lets you name the room and select 0–15 bots with Easy, Normal or Hard difficulty. Zero bots is a humans-only match. The creator can adjust bots while waiting.
- Only the creator can start a match or delete the lobby. The server checks these actions. Guests can switch **Ready** or **Not Ready** and leave separately. The creator can remove an unready guest.
- At least two participants and all human guests ready are required. The creator presses **Start Match** to begin the three-second countdown. A departure during countdown cancels it.
- A match with bots accepts late players via **Play** or invite. At 16 participants the new player takes a bot's place. The server replaces bots as space opens. Humans-only lobbies reopen between rounds.
- Each round lasts five minutes. Eliminations score one point. Respawn takes five seconds. The winner or draw appears in the lobby and guests ready up again for the next round.
- If the creator loses connection, the same browser tab has 20 seconds to restore ownership after the server detects the disconnect. Otherwise, the lobby closes. A guest is never promoted. Deleting a lobby ends the match for everyone in it.
- All lobbies live in memory. Run a single server instance. Restarting the server clears the lobbies.

## Controls

| Action | Default |
|---|---|
| Move and look | WASD and mouse |
| Sprint | Hold Shift and move forward |
| Slide | Sprint for a moment, then tap C or Ctrl while still sprinting |
| Crouch | Hold C or Ctrl outside a sprint |
| Jump or break out of a slide | Space |
| Shoot or use selected item | Left click. Hold for automatic rifles, SMGs and LMGs |
| Aim with a firearm | Hold right click |
| Change magnification | Scroll while aiming |
| Reload | R |
| Primary, pistol, knife, frag | 1, 2, 3, 4 or scroll when not aiming |
| Quick throw | G, three frags per life |
| Scoreboard | Hold Tab |
| Release mouse and open match menu | Esc. The round continues |

A slide keeps its initial direction as you look around. It lasts up to 0.76 seconds. You can start another after 1.55 seconds. The sprint indicator shows the recovery time. Under **Settings** you can rebind jump, reload and sprint and change mouse sensitivity. The current tab remembers your setup.

## Run from a terminal

Use the commands below in the extracted project folder with Node.js and npm installed.

```sh
npm ci --include=dev
npm run build
npm start
```

Open `http://localhost:3000`. For development, use `npm run dev` and open `http://localhost:5173`. Run `npm test` for the movement and real Socket.IO integration tests. After source changes use `npm run build` before `npm start`.

The client uses Three.js. The server runs the match clock, readiness checks, bot navigation, combat events, scoring and respawns. Movement and aiming use client input with server checks. Collision shapes, network interpolation and hit detection are approximate. This is a casual prototype with no persistent accounts, dedicated anti-cheat or lag compensation. The artwork in the menu is separate from the procedural 3D playfield. Dependency notices are in THIRD-PARTY-NOTICES.txt.
