const session = require('express-session');

const SESSION_TTL = 1000 * 60 * 60 * 4;
const CLEANUP_INTERVAL = 15 * 60 * 1000;

class MySQLSessionStore extends session.Store {
  constructor(pool) {
    super();
    this.pool = pool;
    this.cleanupTimer = setInterval(() => {
      this.removeExpired().catch((error) => {
        console.error('Failed to remove expired sessions:', error);
      });
    }, CLEANUP_INTERVAL);
    this.cleanupTimer.unref();
  }

  async initialize() {
    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS sessions (
        session_id VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
        expires BIGINT UNSIGNED NOT NULL,
        data MEDIUMTEXT NOT NULL,
        PRIMARY KEY (session_id),
        KEY idx_sessions_expires (expires)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin
    `);
    await this.removeExpired();
  }

  get(sessionId, callback) {
    const done = callback || (() => {});
    this.pool.execute(
      'SELECT data FROM sessions WHERE session_id = ? AND expires > ?',
      [sessionId, Date.now()]
    ).then(([rows]) => {
      if (!rows.length) return done(null, null);
      try {
        done(null, JSON.parse(rows[0].data));
      } catch (error) {
        done(error);
      }
    }, done);
  }

  set(sessionId, sessionData, callback) {
    const done = callback || (() => {});
    const expires = this.getExpiry(sessionData);
    if (expires <= Date.now()) return this.destroy(sessionId, done);

    this.pool.execute(
      `INSERT INTO sessions (session_id, expires, data) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE expires = VALUES(expires), data = VALUES(data)`,
      [sessionId, expires, JSON.stringify(sessionData)]
    ).then(() => done(null), done);
  }

  destroy(sessionId, callback) {
    const done = callback || (() => {});
    this.pool.execute('DELETE FROM sessions WHERE session_id = ?', [sessionId])
      .then(() => done(null), done);
  }

  touch(sessionId, sessionData, callback) {
    const done = callback || (() => {});
    this.pool.execute(
      'UPDATE sessions SET expires = ? WHERE session_id = ?',
      [this.getExpiry(sessionData), sessionId]
    ).then(() => done(null), done);
  }

  close() {
    clearInterval(this.cleanupTimer);
  }

  getExpiry(sessionData) {
    const cookieExpiry = sessionData.cookie && sessionData.cookie.expires;
    const parsedExpiry = cookieExpiry ? new Date(cookieExpiry).getTime() : NaN;
    return Number.isFinite(parsedExpiry) ? parsedExpiry : Date.now() + SESSION_TTL;
  }

  async removeExpired() {
    await this.pool.execute('DELETE FROM sessions WHERE expires <= ?', [Date.now()]);
  }
}

module.exports = MySQLSessionStore;
