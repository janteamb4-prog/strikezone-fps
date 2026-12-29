import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { Server } from 'socket.io';
import { io as client } from 'socket.io-client';
import { attachGame } from '../server/game.js';

function next(s, event, predicate = () => true, ms = 2500) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      s.off(event, check);
      reject(new Error('Timed out waiting for ' + event));
    }, ms);
    function check(v) {
      if (!predicate(v)) return;
      clearTimeout(timeout);
      s.off(event, check);
      resolve(v);
    }
    s.on(event, check);
  });
}
async function server(t, opts = {}) {
  const http = createServer(),
    io = new Server(http);
  const rooms = attachGame(io, { countdownMs: 100, graceMs: 500, respawnMs: 200, ...opts });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const sockets = [];
  t.after(async () => {
    sockets.forEach((s) => s.disconnect());
    await io.close();
  });
  async function connect(transport = 'websocket') {
    const s = client('http://127.0.0.1:' + http.address().port, {
      transports: [transport],
      reconnection: false,
    });
    sockets.push(s);
    await next(s, 'connect');
    return s;
  }
  return { rooms, connect };
}
async function perform(s, event, payload, response = 'state', where) {
  const result = next(s, response, where);
  s.emit(event, payload);
  return await result;
}

test('Atomic creation, one-click joins, creator checks, readiness and round reset', async (t) => {
  const { connect, rooms } = await server(t, { roundSeconds: 1 });
  const a = await connect(),
    g = await connect('polling');
  const info = await perform(a, 'createRoom', { name: 'Friday', callsign: 'Ace', bots: 2 }, 'joined');
  assert.ok(info.isHost && info.token);
  assert.equal(rooms.get(info.roomId).creator, a.id);
  const list = await perform(g, 'listRooms', null, 'roomList', (rooms) => rooms.length === 1);
  assert.equal(list[0].host, 'Ace');
  assert.equal(list[0].bots, 2);
  const state = await perform(g, 'join', { roomId: info.roomId.toLowerCase(), name: 'Guest' });
  assert.ok(!state.canStart && !state.token);
  assert.equal(state.playerCount, 2);
  assert.equal(state.players[g.id].team, 'red');
  for (const event of ['hostStart', 'deleteRoom', 'configureBots', 'kickUnready']) {
    const e = await perform(g, event, { bots: 0, hostId: g.id }, 'roomError');
    assert.match(e.message, /creator/);
  }
  await perform(a, 'hostStart', null, 'roomError');
  assert.ok((await perform(g, 'ready', true)).canStart);
  await wait(180);
  assert.equal(rooms.get(info.roomId).phase, 'waiting');
  assert.ok(!(await perform(g, 'ready', false)).canStart);
  await perform(g, 'ready', true);
  const playing = await perform(a, 'hostStart', null, 'state', (s) => s.phase === 'playing');
  assert.equal(Object.keys(playing.players).length, 4);
  assert.ok(Object.values(playing.players).every((p) => p.alive));
  await perform(g, 'deleteRoom', null, 'roomError');
  const reset = await next(g, 'state', (s) => s.phase === 'waiting');
  assert.ok(reset.result && !reset.canStart && !reset.players[g.id].ready);
  const left = next(g, 'left');
  await perform(a, 'deleteRoom', null, 'left');
  await left;
  assert.equal(rooms.size, 0);
});

test('Full bot lobby allows a late human, limits roster, restores bot and keeps teams balanced', async (t) => {
  const { connect, rooms } = await server(t);
  const h = await connect(),
    late = await connect();
  const r = await perform(h, 'createRoom', { bots: 15, difficulty: 'easy' });
  assert.equal(r.botCount, 15);
  assert.equal(r.difficulty, 'easy');
  const playing = await perform(h, 'hostStart', null, 'state', (s) => s.phase === 'playing');
  const list = await perform(late, 'listRooms', null, 'roomList', (l) => l[0]?.phase === 'playing');
  assert.equal(list[0].id, r.roomId);
  const joined = await perform(late, 'join', { roomId: r.roomId }, 'state', (s) => !!s.players[late.id]);
  assert.ok(joined.players[late.id].alive);
  assert.equal(joined.botCount, 14);
  assert.equal(joined.playerCount, 2);
  assert.equal(Object.values(joined.players).filter((p) => p.team === 'blue').length, 8);
  assert.equal(Object.values(joined.players).filter((p) => p.team === 'red').length, 8);
  await perform(late, 'leaveRoom', null, 'left');
  const back = await next(h, 'state', (s) => s.botCount === 15);
  assert.equal(Object.keys(back.players).length, 16);
  assert.ok(Object.entries(back.players).some(([id, p]) => p.bot && p.x !== playing.players[id].x));
  assert.equal(rooms.size, 1);
});

test('Creator absence cancels a countdown, reserves ownership, and eventually closes the room', async (t) => {
  const { connect, rooms } = await server(t, { graceMs: 420, countdownMs: 350 });
  const h = await connect(),
    g = await connect(),
    creator = h.id;
  const receipt = await perform(h, 'createRoom', { bots: 3 }, 'joined');
  const { roomId, token } = receipt;
  await perform(g, 'join', { roomId });
  await perform(g, 'ready', true);
  await perform(h, 'hostStart', null, 'state', (s) => s.phase === 'starting');
  const away = next(g, 'state', (s) => s.away);
  h.disconnect();
  const state = await away;
  assert.equal(state.phase, 'waiting');
  assert.equal(state.hostId, creator);
  await perform(g, 'hostStart', null, 'roomError');
  const restored = await connect();
  await perform(restored, 'restore', { roomId, token: 'fake' }, 'roomError');
  const info = await perform(restored, 'restore', { roomId, token }, 'joined');
  assert.ok(info.isHost && info.id === creator && info.token !== token);
  const left = next(g, 'left');
  restored.disconnect();
  await left;
  assert.equal(rooms.size, 0);
});
test('Quick play reuses public lobbies, blocked joins keep membership, players can leave and rejoin', async (t) => {
  const { connect, rooms } = await server(t);
  const h = await connect(),
    g = await connect();
  const state = await perform(h, 'quickPlay', { name: 'Alpha' });
  assert.equal(state.botCount, 5);
  assert.equal(state.hostId, h.id);
  const party = await perform(g, 'quickPlay', { name: 'Bravo' });
  assert.equal(party.roomId, state.roomId);
  await perform(g, 'createRoom', {}, 'roomError');
  assert.equal(rooms.size, 1);
  await perform(g, 'leaveRoom', null, 'left');
  await perform(g, 'join', { roomId: 'XXXXX0' }, 'roomError');
  const empty = await perform(h, 'configureBots', { bots: 0 }, 'state', (s) => s.botCount === 0);
  assert.ok(!empty.canStart);
  await perform(h, 'hostStart', null, 'roomError');
  await perform(g, 'join', { roomId: party.roomId });
  await perform(g, 'ready', true);
  await perform(h, 'hostStart', null, 'matchStarted');
  const another = await connect();
  await perform(another, 'join', { roomId: party.roomId }, 'roomError');
  const reset = next(h, 'state', (s) => s.phase === 'waiting');
  await perform(g, 'leaveRoom', null, 'left');
  assert.ok(!(await reset).canStart);
});

test('Bots fire, score, die and respawn in the same simulation as humans', async (t) => {
  const { connect, rooms } = await server(t);
  const h = await connect();
  const info = await perform(h, 'createRoom', { bots: 1, difficulty: 'hard' });
  await perform(h, 'hostStart', null, 'matchStarted');
  h.emit('engage');
  const room = rooms.get(info.roomId);
  const p = room.players[h.id],
    bot = room.players['bot-Onyx'];
  // Use known positions and deterministic hit chances to verify combat without random timing.
  Object.assign(p, { x: 0, z: 1, health: 10 });
  Object.assign(bot, { x: 4, z: 1 });
  const original = Math.random;
  t.after(() => {
    Math.random = original;
  });
  Math.random = () => 0.1;
  await next(h, 'death');
  assert.equal(room.scores.red, 1);
  await next(h, 'respawned');
  assert.ok(p.alive && p.health === 100);
  Object.assign(p, { x: 0, z: 1 });
  Object.assign(bot, { x: 4, z: 1, health: 20 });
  const hit = await perform(
    h,
    'shoot',
    { targetId: bot.id, origin: { x: 0, y: 1.5, z: 1 }, direction: { x: 1, y: 0, z: 0 }, weapon: 'M4' },
    'hit',
  );
  assert.ok(hit.killed && !bot.alive);
  assert.equal(room.scores.blue, 1);
  await next(h, 'state', (s) => s.players[bot.id].alive);
  assert.equal(bot.health, 100);
});

test('Successive arrivals replace all 15 bots without overfilling either team', async (t) => {
  const { connect } = await server(t);
  const h = await connect();
  const info = await perform(h, 'createRoom', { bots: 15 });
  await perform(h, 'hostStart', null, 'matchStarted');
  for (let n = 1; n <= 15; n++) {
    const guest = await connect();
    const s = await perform(guest, 'join', { roomId: info.roomId, name: 'Player' + n });
    assert.equal(s.botCount, 15 - n);
    for (const team of ['blue', 'red'])
      assert.equal(Object.values(s.players).filter((p) => p.team === team).length, 8);
  }
  const overflow = await connect();
  const e = await perform(overflow, 'join', { roomId: info.roomId }, 'roomError');
  assert.match(e.message, /full/);
});
