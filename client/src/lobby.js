import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import {
  createElement,
  Settings,
  UserRound,
  Crosshair,
  Pencil,
  ChevronDown,
  ChevronsRight,
  Plus,
  RadioTower,
  RefreshCw,
  KeyRound,
  ArrowRight,
  Bot,
  Minus,
  LogOut,
  Link2,
  Play,
  Trash2,
  MapPin,
  Timer,
  Users,
  Zap,
  Keyboard,
  X,
  Crown,
  Check,
  Server,
} from 'lucide';

const $ = (id) => document.getElementById(id);
const icons = {
  Settings,
  UserRound,
  Crosshair,
  Pencil,
  ChevronDown,
  ChevronsRight,
  Plus,
  RadioTower,
  RefreshCw,
  KeyRound,
  ArrowRight,
  Bot,
  Minus,
  LogOut,
  Link2,
  Play,
  Trash2,
  MapPin,
  Timer,
  Users,
  Zap,
  Keyboard,
  X,
  Crown,
  Check,
  Server,
};
const icon = (name) => createElement(icons[name], { 'aria-hidden': 'true' });
const show = (id, on) => $(id).classList.toggle('hidden', !on);
function el(type, text, cls = '') {
  const e = document.createElement(type);
  e.textContent = text;
  e.className = cls;
  return e;
}
function read(key) {
  try {
    return JSON.parse(sessionStorage.getItem('sz.' + key));
  } catch {
    return null;
  }
}
function save(key, v) {
  try {
    sessionStorage.setItem('sz.' + key, JSON.stringify(v));
  } catch {}
}
const pretty = (key) =>
  key
    .replace(/^Key/, '')
    .replace(/Left$/, '')
    .replace(/^Control/, 'Ctrl');
function parseCode(value) {
  try {
    value = new URL(value).searchParams.get('room') || '';
  } catch {}
  return value.replace(/[\s-]/g, '').toUpperCase();
}

export function initLobby(socket, game) {
  document.querySelectorAll('[data-icon]').forEach((e) => e.replaceWith(icon(e.dataset.icon)));
  let me = null,
    host = false,
    room = null,
    rooms = [],
    bots = 5,
    busy = false,
    countdown,
    notice,
    pending;
  let restore = read('host'),
    rejoin = null;
  const invite = parseCode(new URL(location.href).searchParams.get('room') || '');
  if (invite) {
    $('room-code').value = invite;
    if (restore?.roomId !== invite) restore = null;
  }
  function toast(message, time = 4500) {
    clearTimeout(notice);
    show('lobby-status', !!message);
    $('lobby-status').textContent = message || '';
    if (message) notice = setTimeout(() => show('lobby-status', false), time);
  }
  const name = () =>
    $('callsign')
      .value.trim()
      .replace(/[^a-z0-9 _-]/gi, '') || 'Rookie';
  const prefs = read('profile');
  if (prefs) {
    $('callsign').value = prefs.name;
    $('loadout-primary').value = prefs.gun;
    if (!$('loadout-primary').value) $('loadout-primary').value = 'M4';
  }
  function online() {
    $('online').textContent = socket.connected ? 'Online' : 'Connecting';
    $('online').classList.toggle('connected', socket.connected);
    document
      .querySelectorAll('[data-needs-server]')
      .forEach((b) => (b.disabled = busy || !socket.connected));
  }
  function lock(value) {
    busy = value;
    online();
    clearTimeout(pending);
    if (value)
      pending = setTimeout(() => {
        lock(false);
        toast('No response yet. Refresh to try again.');
      }, 9000);
  }
  function request(event, data) {
    if (busy || me) return;
    if (!socket.connected) {
      socket.connect();
      toast('Connecting to the server…');
      return;
    }
    $('callsign').value = name();
    save('profile', { name: name(), gun: $('loadout-primary').value });
    lock(true);
    toast('');
    socket.emit(event, data);
  }
  function join(code) {
    if (!/^[A-Z0-9]{5}$/.test(code)) {
      toast('Enter a five-character code or paste an invite link.');
      $('room-code').focus();
      return;
    }
    request('join', { name: name(), roomId: code });
  }
  function renderList() {
    const list = $('room-list');
    list.replaceChildren();
    $('room-count').textContent = rooms.length;
    if (!rooms.length) {
      const empty = el('div', '', 'empty'),
        desc = el('div', '');
      desc.append(
        el('strong', socket.connected ? 'No open lobbies yet' : 'Connecting to server…'),
        el(
          'small',
          socket.connected
            ? 'Quick Play opens a public lobby with 5 bots.'
            : 'Open lobbies will appear here.',
        ),
      );
      empty.append(icon('RadioTower'), desc);
      list.append(empty);
    }
    for (const r of rooms) {
      const row = el('div', '', 'room-row'),
        info = el('div', '');
      const meta = el(
        'div',
        r.host +
          ' · ' +
          r.players +
          ' human' +
          (r.players === 1 ? '' : 's') +
          ' · ' +
          r.bots +
          ' bots · ' +
          r.id,
        'room-meta',
      );
      if (r.phase === 'playing') meta.prepend(el('span', 'Live'));
      info.append(el('b', r.name), meta);
      const button = el('button', r.phase === 'playing' ? 'Play' : 'Join', 'join');
      button.setAttribute('aria-label', (r.phase === 'playing' ? 'Play in ' : 'Join ') + r.name);
      button.dataset.needsServer = '';
      button.disabled = busy || !socket.connected;
      button.onclick = () => join(r.id);
      row.append(icon('Server'), info, button);
      list.append(row);
    }
  }
  function updateBots() {
    $('number').value = bots;
    $('less').disabled = !bots;
    $('more').disabled = bots >= 15;
    $('difficulty').disabled = !bots;
    $('fill-text').textContent = bots
      ? bots + ' AI ' + (bots === 1 ? 'player' : 'players') + ' · Up to 16 total'
      : 'Humans only';
    $('rules').textContent = bots
      ? 'Friends can join before or during play. At capacity, a human replaces a bot.'
      : 'Invite at least one other player before starting. Players join between rounds.';
  }
  function creating(on) {
    show('find', !on);
    show('create-form', on);
    $('title').textContent = on ? 'Custom lobby' : 'Multiplayer';
    if (on) {
      if (!$('new-room-name').value) $('new-room-name').value = name() + ' Squad';
      updateBots();
      $('new-room-name').select();
    }
  }
  $('custom').onclick = () => creating(true);
  $('cancel-create').onclick = () => creating(false);
  $('less').onclick = () => {
    bots = Math.max(0, bots - 1);
    updateBots();
  };
  $('more').onclick = () => {
    bots = Math.min(15, bots + 1);
    updateBots();
  };
  $('create-form').onsubmit = (e) => {
    e.preventDefault();
    request('createRoom', {
      name: $('new-room-name').value.trim() || name() + ' Squad',
      callsign: name(),
      bots,
      difficulty: new FormData(e.target).get('skill'),
    });
  };
  $('quick').onclick = () => request('quickPlay', { name: name() });
  $('join-code').onsubmit = (e) => {
    e.preventDefault();
    join(parseCode($('room-code').value));
  };
  $('refresh-rooms').onclick = () => {
    if (!socket.connected) socket.connect();
    else socket.emit('listRooms');
    $('refresh-rooms')
      .querySelector('svg')
      .animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 500 });
  };
  $('copy-invite').onclick = async () => {
    if (!room || !host) return;
    const link = new URL(location.pathname, location.origin);
    link.searchParams.set('room', room.roomId);
    try {
      await navigator.clipboard.writeText(link.href);
      toast(
        ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
          ? 'Copied a local link. For other devices, open the server’s network address and share the lobby code.'
          : 'Invite link copied.',
        4200,
      );
    } catch {
      $('invite-url').value = link.href;
      show('invite-url', true);
      $('invite-url').select();
      toast('Copy the selected link to invite friends.');
    }
  };
  for (let n = 0; n <= 15; n++) $('stage-count').add(new Option(n, n));
  $('stage-count').onchange = $('stage-skill').onchange = () =>
    socket.emit('configureBots', {
      bots: Number($('stage-count').value),
      difficulty: $('stage-skill').value,
    });
  $('host-start').onclick = () => {
    if (host && room?.canStart) socket.emit('hostStart');
  };
  $('ready').onclick = () => {
    if (room && !host && room.phase === 'waiting') socket.emit('ready', !room.players[me].ready);
  };
  $('host-delete').onclick = () => {
    if (host) {
      $('confirm').returnValue = '';
      $('confirm').showModal();
    }
  };
  $('confirm').onclose = () => {
    if (host && $('confirm').returnValue === 'delete') socket.emit('deleteRoom');
  };
  $('exit-room').onclick = () => socket.emit('leaveRoom');
  $('leave-btn').onclick = () => (host ? $('host-delete').click() : socket.emit('leaveRoom'));
  function staging(state) {
    const waiting = state.phase === 'waiting';
    const mine = state.players[me];
    const others = state.playerCount - 1;
    $('role').textContent = host ? 'Lobby creator' : 'Lobby guest';
    $('room-name').textContent = state.roomName;
    $('invite-code').textContent = state.roomId;
    show('exit-room', !host);
    show('copy-invite', host);
    show('result', !!state.result);
    $('result').textContent = state.result || '';
    $('totals').textContent =
      state.playerCount + ' human' + (others ? 's' : '') + ' · ' + state.botCount + ' bots';
    for (const team of ['blue', 'red']) {
      const box = $(team + '-players');
      box.replaceChildren();
      const players = Object.entries(state.players).filter(([, p]) => p.team === team);
      $(team + '-total').textContent = players.length;
      for (const [id, p] of players) {
        const creator = id === state.hostId;
        const row = el('div', '', 'player' + (id === me ? ' me' : ''));
        const label = el('b', p.name + (id === me ? ' (you)' : ''));
        label.title = label.textContent;
        row.append(icon(p.bot ? 'Bot' : creator ? 'Crown' : 'UserRound'), label);
        row.append(
          el(
            'small',
            creator
              ? state.away
                ? 'Offline'
                : 'Host'
              : p.bot
                ? 'Bot'
                : p.ready
                  ? 'Ready'
                  : 'Not ready',
            p.bot ? 'cpu' : p.ready ? 'ok' : '',
          ),
        );
        if (host && !creator && !p.bot && !p.ready && waiting) {
          const remove = el('button', '', 'bare');
          remove.title = 'Remove ' + p.name;
          remove.setAttribute('aria-label', remove.title);
          remove.append(icon('X'));
          remove.onclick = () => socket.emit('kickUnready', id);
          row.append(remove);
        }
        box.append(row);
      }
      if (!players.length) box.append(el('div', 'Open slot', 'player'));
    }
    show('tune', host && waiting);
    $('stage-count').value = state.botLimit;
    $('stage-skill').value = state.difficulty;
    $('stage-skill').disabled = !state.botLimit;
    show('host-controls', host);
    show('ready', !host);
    $('host-start').disabled = !state.canStart;
    $('ready').disabled = !waiting;
    $('ready').setAttribute('aria-pressed', String(mine.ready));
    $('ready').classList.toggle('is-ready', mine.ready);
    $('ready').textContent = mine.ready ? 'Not ready' : 'Ready';
    $('waiting').classList.toggle('go', state.canStart || !waiting);
    const readyText = state.readyCount + ' / ' + others + ' guests ready';
    clearInterval(countdown);
    if (!waiting) {
      const start = performance.now() + state.countdown * 1000;
      const draw = () =>
        ($('waiting').textContent =
          'Match starts in ' + Math.max(1, Math.ceil((start - performance.now()) / 1000)) + '…');
      draw();
      countdown = setInterval(draw, 150);
      return;
    }
    $('waiting').textContent = state.away
      ? 'Waiting for the creator to reconnect…'
      : host
        ? state.playerCount + state.botCount < 2
          ? 'Invite a friend or add a bot to start.'
          : state.canStart
            ? others
              ? 'Everyone is ready. Start when you’re ready.'
              : 'Ready to play. Friends can join during the match.'
            : readyText
        : mine.ready
          ? 'You’re ready. Waiting for the creator to start.'
          : 'Mark yourself ready to play.';
  }
  function clear(message) {
    me = null;
    host = false;
    room = null;
    restore = null;
    save('host', null);
    lock(false);
    clearInterval(countdown);
    game.reset();
    creating(false);
    $('confirm').close();
    $('settings-panel').close();
    show('invite-url', false);
    show('browse', true);
    show('staging', false);
    show('settings-open', true);
    show('help', true);
    $('room-code').value = '';
    history.replaceState(null, '', location.pathname);
    toast(message);
    if (socket.connected) socket.emit('listRooms');
  }
  socket.on('connect', () => {
    online();
    $('connection').textContent = 'ONLINE';
    toast('');
    if (restore) request('restore', restore);
    else if (rejoin) join(rejoin);
    else if (invite && $('room-code').value) {
      $('room-code').focus();
      toast('Invite loaded. Choose your callsign and press Join.');
    }
    rejoin = null;
  });
  socket.on('connect_error', () => toast('Server unavailable. Retrying automatically…'));
  socket.on('disconnect', () => {
    const old = restore;
    rejoin = host ? null : room?.roomId;
    rooms = [];
    clear('Connection lost. Reconnecting…');
    restore = old;
    if (old) save('host', old);
    online();
    renderList();
    $('connection').textContent = 'OFFLINE';
  });
  socket.on('roomList', (list) => {
    rooms = list;
    renderList();
  });
  socket.on('roomError', (e) => {
    if (!me) {
      restore = null;
      save('host', null);
    }
    lock(false);
    toast(e.message);
  });
  socket.on('left', (e) => clear(e.message));
  socket.on('joined', (d) => {
    lock(false);
    me = d.id;
    host = d.isHost;
    toast('');
    $('settings-panel').close();
    restore = d.token ? { token: d.token, roomId: d.roomId } : null;
    save('host', restore);
    game.enter(d);
    $('leave-btn').textContent = host ? 'Delete lobby' : 'Leave match';
    show('browse', false);
    show('staging', true);
    show('settings-open', false);
    show('help', false);
    $('lobby').scrollTop = 0;
  });
  socket.on('state', (state) => {
    if (!me || !state.players[me]) return;
    room = state;
    game.sync(state);
    if (state.phase !== 'playing') staging(state);
    else clearInterval(countdown);
  });
  const binds = game.keybinds;
  function bindLabels() {
    for (const id of ['jump', 'reload', 'sprint']) $('bind-' + id).textContent = pretty(binds[id]);
    $('tip-sprint').querySelector('kbd').textContent = pretty(binds.sprint);
    $('controls-hint').textContent =
      'WASD MOVE  ·  ' +
      pretty(binds.sprint).toUpperCase() +
      ' SPRINT  ·  C / CTRL SLIDE OR CROUCH  ·  G FRAG  ·  TAB SCORE  ·  ESC MENU';
  }
  Object.assign(binds, read('binds') || {});
  bindLabels();
  let capture = null;
  $('settings-open').onclick = $('help').onclick = () => $('settings-panel').showModal();
  $('settings-close').onclick = () => $('settings-panel').close();
  $('settings-panel').onclose = () => {
    capture = null;
    bindLabels();
  };
  for (const id of ['jump', 'reload', 'sprint'])
    $('bind-' + id).onclick = () => {
      bindLabels();
      capture = id;
      $('bind-' + id).textContent = 'Press key';
    };
  $('settings-panel').onkeydown = (e) => {
    if (!capture) return;
    if (e.code === 'Escape') {
      capture = null;
      bindLabels();
      e.preventDefault();
      return;
    }
    e.preventDefault();
    if (
      !/^(Key[A-Z]|Space|ShiftLeft|ShiftRight|AltLeft)$/.test(e.code) ||
      ['KeyC', 'KeyG', ...Object.values(binds)].includes(e.code)
    )
      return;
    binds[capture] = e.code;
    capture = null;
    save('binds', binds);
    bindLabels();
  };
  const sensitivity = $('mouse-sensitivity');
  sensitivity.oninput = () => {
    game.sensitivity(+sensitivity.value);
    $('sensitivity-value').textContent = Number(sensitivity.value).toFixed(1);
    save('sens', +sensitivity.value);
  };
  sensitivity.value = read('sens') || 1;
  sensitivity.oninput();
  renderList();
  online();
  socket.connect();
}
