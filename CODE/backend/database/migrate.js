// SQLite (talenthub.db, read-only) -> MySQL. Safe to re-run.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..', '..');
const TABLES = [
  { name: 'students', pk: ['student_id'], cols: ['usn', 'name', 'email', 'password_hash', 'branch', 'cgpa', 'backlogs'] },
  { name: 'companies', pk: ['company_id'], cols: ['name', 'email', 'password_hash'] },
  { name: 'job_listings', pk: ['job_id'], cols: ['company_id', 'role', 'package_lpa', 'min_cgpa', 'max_backlogs', 'deadline'] },
  { name: 'job_allowed_branches', pk: ['job_id', 'branch'], cols: [] },
  { name: 'applications', pk: ['application_id'], cols: ['student_id', 'job_id', 'status', 'applied_on'] },
  { name: 'interview_slots', pk: ['slot_id'], cols: ['application_id', 'round', 'scheduled_at', 'venue', 'result'] },
  { name: 'offers', pk: ['offer_id'], cols: ['application_id', 'package_lpa', 'status'] },
];

(async () => {
  const dbName = process.env.DB_NAME || 'talenthub';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
    multipleStatements: true, dateStrings: true,
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4`);
  await conn.query(`USE \`${dbName}\``);
  await conn.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

  const sqlite = new DatabaseSync(path.join(ROOT, 'talenthub.db'), { readOnly: true });
  const same = (a, b) => String(a) === String(b) || (Number.isFinite(+a) && Number.isFinite(+b) && +a === +b);

  for (const t of TABLES) {
    const rows = sqlite.prepare(`SELECT * FROM ${t.name}`).all();
    let added = 0;
    for (const r of rows) {
      const [existing] = await conn.query(`SELECT * FROM ${t.name} WHERE ${t.pk.map((k) => `${k}=?`).join(' AND ')}`, t.pk.map((k) => r[k]));
      if (existing.length) {
        const bad = t.cols.find((c) => !same(existing[0][c], r[c]));
        if (bad) throw new Error(`Conflict in ${t.name} (${t.pk.map((k) => r[k]).join(',')}): column ${bad} differs. Migration stopped.`);
        continue;
      }
      const cols = [...t.pk, ...t.cols];
      await conn.query(`INSERT INTO ${t.name}(${cols.join(',')}) VALUES(?)`, [cols.map((c) => r[c])]);
      added++;
    }
    const [[{ n }]] = await conn.query(`SELECT COUNT(*) n FROM ${t.name}`);
    console.log(`${t.name.padEnd(22)} sqlite=${rows.length}  mysql=${n}  newly imported=${added}`);
    if (n < rows.length) throw new Error(`Count mismatch in ${t.name}`);
  }
  // keep AUTO_INCREMENT ahead of imported ids (InnoDB does this automatically for explicit ids)
  await conn.end();
  console.log('Migration complete.');
})().catch((e) => { console.error('Migration failed:', e.message); process.exit(1); });
