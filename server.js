// server.js
// PocketLoop - Express backend simples que serve static + API para salvar sessões
const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const bodyParser = require('body-parser');

const PORT = process.env.PORT || 3000;
const app = express();

const DATA_DIR = path.join(__dirname, 'data');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');

// middlewares
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// ensure data dir exists
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

// ensure sessions file exists
if (!fs.existsSync(SESSIONS_FILE)) {
  fs.writeFileSync(SESSIONS_FILE, JSON.stringify([], null, 2), 'utf8');
}

// helpers to read/write sessions
function readSessions() {
  const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to parse sessions.json, resetting file.', err);
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify([], null, 2));
    return [];
  }
}

function writeSessions(sessions) {
  fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2), 'utf8');
}

// API routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// list sessions
app.get('/api/sessions', (req, res) => {
  const sessions = readSessions();
  // return only metadata to avoid sending huge data unnecessarily
  const list = sessions.map(s => ({
    id: s.id,
    name: s.name,
    createdAt: s.createdAt
  })).reverse();
  res.json(list);
});

// get session by id (full)
app.get('/api/sessions/:id', (req, res) => {
  const sessions = readSessions();
  const session = sessions.find(s => s.id === req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(session);
});

// create/save session
app.post('/api/sessions', (req, res) => {
  const body = req.body;
  if (!body || !body.grid || !body.name) {
    return res.status(400).json({ error: 'Invalid payload. Expecting { name, bpm, grid, synth }' });
  }
  const sessions = readSessions();
  const newSession = {
    id: uuidv4(),
    name: String(body.name).slice(0, 120),
    bpm: Number(body.bpm) || 120,
    grid: body.grid,
    synth: body.synth || { type: 'sine' },
    createdAt: new Date().toISOString()
  };
  sessions.push(newSession);
  writeSessions(sessions);
  res.status(201).json(newSession);
});

// delete session
app.delete('/api/sessions/:id', (req, res) => {
  let sessions = readSessions();
  const id = req.params.id;
  const before = sessions.length;
  sessions = sessions.filter(s => s.id !== id);
  if (sessions.length === before) {
    return res.status(404).json({ error: 'Session not found' });
  }
  writeSessions(sessions);
  res.json({ ok: true });
});

// fallback to index.html for SPA routes (not strictly needed here, but useful)
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// start
app.listen(PORT, () => {
  console.log(`PocketLoop server running at http://localhost:${PORT}`);
});
