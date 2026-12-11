// shared helpers for job listings
const db = require('../config/db');

async function jobsWithBranches(where = '', params = []) {
  const jobs = await db.query(
    `SELECT j.*, c.name company FROM job_listings j JOIN companies c USING(company_id) ${where} ORDER BY j.job_id DESC`, params);
  if (!jobs.length) return jobs;
  const rows = await db.query('SELECT job_id, branch FROM job_allowed_branches WHERE job_id IN (?)', [jobs.map((j) => j.job_id)]);
  for (const j of jobs) j.branches = rows.filter((r) => r.job_id === j.job_id).map((r) => r.branch);
  return jobs;
}

function reasons(j, s) {
  const r = [];
  if (s.cgpa < j.min_cgpa) r.push(`CGPA below ${j.min_cgpa}`);
  if (s.backlogs > j.max_backlogs) r.push(`Backlogs above ${j.max_backlogs}`);
  if (!j.branches.includes(s.branch)) r.push(`${s.branch} branch not allowed`);
  return r;
}

module.exports = { jobsWithBranches, reasons };
