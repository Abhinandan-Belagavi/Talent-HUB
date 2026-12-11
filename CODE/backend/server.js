require('dotenv').config();
const path = require('path');
const express = require('express');
const { ensureTable, loadSession } = require('./middleware/session');

const app = express();
app.use(express.json());

// API: never cache (responses differ per tab/user) and identify the caller from the Bearer token
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api', loadSession);
app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/student'));
app.use('/api', require('./routes/recruiter'));

app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html')));

// JSON errors (Express 5 forwards async errors here automatically)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const port = Number(process.env.PORT || 3000);
ensureTable()
  .then(() => app.listen(port, () => console.log(`TalentHub running at http://localhost:${port}`)))
  .catch((e) => { console.error('Cannot reach MySQL. Check DB_* in .env and run "npm run migrate".\n', e.message); process.exit(1); });
