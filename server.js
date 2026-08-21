const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
require('dotenv').config();
const adminCredentials = require('./config/admin');

const app = express();
const port = Number(process.env.PORT) || 3000;
const dataDirectory = path.join(__dirname, 'data');
const defaultDataPath = process.env.NODE_ENV === 'production'
  ? '/var/data/store.json'
  : path.join(dataDirectory, 'store.json');
const configuredDataPath = process.env.ROBO_DATA_PATH || defaultDataPath;
const storePath = path.isAbsolute(configuredDataPath)
  ? configuredDataPath
  : path.resolve(__dirname, configuredDataPath);
const backupStorePath = `${storePath}.bak`;
const emptyStore = { projects: [], members: [], reviews: [] };
const adminSessions = new Set();
const eventClients = new Set();

fs.mkdirSync(path.dirname(storePath), { recursive: true });
console.log(`Persistent data store: ${storePath}`);

function readStore() {
  for (const candidatePath of [storePath, backupStorePath]) {
    if (!fs.existsSync(candidatePath)) continue;

    try {
      const store = JSON.parse(fs.readFileSync(candidatePath, 'utf8'));
      return {
        projects: Array.isArray(store.projects) ? store.projects : [],
        members: Array.isArray(store.members) ? store.members : [],
        reviews: Array.isArray(store.reviews) ? store.reviews : []
      };
    } catch (error) {
      console.error(`Unable to read ${candidatePath}: ${error.message}`);
    }
  }

  return null;
}

function writeStore(store) {
  const temporaryPath = `${storePath}.tmp`;
  const serializedStore = JSON.stringify(store, null, 2);
  const fileDescriptor = fs.openSync(temporaryPath, 'w');

  try {
    fs.writeSync(fileDescriptor, serializedStore);
    fs.fsyncSync(fileDescriptor);
  } finally {
    fs.closeSync(fileDescriptor);
  }

  if (fs.existsSync(storePath)) fs.copyFileSync(storePath, backupStorePath);
  fs.renameSync(temporaryPath, storePath);
}

function broadcastStateUpdate() {
  for (const response of eventClients) {
    response.write('event: state-updated\ndata: {}\n\n');
  }
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/auth/admin', (req, res) => {
  const { username, passcode } = req.body;
  const isValid = username === adminCredentials.username && passcode === adminCredentials.passcode;

  if (!isValid) {
    return res.status(401).json({ authenticated: false, message: 'Invalid administrator credentials.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.add(token);
  return res.json({ authenticated: true, username: adminCredentials.username, token });
});

app.get('/api/state', (req, res) => {
  return res.json(readStore() || emptyStore);
});

app.put('/api/state', (req, res) => {
  const adminToken = req.get('x-admin-token');
  const isAdminSave = req.body.userRole === 'admin';

  if (isAdminSave && !adminSessions.has(adminToken)) {
    return res.status(401).json({ message: 'Admin session expired. Please sign in again.' });
  }

  const currentStore = readStore() || emptyStore;
  const store = isAdminSave
    ? {
        projects: Array.isArray(req.body.projects) ? req.body.projects : currentStore.projects,
        members: Array.isArray(req.body.members) ? req.body.members : currentStore.members,
        reviews: Array.isArray(req.body.reviews) ? req.body.reviews : currentStore.reviews
      }
    : {
        projects: currentStore.projects,
        members: currentStore.members,
        reviews: Array.isArray(req.body.reviews) ? req.body.reviews : currentStore.reviews
      };
  try {
    writeStore(store);
  } catch (error) {
    console.error(`Unable to persist store: ${error.message}`);
    return res.status(500).json({ message: 'Unable to save data. Please try again.' });
  }
  broadcastStateUpdate();
  return res.json(store);
});

app.get('/api/events', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  eventClients.add(res);
  req.on('close', () => eventClients.delete(res));
});

app.get('/', (req, res) => {
  res.render('index', { pageTitle: 'ROBO-LAB | Robotics & Technology Showcase' });
});

app.get('/admin', (req, res) => {
  res.render('admin', { pageTitle: 'ROBO-LAB | Control Center' });
});

app.use((req, res) => {
  res.status(404).render('404', { pageTitle: 'ROBO-LAB | Not Found' });
});

app.listen(port, () => {
  console.log(`ROBO-LAB server running at http://localhost:${port}`);
});
