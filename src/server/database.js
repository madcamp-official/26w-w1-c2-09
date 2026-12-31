import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export async function openDatabase() {
  if (process.env.DB_HOST) {
    const { default: mysql } = await import('mysql2/promise');
    const pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'sseudam',
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || 'sseudam',
      dateStrings: true,
      charset: 'utf8mb4',
      connectionLimit: 8,
    });
    const schema = readFileSync(new URL('./schema.mysql.sql', import.meta.url), 'utf8');
    for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
      await pool.query(statement);
    }
    return {
      async all(sql, ...params) {
        const [rows] = await pool.execute(sql, params);
        return rows;
      },
      async run(sql, ...params) {
        const [result] = await pool.execute(sql, params);
        return { id: result.insertId, changes: result.affectedRows };
      },
    };
  }

  const { DatabaseSync } = await import('node:sqlite');
  const databasePath = process.env.SQLITE_PATH || resolve('data/sseudam.sqlite');
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
  const connection = new DatabaseSync(databasePath);
  connection.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;');
  connection.exec(readFileSync(new URL('./schema.sqlite.sql', import.meta.url), 'utf8'));

  return {
    async all(sql, ...params) {
      return connection.prepare(sql).all(...params);
    },
    async run(sql, ...params) {
      const result = connection.prepare(sql).run(...params);
      return { id: Number(result.lastInsertRowid), changes: Number(result.changes) };
    },
  };
}
