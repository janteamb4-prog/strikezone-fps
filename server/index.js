import express from 'express';
import { networkInterfaces } from 'node:os';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachGame } from './game.js';

const app = express(),
  server = createServer(app),
  io = new Server(server);
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const rooms = attachGame(io);
app.get('/health', (_, res) =>
  res.json({ ok: true, players: io.engine.clientsCount, rooms: rooms.size }),
);
app.use(
  express.static(dist, {
    setHeaders(res, file) {
      if (file.endsWith('.html')) res.set('Cache-Control', 'no-cache');
    },
  }),
);
app.get('*', (_, res) => res.sendFile(path.join(dist, 'index.html')));
server.listen(process.env.PORT || 3000, '0.0.0.0', () => {
  const port = server.address().port;
  const local = 'http://localhost:' + port;
  console.log('Strikezone is ready at ' + local);
  if (process.argv.includes('--open')) {
    let interfaces = {};
    try {
      interfaces = networkInterfaces();
    } catch {
      console.log('Could not detect a local network address. Using localhost.');
    }
    const addresses = Object.values(interfaces)
      .flat()
      .filter(
        (net) =>
          net.family === 'IPv4' &&
          !net.internal &&
          /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(net.address),
      )
      .map((net) => 'http://' + net.address + ':' + port);
    for (const url of addresses) console.log('Same network  ' + url);
    const url = addresses.length === 1 ? addresses[0] : local;
    if (process.platform === 'win32')
      execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], (err) => {
        if (err) console.log('Open ' + url + ' in a desktop browser.');
      });
    console.log('Keep this window open to host. Press Ctrl+C to stop.');
  }
});
