import { randomInt, randomUUID } from 'node:crypto';
import { clamp, clearLine, travel } from '../shared/depot.js';
import { weaponCatalog } from '../shared/weapons.js';
import { aimHeight, skills, tickBot } from './bots.js';

const MAX = 16;
const botNames = [
  'Onyx',
  'Sable',
  'Pike',
  'Kestrel',
  'Rook',
  'Echo',
  'Nova',
  'Blaze',
  'Halo',
  'Mako',
  'Ash',
  'Flint',
  'Orbit',
  'Vex',
  'Dusk',
];
const teamSize = (r, team) => roster(r).filter((p) => p.team === team).length;
const roster = (r) => Object.values(r.players);
const humans = (r) => roster(r).filter((p) => !p.bot);
const guests = (r) => humans(r).filter((p) => p.id !== r.creator);
const slots = (r) => Math.min(MAX - humans(r).length, r.bots);
const canStart = (r) =>
  r.phase === 'waiting' && !r.away && roster(r).length >= 2 && guests(r).every((p) => p.ready);
const joinable = (r) =>
  !r.away && humans(r).length < MAX && (r.phase === 'waiting' || (r.phase === 'playing' && r.bots > 0));
const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const safeName = (v, fallback, n = 16) =>
  String(v ?? '')
    .replace(/[^a-z0-9 _-]/gi, '')
    .trim()
    .slice(0, n) || fallback;
const difficulty = (v) => (typeof v === 'string' && Object.hasOwn(skills, v) ? v : 'normal');
const count = (v) => (Number.isInteger(v) ? clamp(v, 0, MAX - 1) : 0);
const validWeapon = (w) => typeof w === 'string' && Object.hasOwn(weaponCatalog, w);
const vec = (v) => v && [v.x, v.y, v.z].every(Number.isFinite);
function makePlayer(id, name, team, bot = false) {
  return {
    id,
    name,
    team,
    bot,
    x: team === 'blue' ? -31 : 31,
    y: 0,
    z: 0,
    yaw: 0,
    weapon: 'M4',
    alive: false,
    moving: false,
    sliding: false,
    crouching: false,
    health: 100,
    ready: bot,
    kills: 0,
    deaths: 0,
  };
}
function snapshot(r) {
  const players = {};
  for (const {
    id,
    name,
    team,
    bot,
    x,
    y,
    z,
    yaw,
    weapon,
    alive,
    moving,
    sliding,
    crouching,
    health,
    ready,
    kills,
    deaths,
    deploying,
  } of roster(r)) {
    players[id] = {
      name,
      team,
      bot,
      x,
      y,
      z,
      yaw,
      weapon,
      alive,
      moving,
      sliding,
      crouching,
      health,
      ready,
      kills,
      deaths,
      deploying: !!deploying,
    };
  }
  return {
    roomId: r.id,
    roomName: r.name,
    phase: r.phase,
    players,
    hostId: r.creator,
    away: !!r.away,
    scores: r.scores,
    seconds: r.seconds,
    playerCount: humans(r).length,
    readyCount: guests(r).filter((p) => p.ready).length,
    botCount: slots(r),
    botLimit: r.bots,
    difficulty: r.difficulty,
    canStart: canStart(r),
    result: r.result,
    countdown: r.phase === 'starting' ? Math.ceil((r.starts - Date.now()) / 1000) : 0,
  };
}
function spawn(p, r) {
  // Avoid stacking teammates at the same spawn point.
  const side = p.team === 'blue' ? -1 : 1;
  const locations = [
    [31, 0],
    [31, 8],
    [31, -12],
    [27, 5],
    [29, -4],
    [34, 5],
    [30, 12],
    [33, -16],
    [24, 0],
  ];
  const free = locations.filter(
    ([x, z]) => !roster(r).some((t) => t.alive && Math.hypot(x * side - t.x, z - t.z) < 2),
  );
  const [x, z] = free[Math.floor(Math.random() * free.length)] || locations[0];
  Object.assign(p, {
    x: x * side,
    y: 0,
    z,
    yaw: (side * Math.PI) / 2,
    health: 100,
    alive: true,
    moving: false,
    crouching: false,
    sliding: false,
    respawnAt: 0,
    grenades: 3,
    lastGrenade: 0,
    nextShot: 0,
    moved: Date.now(),
    credit: 1.3,
    deploying: p.bot ? 0 : Date.now() + 12000,
    ai: { think: 0, routeAt: 0, path: [], offset: Math.random() * 6 },
  });
  p.socket?.emit('respawned', { x: p.x, z: p.z, yaw: p.yaw, health: 100 });
}
function smaller(r) {
  return teamSize(r, 'blue') <= teamSize(r, 'red') ? 'blue' : 'red';
}
function joiningTeam(r) {
  if (r.phase !== 'playing' || roster(r).length < MAX) return smaller(r);
  // Replace a bot on its own side when the roster is full.
  const blueBots = roster(r).filter((p) => p.bot && p.team === 'blue').length;
  const redBots = roster(r).filter((p) => p.bot && p.team === 'red').length;
  return blueBots > redBots ? 'blue' : 'red';
}
function fill(r) {
  // In the lobby seat humans first. In play, preserve every human's team.
  const playing = r.phase === 'playing';
  if (!playing) {
    for (const p of roster(r)) if (p.bot) delete r.players[p.id];
    humans(r).forEach((p, i) => {
      p.team = i % 2 ? 'red' : 'blue';
    });
  }
  let bots = roster(r).filter((p) => p.bot);
  while (bots.length > slots(r)) {
    const larger = smaller(r) === 'red' ? 'blue' : 'red';
    const drop = bots.find((p) => p.team === larger) || bots[0];
    delete r.players[drop.id];
    drop.alive = false;
    bots = bots.filter((b) => b !== drop);
  }
  while (bots.length < slots(r)) {
    const name = botNames.find((n) => !r.players['bot-' + n]);
    const p = makePlayer('bot-' + name, name, smaller(r), true);
    r.players[p.id] = p;
    if (playing) spawn(p, r);
    bots.push(p);
  }
  if (playing && Math.abs(teamSize(r, 'red') - teamSize(r, 'blue')) > 1) {
    const swap = bots.find((b) => b.team !== smaller(r));
    if (swap) {
      swap.team = smaller(r);
      spawn(swap, r);
    }
  }
}

export function attachGame(
  io,
  { roundSeconds = 300, countdownMs = 3000, graceMs = 20000, respawnMs = 5000 } = {},
) {
  const rooms = new Map();
  function code() {
    let id;
    do {
      id = Array.from({ length: 5 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join('');
    } while (rooms.has(id));
    return id;
  }
  const list = () =>
    [...rooms.values()]
      .filter(joinable)
      .map((r) => ({
        id: r.id,
        name: r.name,
        players: humans(r).length,
        maxPlayers: MAX,
        bots: slots(r),
        difficulty: r.difficulty,
        host: r.players[r.creator].name,
        phase: r.phase,
      }))
      .reverse();
  function publish(r) {
    if (r) io.to(r.id).emit('state', snapshot(r));
    io.to('browser').emit('roomList', list());
  }
  function release(p, reason) {
    if (!p.socket) return;
    const s = p.socket;
    s.leave(s.data.room);
    s.data = {};
    s.join('browser');
    s.emit('left', { message: reason });
    p.socket = null;
  }
  function close(r, reason) {
    rooms.delete(r.id);
    for (const p of humans(r)) release(p, reason);
    publish();
  }
  function reset(r, result) {
    r.phase = 'waiting';
    r.result = result;
    r.projectiles = [];
    for (const p of humans(r)) {
      p.ready = false;
      p.alive = false;
      p.respawnAt = 0;
    }
    fill(r);
  }
  function depart(s, disconnected = false) {
    const r = rooms.get(s.data.room),
      p = r?.players[s.data.id];
    if (!p || p.socket !== s) return;
    if (p.id === r.creator) {
      if (!disconnected) return close(r, 'The creator closed this lobby.');
      p.socket = null;
      r.away = Date.now() + graceMs;
      p.alive = false;
      p.respawnAt = 0;
      if (r.phase === 'starting') r.phase = 'waiting';
    } else {
      if (!disconnected) release(p, 'You left the lobby.');
      delete r.players[p.id];
      p.alive = false;
      if (r.phase === 'starting') r.phase = 'waiting';
      fill(r);
      if (r.phase === 'playing' && (!teamSize(r, 'blue') || !teamSize(r, 'red')))
        reset(r, 'Waiting for an opponent.');
    }
    publish(r);
  }
  function seat(s, r, p, isNew = true) {
    s.leave('browser');
    s.join(r.id);
    s.data = { id: p.id, room: r.id };
    p.socket = s;
    r.players[p.id] = p;
    if (isNew) fill(r);
    s.emit('joined', {
      id: p.id,
      team: p.team,
      phase: r.phase,
      isHost: p.id === r.creator,
      roomId: r.id,
      roomName: r.name,
      token: p.id === r.creator ? r.token : undefined,
    });
    if (r.phase === 'playing') {
      spawn(p, r);
      s.emit('matchStarted');
    }
    publish(r);
  }
  function injury(r, a, t, amount, source = a.name) {
    if (!t.alive || t.deploying) return;
    t.health = Math.max(0, t.health - amount);
    t.socket?.emit('damage', { amount, from: source, health: t.health });
    if (a !== t) a.socket?.emit('hit', { killed: t.health === 0 });
    if (!t.health) {
      t.alive = false;
      t.deaths++;
      t.respawnAt = Date.now() + respawnMs;
      if (a.team !== t.team) {
        a.kills++;
        r.scores[a.team]++;
      }
      io.to(r.id).emit('kill', { killer: a.name, victim: t.name });
      t.socket?.emit('death', { respawnMs });
    }
  }
  io.on('connection', (s) => {
    const room = () => rooms.get(s.data.room);
    const error = (message) => s.emit('roomError', { message });
    const host = (r) => r && r.creator === s.data.id && r.players[r.creator].socket === s;
    const playing = (r) => r?.phase === 'playing' && r.players[s.data.id]?.alive;
    s.join('browser');
    s.emit('roomList', list());
    s.on('listRooms', () => s.emit('roomList', list()));
    function create(d) {
      if (room()) return error('Leave your current lobby first.');
      const id = code(),
        name = safeName(d?.name, 'Custom Lobby', 24);
      const r = {
        id,
        name,
        players: {},
        scores: { blue: 0, red: 0 },
        phase: 'waiting',
        seconds: roundSeconds,
        creator: s.id,
        token: randomUUID(),
        bots: count(d?.bots),
        difficulty: difficulty(d?.difficulty),
        projectiles: [],
      };
      rooms.set(id, r);
      seat(s, r, makePlayer(s.id, safeName(d?.callsign, 'Rookie'), 'blue'));
    }
    function join(d) {
      if (room()) return error('You are already in a lobby.');
      const r = rooms.get(
        String(d?.roomId || '')
          .trim()
          .toUpperCase(),
      );
      if (!r) return error('Lobby not found. Check the code or ask for a new invite.');
      if (!joinable(r))
        return error(
          r.away
            ? 'The host is reconnecting. Try again shortly.'
            : humans(r).length >= MAX
              ? 'This lobby is full. Try another lobby.'
              : 'This match has started. Try another lobby.',
        );
      seat(s, r, makePlayer(s.id, safeName(d?.name, 'Rookie'), joiningTeam(r)));
    }
    s.on('createRoom', create);
    s.on('join', join);
    s.on('quickPlay', (d) => {
      const r = [...rooms.values()]
        .filter(joinable)
        .sort(
          (a, b) =>
            Number(b.phase === 'waiting') - Number(a.phase === 'waiting') ||
            humans(b).length - humans(a).length,
        )[0];
      if (r) join({ roomId: r.id, name: d?.name });
      else create({ name: 'Public Match', callsign: d?.name, bots: 5, difficulty: 'normal' });
    });
    s.on('restore', (d) => {
      const r = rooms.get(d?.roomId);
      if (room() || !r || r.token !== d?.token || !r.away || r.away < Date.now())
        return error('Your previous lobby session ended.');
      r.away = 0;
      r.token = randomUUID();
      seat(s, r, r.players[r.creator], false);
    });
    s.on('leaveRoom', () => depart(s));
    s.on('disconnect', () => depart(s, true));
    s.on('ready', (value) => {
      const r = room();
      if (!r || host(r) || r.phase !== 'waiting')
        return error('Only guests can change readiness while waiting.');
      const p = r.players[s.data.id];
      p.ready = typeof value === 'boolean' ? value : !p.ready;
      io.to(r.id).emit('state', snapshot(r));
    });
    s.on('configureBots', (d) => {
      const r = room();
      if (!host(r) || r.phase !== 'waiting')
        return error('Only the creator can edit bots before a round.');
      r.bots = count(d?.bots);
      r.difficulty = difficulty(d?.difficulty);
      fill(r);
      publish(r);
    });
    s.on('hostStart', () => {
      const r = room();
      if (!host(r)) return error('Only the lobby creator can start the match.');
      if (!canStart(r)) return error('Add an opponent and wait for all guests to ready up.');
      r.phase = 'starting';
      r.starts = Date.now() + countdownMs;
      r.result = null;
      publish(r);
    });
    s.on('deleteRoom', () => {
      const r = room();
      if (!host(r)) return error('Only the lobby creator can delete this lobby.');
      close(r, 'The creator deleted this lobby.');
    });
    s.on('kickUnready', (id) => {
      const r = room();
      if (!host(r) || r.phase !== 'waiting')
        return error('Only the creator can remove an unready player.');
      const p = guests(r).find((g) => g.id === id && !g.ready);
      if (!p) return;
      release(p, 'The host removed you from the lobby.');
      delete r.players[id];
      fill(r);
      publish(r);
    });
    s.on('engage', () => {
      const r = room();
      if (playing(r)) r.players[s.data.id].deploying = 0;
    });
    s.on('move', (d) => {
      const r = room();
      if (!playing(r) || ![d?.x, d?.z, d?.yaw].every(Number.isFinite)) return;
      const p = r.players[s.data.id],
        now = Date.now();
      if (d.moving) p.deploying = 0;
      const dx = clamp(d.x, -41, 41) - p.x,
        dz = clamp(d.z, -39, 39) - p.z;
      p.credit = Math.min(3, p.credit + (now - p.moved) * 0.0165);
      p.moved = now;
      const len = Math.hypot(dx, dz);
      if (len > p.credit + 0.08) {
        s.emit('correct', { x: p.x, z: p.z });
        return;
      }
      p.credit = Math.max(0, p.credit - len);
      travel(p, dx, dz);
      if (Math.hypot(p.x - d.x, p.z - d.z) > 0.38) s.emit('correct', { x: p.x, z: p.z });
      p.y = Number.isFinite(d.y) ? clamp(d.y, 0, 1.16) : 0;
      p.yaw = d.yaw;
      p.moving = !!d.moving;
      p.sliding = !!d.sliding && !p.y;
      p.crouching = !!d.crouching && !p.y;
      if (validWeapon(d.weapon)) p.weapon = d.weapon;
    });
    s.on('shoot', (d) => {
      const r = room();
      if (!playing(r) || !vec(d?.origin) || !vec(d?.direction)) return;
      const p = r.players[s.data.id],
        now = Date.now(),
        v = d.direction,
        o = d.origin;
      const gun = validWeapon(d.weapon) ? d.weapon : p.weapon;
      const w = weaponCatalog[gun];
      if (
        w.kind === 'grenade' ||
        now < p.nextShot ||
        Math.hypot(p.x - o.x, p.z - o.z) > 2.5 ||
        Math.abs(o.y - p.y - 1.35) > 0.96 ||
        Math.abs(Math.hypot(v.x, v.y, v.z) - 1) > 0.01
      )
        return;
      p.deploying = 0;
      p.nextShot = now + w.rate * 1000 - 22;
      p.weapon = gun;
      io.to(r.id).emit('shotFired', { id: p.id, weapon: gun });
      const t = r.players[d.targetId];
      if (!t?.alive || t.team === p.team) return;
      const dy = aimHeight(t) - o.y,
        dx = t.x - o.x,
        dz = t.z - o.z;
      const dist = dx * v.x + dy * v.y + dz * v.z;
      if (dist < 0 || dist > (gun === 'KNIFE' ? 2.6 : 90)) return;
      const y = o.y + v.y * dist;
      if (
        Math.hypot(dx - v.x * dist, dz - v.z * dist) > 0.96 ||
        Math.abs(y - aimHeight(t)) > (t.sliding ? 0.68 : 1.2) ||
        !clearLine(o, t, 0, o.y, y)
      )
        return;
      const drop = gun === 'M1014' ? clamp(12 / Math.max(1, dist), 0.25, 1) : 1;
      injury(r, p, t, Math.round(w.damage * drop));
    });
    s.on('throwGrenade', (d) => {
      const r = room();
      if (!playing(r) || !vec(d?.direction)) return;
      const p = r.players[s.data.id],
        now = Date.now(),
        v = d.direction;
      if (!p.grenades || now - p.lastGrenade < 750 || Math.abs(Math.hypot(v.x, v.y, v.z) - 1) > 0.01)
        return;
      p.deploying = 0;
      p.lastGrenade = now;
      p.grenades--;
      const from = { x: p.x, y: p.y + 1.5, z: p.z },
        to = { x: p.x, y: 0.3, z: p.z };
      for (let i = 1; i <= 26; i++) {
        const next = { x: clamp(p.x + v.x * i * 0.5, -41, 41), z: clamp(p.z + v.z * i * 0.5, -39, 39) };
        if (!clearLine(to, next, 0, 1.6, 1.6)) break;
        Object.assign(to, next);
      }
      const g = { id: randomUUID(), owner: p.id, from, to };
      r.projectiles.push({ ...g, until: now + 1500 });
      io.to(r.id).emit('grenadeThrown', g);
    });
  });

  function tick(r, now, dt) {
    if (r.away && now >= r.away) return close(r, 'The host disconnected. Choose another lobby.');
    if (r.phase === 'starting' && now >= r.starts) {
      r.phase = 'playing';
      r.ends = now + roundSeconds * 1000;
      r.scores = { blue: 0, red: 0 };
      r.seconds = roundSeconds;
      for (const p of roster(r)) {
        p.kills = p.deaths = 0;
        spawn(p, r);
      }
      io.to(r.id).emit('matchStarted');
      publish(r);
    }
    if (r.phase !== 'playing') return;
    r.seconds = Math.max(0, Math.ceil((r.ends - now) / 1000));
    if (!r.seconds) {
      const { blue, red } = r.scores;
      const winner = blue === red ? 'Draw' : blue > red ? 'Phantom wins' : 'Vanguard wins';
      reset(r, winner + '  ·  ' + blue + ' – ' + red);
      publish(r);
      return;
    }
    r.projectiles = r.projectiles.filter((g) => {
      if (g.until > now) return true;
      const a = r.players[g.owner];
      io.to(r.id).emit('grenadeExplode', { id: g.id, position: g.to });
      if (a)
        for (const t of roster(r)) {
          if (t !== a && a.team === t.team) continue;
          const d = Math.hypot(t.x - g.to.x, t.z - g.to.z);
          if (d < 7 && clearLine(g.to, t, 0, 0.3, aimHeight(t)))
            injury(r, a, t, Math.round(120 * (1 - d / 7)), 'Frag');
        }
      return false;
    });
    for (const p of roster(r)) {
      if (p.deploying && p.deploying <= now) p.deploying = 0;
      if (!p.alive && p.respawnAt && now >= p.respawnAt) spawn(p, r);
      if (p.bot && p.alive)
        tickBot(p, r, now, dt, (a, t, hit) => {
          io.to(r.id).emit('shotFired', { id: a.id, weapon: 'M4' });
          if (hit) injury(r, a, t, 22);
        });
    }
    io.to(r.id).volatile.emit('state', snapshot(r));
  }
  let last = Date.now();
  const loop = setInterval(() => {
    const now = Date.now(),
      dt = Math.min(0.1, (now - last) / 1000);
    for (const r of rooms.values()) tick(r, now, dt);
    last = now;
  }, 50);
  loop.unref();
  io.httpServer.once('close', () => clearInterval(loop));
  return rooms;
}
