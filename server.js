const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');
require('dotenv').config();
const adminCredentials = require('./config/admin');
const {
  closeDatabase,
  initializeDatabase,
  readStore,
  updateStore
} = require('./database');

const app = express();
const port = Number(process.env.PORT) || 3000;
const adminSessions = new Set();
const eventClients = new Set();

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

app.get('/api/state', async (req, res) => {
  try {
    return res.json(await readStore());
  } catch (error) {
    console.error(`Unable to read PostgreSQL state: ${error.message}`);
    return res.status(500).json({ message: 'Unable to load data.' });
  }
});

app.put('/api/state', async (req, res) => {
  const adminToken = req.get('x-admin-token');
  const isAdminSave = req.body.userRole === 'admin';

  if (isAdminSave && !adminSessions.has(adminToken)) {
    return res.status(401).json({ message: 'Admin session expired. Please sign in again.' });
  }

  try {
    const store = await updateStore((currentStore) => isAdminSave
      ? {
          projects: Array.isArray(req.body.projects) ? req.body.projects : currentStore.projects,
          members: Array.isArray(req.body.members) ? req.body.members : currentStore.members,
          reviews: Array.isArray(req.body.reviews) ? req.body.reviews : currentStore.reviews
        }
      : {
          projects: currentStore.projects,
          members: currentStore.members,
          reviews: Array.isArray(req.body.reviews) ? req.body.reviews : currentStore.reviews
        });
    broadcastStateUpdate();
    return res.json(store);
  } catch (error) {
    console.error(`Unable to persist PostgreSQL state: ${error.message}`);
    return res.status(500).json({ message: 'Unable to save data. Please try again.' });
  }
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

async function startServer() {
  await initializeDatabase();
  app.listen(port, () => {
    console.log(`ROBO-LAB server running at http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  if (error.code === 'ENOTFOUND') {
    console.error('Unable to start ROBO-LAB: DATABASE_URL points to a database host that cannot be resolved. Update DATABASE_URL in .env or Render.');
  } else {
    console.error(`Unable to start ROBO-LAB: ${error.message}`);
  }
  process.exitCode = 1;
});

async function shutdown() {
  await closeDatabase();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
