const router = require('express').Router();
const db = require('../config/db');
const { recruiter } = require('../middleware/auth');
const { jobsWithBranches } = require('./jobs');

const BRANCHES = new Set(['CSE', 'ECE', 'EEE', 'ME']);
const STATUSES = ['Applied', 'Shortlisted', 'Interview scheduled', 'Offered', 'Rejected'];

router.use('/recruiter', recruiter);

router.get('/recruiter/summary', async (req, res) => {
  const id = [req.session.uid];
  const n = async (sql) => (await db.one(sql, id)).n;
  const J = 'JOIN job_listings j USING(job_id) WHERE j.company_id=?';
  res.json({
    jobs: await n('SELECT COUNT(*) n FROM job_listings WHERE company_id=?'),
    applicants: await n(`SELECT COUNT(*) n FROM applications a ${J}`),
    shortlisted: await n(`SELECT COUNT(*) n FROM applications a ${J} AND a.status='Shortlisted'`),
    offers: await n(`SELECT COUNT(*) n FROM offers o JOIN applications a USING(application_id) ${J}`),
  });
});

router.get('/recruiter/jobs', async (req, res) =>
  res.json(await jobsWithBranches('WHERE j.company_id=?', [req.session.uid])));

router.post('/recruiter/jobs', async (req, res) => {
  const d = req.body || {};
  const branches = [...new Set((Array.isArray(d.branches) ? d.branches : []).filter((b) => BRANCHES.has(b)))];
  const pkg = Number(d.package_lpa), cg = Number(d.min_cgpa), bl = Number(d.max_backlogs || 0);
  if (!branches.length || typeof d.role !== 'string' || !d.role.trim() ||
      !Number.isFinite(pkg) || !Number.isFinite(cg) || !Number.isInteger(bl) || bl < 0)
    return res.status(400).json({ error: 'Fill role, package, CGPA and pick at least one branch.' });

  await db.tx(async (c) => {
    const [r] = await c.query(
      'INSERT INTO job_listings(company_id,role,package_lpa,min_cgpa,max_backlogs,deadline) VALUES(?,?,?,?,?,?)',
      [req.session.uid, d.role.trim(), pkg, cg, bl, d.deadline || null]);
    await c.query('INSERT INTO job_allowed_branches(job_id,branch) VALUES ?', [branches.map((b) => [r.insertId, b])]);
  });
  res.json({ ok: true });
});

router.get('/recruiter/applicants', async (req, res) =>
  res.json(await db.query(
    `SELECT a.application_id,a.status,s.name,s.usn,s.branch,s.cgpa,s.backlogs,j.role,j.package_lpa,
            (SELECT COUNT(*) FROM offers o WHERE o.application_id=a.application_id) has_offer
     FROM applications a JOIN students s USING(student_id) JOIN job_listings j USING(job_id)
     WHERE j.company_id=? ORDER BY a.application_id DESC`, [req.session.uid])));

router.post('/recruiter/applications/:aid/:action', async (req, res) => {
  const aid = Number(req.params.aid), d = req.body || {};
  const own = await db.one(
    'SELECT a.application_id FROM applications a JOIN job_listings j USING(job_id) WHERE a.application_id=? AND j.company_id=?',
    [aid, req.session.uid]);
  if (!own) return res.status(403).json({ error: 'Not your applicant.' });

  switch (req.params.action) {
    case 'status':
      if (!STATUSES.includes(d.status)) return res.status(400).json({ error: 'Bad status' });
      await db.run('UPDATE applications SET status=? WHERE application_id=?', [d.status, aid]);
      break;
    case 'interview':
      if (!(d.round && d.scheduled_at && d.venue))
        return res.status(400).json({ error: 'Round, date and venue are required.' });
      await db.tx(async (c) => {
        await c.query('INSERT INTO interview_slots(application_id,round,scheduled_at,venue) VALUES(?,?,?,?)',
          [aid, d.round, d.scheduled_at, d.venue]);
        await c.query("UPDATE applications SET status='Interview scheduled' WHERE application_id=?", [aid]);
      });
      break;
    case 'offer': {
      const pkg = Number(d.package_lpa);
      if (!Number.isFinite(pkg) || pkg <= 0) return res.status(400).json({ error: 'Offer already exists or package is invalid.' });
      try {
        await db.tx(async (c) => {
          await c.query('INSERT INTO offers(application_id,package_lpa) VALUES(?,?)', [aid, pkg]);
          await c.query("UPDATE applications SET status='Offered' WHERE application_id=?", [aid]);
        });
      } catch (e) {
        if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Offer already exists or package is invalid.' });
        throw e;
      }
      break;
    }
    default:
      return res.status(404).json({ error: 'Unknown action' });
  }
  res.json({ ok: true });
});

module.exports = router;
