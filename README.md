# Strikezone 1.1 • Multiplayer and custom lobbies

Team deathmatch on The Depot for 2–16 participants, including bots. This ZIP includes the source, built browser game, Node server, tests and deployment configuration.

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
| Aim | Hold right click |
| Reload | R |
| Primary, pistol, knife, frag | 1, 2, 3, 4 or scroll |
| Quick throw | G, three frags per life |
| Scoreboard | Hold Tab |
| Release mouse and open match menu | Esc. The round continues |

A slide keeps its initial direction as you look around. It lasts up to 0.76 seconds. You can start another after 1.55 seconds. The sprint indicator shows the recovery time. Under **Settings** you can rebind jump, reload and sprint and change mouse sensitivity. The current tab remembers your setup.

## Run from a terminal

From the extracted project folder, with Node.js and npm installed:

```sh
npm ci
npm start
```

Open `http://localhost:3000`. For development, use `npm run dev` and open `http://localhost:5173`. Run `npm test` for the movement and real Socket.IO integration tests. After source changes use `npm run build` before `npm start`.

The client uses Three.js. The server runs the match clock, readiness checks, bot navigation, combat events, scoring and respawns. Movement and aiming use client input with server checks. Collision shapes, network interpolation and hit detection are approximate. This is a casual prototype with no persistent accounts, dedicated anti-cheat or lag compensation. The artwork in the menu is separate from the procedural 3D playfield. Dependency notices are in THIRD-PARTY-NOTICES.txt.
