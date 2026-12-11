// Per-tab sessions: the browser tab sends "Authorization: Bearer <token>".
// Only a SHA-256 hash of the token is stored in MySQL.
const crypto = require('crypto');
const db = require('../config/db');

const TTL_HOURS = 8;
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');

async function ensureTable() {
  await db.run(`CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash CHAR(64) PRIMARY KEY, role VARCHAR(20) NOT NULL, user_id INT NOT NULL,
    name VARCHAR(120) NOT NULL, expires_at DATETIME NOT NULL, INDEX idx_expires (expires_at)) ENGINE=InnoDB`);
}

async function createSession(role, uid, name) {
  const token = crypto.randomBytes(32).toString('hex');
  await db.run('INSERT INTO auth_sessions(token_hash,role,user_id,name,expires_at) VALUES(?,?,?,?,DATE_ADD(NOW(), INTERVAL ? HOUR))',
    [hash(token), role, uid, name, TTL_HOURS]);
  db.run('DELETE FROM auth_sessions WHERE expires_at < NOW()').catch(() => {}); // tidy old rows
  return token;
}

const destroySession = (token) => db.run('DELETE FROM auth_sessions WHERE token_hash=?', [hash(token)]);

// sets req.session = { role, uid, name } (or {} when not logged in) and req.token
async function loadSession(req, res, next) {
  req.session = {};
  const m = /^Bearer ([0-9a-f]{64})$/.exec(req.get('authorization') || '');
  if (m) {
    req.token = m[1];
    const s = await db.one('SELECT role, user_id uid, name FROM auth_sessions WHERE token_hash=? AND expires_at>NOW()', [hash(m[1])]);
    if (s) req.session = s;
  }
  next();
}

module.exports = { ensureTable, createSession, destroySession, loadSession };
