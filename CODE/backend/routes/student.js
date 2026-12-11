const router = require('express').Router();
const db = require('../config/db');
const { student } = require('../middleware/auth');
const { jobsWithBranches, reasons } = require('./jobs');

// only guard the student routes (this router is mounted on /api next to the recruiter routes)
router.use(['/student', '/jobs', '/apply', '/applications', '/interviews', '/offers'], student);
const me = (req) => db.one('SELECT * FROM students WHERE student_id=?', [req.session.uid]);

router.get('/student', async (req, res) => {
  const { password_hash, ...s } = await me(req);
  res.json(s);
});

router.get('/jobs', async (req, res) => {
  const s = await me(req);
  const done = new Set((await db.query('SELECT job_id FROM applications WHERE student_id=?', [s.student_id])).map((x) => x.job_id));
  const jobs = await jobsWithBranches();
  for (const j of jobs) { j.reasons = reasons(j, s); j.applied = done.has(j.job_id); }
  res.json(jobs);
});

router.post('/apply', async (req, res) => {
  const s = await me(req);
  const [job] = await jobsWithBranches('WHERE j.job_id=?', [Number(req.body?.job_id)]);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  if (reasons(job, s).length) return res.status(403).json({ error: 'You are not eligible for this job.' });
  try {
    await db.run('INSERT INTO applications(student_id,job_id) VALUES(?,?)', [s.student_id, job.job_id]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'You already applied.' });
    throw e;
  }
  res.json({ ok: true });
});

router.get('/applications', async (req, res) =>
  res.json(await db.query(
    `SELECT a.application_id,a.status,a.applied_on,c.name company,j.role FROM applications a
     JOIN job_listings j USING(job_id) JOIN companies c USING(company_id)
     WHERE a.student_id=? ORDER BY a.application_id DESC`, [req.session.uid])));

router.get('/interviews', async (req, res) =>
  res.json(await db.query(
    `SELECT i.*,c.name company FROM interview_slots i JOIN applications a USING(application_id)
     JOIN job_listings j USING(job_id) JOIN companies c USING(company_id)
     WHERE a.student_id=? ORDER BY i.scheduled_at`, [req.session.uid])));

router.get('/offers', async (req, res) =>
  res.json(await db.query(
    `SELECT o.*,c.name company,j.role FROM offers o JOIN applications a USING(application_id)
     JOIN job_listings j USING(job_id) JOIN companies c USING(company_id)
     WHERE a.student_id=?`, [req.session.uid])));

router.post('/offers/:oid/respond', async (req, res) => {
  const status = req.body?.status;
  const o = await db.one(
    'SELECT o.offer_id,o.status FROM offers o JOIN applications a USING(application_id) WHERE o.offer_id=? AND a.student_id=?',
    [Number(req.params.oid), req.session.uid]);
  if (!o || !['Accepted', 'Declined'].includes(status) || o.status !== 'Pending')
    return res.status(400).json({ error: 'Cannot update this offer.' });
  await db.run('UPDATE offers SET status=? WHERE offer_id=?', [status, o.offer_id]);
  res.json({ ok: true });
});

module.exports = router;
