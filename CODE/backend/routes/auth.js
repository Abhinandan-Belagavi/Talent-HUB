const router = require('express').Router();
const db = require('../config/db');
const { hashPassword, verifyPassword } = require('../services/authService');
const { createSession, destroySession } = require('../middleware/session');

const BRANCHES = new Set(['CSE', 'ECE', 'EEE', 'ME']);

router.get('/me', (req, res) => {
  if (!req.session.role) return res.json({ role: null });
  res.json({ role: req.session.role, name: req.session.name });
});

router.post('/register', async (req, res) => {
  const d = req.body || {};
  const cgpa = Number(d.cgpa), backlogs = Number(d.backlogs);
  const valid =
    ['usn', 'name', 'email', 'password'].every((k) => typeof d[k] === 'string' && d[k].trim()) &&
    d.password.length >= 6 && Number.isFinite(cgpa) && cgpa >= 0 && cgpa <= 10 &&
    Number.isInteger(backlogs) && backlogs >= 0 && BRANCHES.has(d.branch);
  if (!valid) return res.status(400).json({ error: 'Check the form: password needs 6+ characters, CGPA 0-10.' });

  const email = d.email.trim().toLowerCase();
  if (await db.one('SELECT 1 x FROM companies WHERE email=? UNION SELECT 1 FROM students WHERE email=?', [email, email]))
    return res.status(409).json({ error: 'That email is already registered.' });
  try {
    const r = await db.run(
      'INSERT INTO students(usn,name,email,password_hash,branch,cgpa,backlogs) VALUES(?,?,?,?,?,?,?)',
      [d.usn.trim().toUpperCase(), d.name.trim(), email, await hashPassword(d.password), d.branch, cgpa, backlogs]);
    const token = await createSession('student', r.insertId, d.name.trim());
    res.json({ ok: true, role: 'student', token });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That USN or email is already registered.' });
    throw e;
  }
});

router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  for (const [role, table, key] of [['student', 'students', 'student_id'], ['recruiter', 'companies', 'company_id']]) {
    const u = await db.one(`SELECT * FROM ${table} WHERE email=?`, [email]);
    if (u && (await verifyPassword(password, u.password_hash))) {
      const token = await createSession(role, u[key], u.name); // a NEW session for this tab only
      return res.json({ ok: true, role, token });
    }
  }
  res.status(401).json({ error: 'Wrong email or password.' });
});

// logs out only the tab that sent this token; other tabs stay signed in
router.post('/logout', async (req, res) => {
  if (req.token) await destroySession(req.token);
  res.json({ ok: true });
});

module.exports = router;
