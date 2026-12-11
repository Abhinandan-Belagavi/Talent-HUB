require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'talenthub',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true, // DATE columns come back as 'YYYY-MM-DD' strings
});

// rows helper: returns array of plain objects
const query = async (sql, params = []) => (await pool.query(sql, params))[0];
const one = async (sql, params = []) => (await query(sql, params))[0] || null;
const run = async (sql, params = []) => (await pool.query(sql, params))[0]; // ResultSetHeader

// run several statements atomically
async function tx(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, one, run, tx };
