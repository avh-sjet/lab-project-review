const path = require('node:path');
const express = require('express');
require('dotenv').config();
const adminCredentials = require('./config/admin');

const app = express();
const port = Number(process.env.PORT) || 3000;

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

  return res.json({ authenticated: true, username: adminCredentials.username });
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
