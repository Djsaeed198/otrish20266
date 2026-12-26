/**
 * لایه دیتابیس — MongoDB Atlas / MySQL / SQLite
 *
 * انتخاب خودکار بر اساس متغیرهای محیطی:
 *   MONGODB_URI  → MongoDB (مثلاً MongoDB Atlas)
 *   DB_HOST      → MySQL
 *   هیچ‌کدام      → فایل SQLite در مسیر DB_FILE
 */
import fs from 'node:fs';
import path from 'node:path';

/* ---------- فیلتر مشترک خبر (SQLite و MySQL) ---------- */
function newsFilter(opts = {}) {
  const where = [];
  const params = [];
  if (opts.status) { where.push('status = ?'); params.push(opts.status); }
  if (opts.category) { where.push('category = ?'); params.push(opts.category); }
  if (opts.q) {
    where.push('(title LIKE ? OR excerpt LIKE ?)');
    params.push('%' + opts.q + '%', '%' + opts.q + '%');
  }
  /* خبر زمان‌بندی‌شده تا رسیدن تاریخش در سایت دیده نمی‌شود. */
  if (opts.publishedBefore) {
    where.push("(published_at IS NULL OR published_at = '' OR published_at <= ?)");
    params.push(opts.publishedBefore);
  }
  if (opts.publishedAfter) {
    where.push("(published_at IS NOT NULL AND published_at <> '' AND published_at > ?)");
    params.push(opts.publishedAfter);
  }
  return { sql: where.length ? ' WHERE ' + where.join(' AND ') : '', params };
}

function newsOrder(sort) {
  if (sort === 'views') return ' ORDER BY views DESC, published_at DESC';
  if (sort === 'old') return ' ORDER BY published_at ASC';
  return ' ORDER BY published_at DESC';
}

const NEWS_EDITABLE_FIELDS = [
  'slug', 'title', 'excerpt', 'content', 'category', 'category_label', 'cover',
  'source_name', 'source_url', 'published_at', 'status', 'origin', 'views', 'edited', 'updated_at'
];

/* ---------------- SQLite ---------------- */
async function createSqlite() {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch (err) {
    throw new Error('ماژول node:sqlite در این نسخه Node موجود نیست. یا Node را ارتقا دهید یا MONGODB_URI / DB_HOST را تنظیم کنید.');
  }
  const file = process.env.DB_FILE || './data/app.db';
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(path.resolve(file));
  db.exec('PRAGMA journal_mode = WAL;');

  return {
    dialect: 'sqlite',
    async init() {
      db.exec(`
        CREATE TABLE IF NOT EXISTS requests (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          phone TEXT NOT NULL,
          route TEXT,
          route_title TEXT,
          status TEXT,
          score INTEGER,
          need INTEGER,
          docs_missing INTEGER,
          message TEXT,
          profile TEXT,
          follow_state TEXT NOT NULL DEFAULT 'new',
          created_at INTEGER NOT NULL,
          ip TEXT,
          ua TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_requests_created ON requests(created_at DESC);
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS login_attempts (
          ip TEXT NOT NULL,
          ts INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_attempts_ip ON login_attempts(ip, ts);
        CREATE TABLE IF NOT EXISTS dia_leads (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT NOT NULL UNIQUE,
          kind TEXT NOT NULL,
          name TEXT,
          phone TEXT,
          email TEXT,
          topic TEXT,
          message TEXT,
          profile TEXT,
          score INTEGER,
          source TEXT,
          path TEXT,
          utm TEXT,
          ip TEXT,
          ua TEXT,
          consent INTEGER NOT NULL DEFAULT 0,
          fingerprint TEXT,
          sheet_synced INTEGER NOT NULL DEFAULT 0,
          sheet_error TEXT,
          follow TEXT NOT NULL DEFAULT 'new',
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_dia_leads_created ON dia_leads(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_dia_leads_kind ON dia_leads(kind, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_dia_leads_fp ON dia_leads(fingerprint, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_dia_leads_email ON dia_leads(email, created_at DESC);
        CREATE TABLE IF NOT EXISTS after_arrival_leads (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          phone TEXT NOT NULL,
          city TEXT,
          service TEXT,
          source TEXT,
          path TEXT,
          ip TEXT,
          ua TEXT,
          follow_state TEXT NOT NULL DEFAULT 'new',
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_after_arrival_created ON after_arrival_leads(created_at DESC);
        CREATE TABLE IF NOT EXISTS needs_submissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT NOT NULL UNIQUE,
          business TEXT NOT NULL,
          category TEXT,
          city TEXT,
          address TEXT,
          phone TEXT,
          website TEXT,
          email TEXT,
          message TEXT,
          follow_state TEXT NOT NULL DEFAULT 'new',
          created_at INTEGER NOT NULL,
          ip TEXT,
          ua TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_needs_submissions_created ON needs_submissions(created_at DESC);
        CREATE TABLE IF NOT EXISTS contact_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          topic TEXT,
          message TEXT,
          source TEXT,
          follow_state TEXT NOT NULL DEFAULT 'new',
          created_at INTEGER NOT NULL,
          ip TEXT,
          ua TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON contact_messages(created_at DESC);
        CREATE TABLE IF NOT EXISTS admission_applicants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT NOT NULL UNIQUE,
          track TEXT NOT NULL DEFAULT 'study',
          name TEXT NOT NULL,
          email TEXT,
          phone TEXT,
          level TEXT,
          field TEXT,
          target TEXT,
          gpa REAL,
          de INTEGER,
          en INTEGER,
          budget REAL,
          city TEXT,
          utype TEXT,
          results TEXT,
          note TEXT,
          checklist TEXT,
          check_json TEXT,
          final_at INTEGER,
          follow_state TEXT NOT NULL DEFAULT 'new',
          created_at INTEGER NOT NULL,
          ip TEXT,
          ua TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_admission_applicants_created ON admission_applicants(created_at DESC);
        CREATE TABLE IF NOT EXISTS news_articles (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          slug TEXT NOT NULL UNIQUE,
          title TEXT NOT NULL,
          excerpt TEXT,
          content TEXT,
          category TEXT,
          category_label TEXT,
          cover TEXT,
          source_name TEXT,
          source_url TEXT,
          published_at TEXT,
          status TEXT NOT NULL DEFAULT 'published',
          origin TEXT NOT NULL DEFAULT 'auto',
          views INTEGER NOT NULL DEFAULT 0,
          edited INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_news_status_pub ON news_articles(status, published_at DESC);
        CREATE TABLE IF NOT EXISTS app_settings (
          name TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
      try { db.exec('ALTER TABLE requests ADD COLUMN note TEXT'); } catch (err) { /* ستون از قبل وجود دارد */ }
      /* پایگاه‌های قدیمی‌تر ستون «وضعیت پیگیری» لیدهای دیاکو را ندارند. */
      try { db.exec("ALTER TABLE dia_leads ADD COLUMN follow TEXT NOT NULL DEFAULT 'new'"); } catch (err) { /* ستون از قبل وجود دارد */ }
      try { db.exec('ALTER TABLE admission_applicants ADD COLUMN checklist TEXT'); } catch (err) { /* ستون از قبل وجود دارد */ }
      try { db.exec('ALTER TABLE admission_applicants ADD COLUMN check_json TEXT'); } catch (err) { /* ستون از قبل وجود دارد */ }
      try { db.exec('ALTER TABLE admission_applicants ADD COLUMN final_at INTEGER'); } catch (err) { /* ستون از قبل وجود دارد */ }
      try { db.exec("ALTER TABLE admission_applicants ADD COLUMN track TEXT NOT NULL DEFAULT 'study'"); } catch (err) { /* ستون از قبل وجود دارد */ }
    },
    async insertRequest(row) {
      const result = db.prepare(
        `INSERT INTO requests (code, name, phone, route, route_title, status, score, need, docs_missing, message, profile, created_at, ip, ua)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        row.code, row.name, row.phone, row.route, row.route_title, row.status,
        row.score, row.need, row.docs_missing, row.message, row.profile,
        row.created_at, row.ip, row.ua
      );
      return { lastId: Number(result.lastInsertRowid || 0), changes: Number(result.changes || 0) };
    },
    async insertDiaLead(row) {
      const result = db.prepare(
        `INSERT INTO dia_leads (code, kind, name, phone, email, topic, message, profile, score, source, path, utm, ip, ua, consent, fingerprint, sheet_synced, sheet_error, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        row.code, row.kind, row.name, row.phone, row.email, row.topic, row.message,
        row.profile, row.score, row.source, row.path, row.utm, row.ip, row.ua,
        row.consent ? 1 : 0, row.fingerprint, row.sheet_synced ? 1 : 0,
        row.sheet_error || null, row.created_at
      );
      return { lastId: Number(result.lastInsertRowid || 0), changes: Number(result.changes || 0) };
    },
    async findRecentDiaLead(fingerprint, since) {
      return db.prepare('SELECT * FROM dia_leads WHERE fingerprint = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1').get(fingerprint, since);
    },
    async findDiaLeadByEmail(email, since) {
      return db.prepare('SELECT * FROM dia_leads WHERE kind = ? AND email = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1').get('newsletter', email, since);
    },
    async listDiaLeads(kind, limit) {
      if (kind && kind !== 'all') {
        return db.prepare('SELECT * FROM dia_leads WHERE kind = ? ORDER BY created_at DESC LIMIT ?').all(kind, limit);
      }
      return db.prepare('SELECT * FROM dia_leads ORDER BY created_at DESC LIMIT ?').all(limit);
    },
    async markDiaLeadSheet(id, synced, error) {
      const result = db.prepare('UPDATE dia_leads SET sheet_synced = ?, sheet_error = ? WHERE id = ?')
        .run(synced ? 1 : 0, error ? String(error).slice(0, 400) : null, id);
      return { changes: Number(result.changes || 0) };
    },
    async setDiaLeadFollowState(code, state) {
      const result = db.prepare('UPDATE dia_leads SET follow = ? WHERE code = ?').run(state, code);
      return { changes: Number(result.changes || 0) };
    },
    async countRecentRequests(ip, since) {
      const row = db.prepare('SELECT COUNT(*) AS c FROM requests WHERE ip = ? AND created_at > ?').get(ip, since);
      return Number(row && row.c || 0);
    },
    async listRequests(limit) {
      return db.prepare('SELECT * FROM requests ORDER BY created_at DESC LIMIT ?').all(limit);
    },
    async insertAfterArrivalLead(row) {
      const result = db.prepare(
        `INSERT INTO after_arrival_leads (code, name, phone, city, service, source, path, ip, ua, follow_state, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(row.code, row.name, row.phone, row.city, row.service, row.source, row.path, row.ip, row.ua, row.follow_state || 'new', row.created_at);
      return { lastId: Number(result.lastInsertRowid || 0), changes: Number(result.changes || 0) };
    },
    async listAfterArrivalLeads(limit) {
      return db.prepare('SELECT * FROM after_arrival_leads ORDER BY created_at DESC LIMIT ?').all(limit);
    },
    async setAfterArrivalFollowState(code, state) {
      const result = db.prepare('UPDATE after_arrival_leads SET follow_state = ? WHERE code = ?').run(state, code);
      return { changes: Number(result.changes || 0) };
    },
    async insertNeedsSubmission(row) {
      const result = db.prepare(
        `INSERT INTO needs_submissions (code, business, category, city, address, phone, website, email, message, follow_state, created_at, ip, ua)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(row.code, row.business, row.category, row.city, row.address, row.phone, row.website, row.email, row.message, row.follow_state || 'new', row.created_at, row.ip, row.ua);
      return { lastId: Number(result.lastInsertRowid || 0), changes: Number(result.changes || 0) };
    },
    async listNeedsSubmissions(limit) {
      return db.prepare('SELECT * FROM needs_submissions ORDER BY created_at DESC LIMIT ?').all(limit);
    },
    async setNeedsSubmissionState(code, state) {
      const result = db.prepare('UPDATE needs_submissions SET follow_state = ? WHERE code = ?').run(state, code);
      return { changes: Number(result.changes || 0) };
    },
    async deleteNeedsSubmission(code) {
      const result = db.prepare('DELETE FROM needs_submissions WHERE code = ?').run(code);
      return { changes: Number(result.changes || 0) };
    },
    async insertContactMessage(row) {
      const result = db.prepare(
        `INSERT INTO contact_messages (code, name, topic, message, source, follow_state, created_at, ip, ua)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(row.code, row.name, row.topic, row.message, row.source, row.follow_state || 'new', row.created_at, row.ip, row.ua);
      return { lastId: Number(result.lastInsertRowid || 0), changes: Number(result.changes || 0) };
    },
    async listContactMessages(limit) {
      return db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT ?').all(limit);
    },
    async setContactMessageState(code, state) {
      const result = db.prepare('UPDATE contact_messages SET follow_state = ? WHERE code = ?').run(state, code);
      return { changes: Number(result.changes || 0) };
    },
    async deleteContactMessage(code) {
      const result = db.prepare('DELETE FROM contact_messages WHERE code = ?').run(code);
      return { changes: Number(result.changes || 0) };
    },
    async insertAdmissionApplicant(row) {
      const result = db.prepare(
        `INSERT INTO admission_applicants (code, track, name, email, phone, level, field, target, gpa, de, en, budget, city, utype, results, note, follow_state, created_at, ip, ua)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(row.code, row.track || 'study', row.name, row.email, row.phone, row.level, row.field, row.target, row.gpa, row.de, row.en, row.budget, row.city, row.utype, row.results, row.note, row.follow_state || 'new', row.created_at, row.ip, row.ua);
      return { lastId: Number(result.lastInsertRowid || 0), changes: Number(result.changes || 0) };
    },
    async listAdmissionApplicants(limit) {
      return db.prepare('SELECT * FROM admission_applicants ORDER BY created_at DESC LIMIT ?').all(limit);
    },
    async setAdmissionApplicantState(code, state) {
      const result = db.prepare('UPDATE admission_applicants SET follow_state = ? WHERE code = ?').run(state, code);
      return { changes: Number(result.changes || 0) };
    },
    async setAdmissionApplicantChecklist(code, json) {
      const result = db.prepare('UPDATE admission_applicants SET checklist = ? WHERE code = ?').run(json, code);
      return { changes: Number(result.changes || 0) };
    },
    async setAdmissionApplicantCheck(code, json) {
      const result = db.prepare('UPDATE admission_applicants SET check_json = ? WHERE code = ?').run(json, code);
      return { changes: Number(result.changes || 0) };
    },
    async setAdmissionApplicantFinal(code, at) {
      const result = db.prepare('UPDATE admission_applicants SET final_at = ? WHERE code = ?').run(at, code);
      return { changes: Number(result.changes || 0) };
    },
    async setAdmissionApplicantField(code, field) {
      const result = db.prepare('UPDATE admission_applicants SET field = ? WHERE code = ?').run(field, code);
      return { changes: Number(result.changes || 0) };
    },
    async deleteAdmissionApplicant(code) {
      const result = db.prepare('DELETE FROM admission_applicants WHERE code = ?').run(code);
      return { changes: Number(result.changes || 0) };
    },
    async getSetting(name) {
      return db.prepare('SELECT name, value FROM app_settings WHERE name = ?').get(name);
    },
    async setSetting(name, value) {
      db.prepare('INSERT INTO app_settings (name, value, updated_at) VALUES (?, ?, ?) '
        + 'ON CONFLICT(name) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
        .run(name, value, Date.now());
      return { changes: 1 };
    },
    /* ---------- آرشیو خبرهای سایت ---------- */
    async insertNewsArticle(row) {
      const result = db.prepare(
        `INSERT OR IGNORE INTO news_articles
          (slug, title, excerpt, content, category, category_label, cover, source_name, source_url, published_at, status, origin, views, edited, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(row.slug, row.title, row.excerpt || '', row.content || '', row.category || 'top',
        row.category_label || '', row.cover || '', row.source_name || '', row.source_url || '',
        row.published_at || '', row.status || 'published', row.origin || 'auto',
        Number(row.views || 0), row.edited ? 1 : 0, row.created_at, row.updated_at);
      return { lastId: Number(result.lastInsertRowid || 0), changes: Number(result.changes || 0) };
    },
    async listNewsArticles(opts = {}) {
      const filter = newsFilter(opts);
      const limit = Math.max(1, Math.min(500, Number(opts.limit || 200)));
      const offset = Math.max(0, Number(opts.offset || 0));
      return db.prepare('SELECT * FROM news_articles' + filter.sql + newsOrder(opts.sort) + ' LIMIT ? OFFSET ?')
        .all(...filter.params, limit, offset);
    },
    async countNewsArticles(opts = {}) {
      const filter = newsFilter(opts);
      const row = db.prepare('SELECT COUNT(*) AS c FROM news_articles' + filter.sql).get(...filter.params);
      return Number(row && row.c || 0);
    },
    async getNewsArticleBySlug(slug) {
      return db.prepare('SELECT * FROM news_articles WHERE slug = ?').get(slug);
    },
    async getNewsArticleById(id) {
      return db.prepare('SELECT * FROM news_articles WHERE id = ?').get(Number(id));
    },
    async updateNewsArticle(id, patch) {
      const sets = [];
      const params = [];
      for (const key of NEWS_EDITABLE_FIELDS) {
        if (patch[key] === undefined) continue;
        sets.push(key + ' = ?');
        params.push(patch[key]);
      }
      if (!sets.length) return { changes: 0 };
      params.push(Number(id));
      const result = db.prepare('UPDATE news_articles SET ' + sets.join(', ') + ' WHERE id = ?').run(...params);
      return { changes: Number(result.changes || 0) };
    },
    async bumpNewsArticleViews(slug) {
      const result = db.prepare('UPDATE news_articles SET views = views + 1 WHERE slug = ?').run(slug);
      return { changes: Number(result.changes || 0) };
    },
    async listRelatedNewsArticles(slug, category, limit) {
      const take = Math.max(1, Math.min(12, Number(limit || 3)));
      const nowIso = new Date().toISOString();
      const live = "status = 'published' AND slug <> ? AND (published_at IS NULL OR published_at = '' OR published_at <= ?)";
      const rows = category
        ? db.prepare('SELECT * FROM news_articles WHERE ' + live + ' AND category = ? ORDER BY published_at DESC LIMIT ?').all(slug, nowIso, category, take)
        : [];
      if (rows.length) return rows;
      return db.prepare('SELECT * FROM news_articles WHERE ' + live + ' ORDER BY published_at DESC LIMIT ?').all(slug, nowIso, take);
    },
    async findRequestByCode(code) {
      return db.prepare('SELECT * FROM requests WHERE code = ?').get(code);
    },
    async setNote(id, note) {
      const result = db.prepare('UPDATE requests SET note = ? WHERE id = ?').run(note, id);
      return { changes: Number(result.changes || 0) };
    },
    async setFollowState(id, state) {
      const result = db.prepare('UPDATE requests SET follow_state = ? WHERE id = ?').run(state, id);
      return { changes: Number(result.changes || 0) };
    },
    async deleteRequest(id) {
      const result = db.prepare('DELETE FROM requests WHERE id = ?').run(id);
      return { changes: Number(result.changes || 0) };
    },
    async getSession(hash) {
      return db.prepare('SELECT expires_at FROM sessions WHERE token = ?').get(hash);
    },
    async insertSession(hash, createdAt, expiresAt) {
      db.prepare('INSERT OR REPLACE INTO sessions (token, created_at, expires_at) VALUES (?, ?, ?)').run(hash, createdAt, expiresAt);
    },
    async deleteExpiredSessions(now) {
      db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
    },
    async deleteSession(hash) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(hash);
    },
    async deleteAllSessions() {
      const r = db.prepare('DELETE FROM sessions').run();
      return Number(r.changes || 0);
    },
    async countRecentAttempts(ip, since) {
      const row = db.prepare('SELECT COUNT(*) AS c FROM login_attempts WHERE ip = ? AND ts > ?').get(ip, since);
      return Number(row && row.c || 0);
    },
    async addAttempt(ip, ts) {
      db.prepare('INSERT INTO login_attempts (ip, ts) VALUES (?, ?)').run(ip, ts);
    },
    async clearAttempts(ip) {
      db.prepare('DELETE FROM login_attempts WHERE ip = ?').run(ip);
    }
  };
}

/* ---------------- MySQL ---------------- */
async function createMysql() {
  const mysql = (await import('mysql2/promise')).default;
  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USERNAME || process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || process.env.DB_NAME,
    connectionLimit: 5,
    charset: 'utf8mb4',
    timezone: 'Z'
  });

  return {
    dialect: 'mysql',
    async init() {
      await pool.query(`CREATE TABLE IF NOT EXISTS requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(32) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        phone VARCHAR(24) NOT NULL,
        route VARCHAR(80),
        route_title VARCHAR(160),
        status VARCHAR(12),
        score INT NULL,
        need INT NULL,
        docs_missing INT NULL,
        message VARCHAR(1000),
        profile TEXT,
        follow_state VARCHAR(12) NOT NULL DEFAULT 'new',
        created_at BIGINT NOT NULL,
        ip VARCHAR(64),
        ua VARCHAR(255),
        INDEX idx_requests_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

      await pool.query(`CREATE TABLE IF NOT EXISTS sessions (
        token CHAR(64) PRIMARY KEY,
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

      await pool.query(`CREATE TABLE IF NOT EXISTS login_attempts (
        ip VARCHAR(64) NOT NULL,
        ts BIGINT NOT NULL,
        INDEX idx_attempts_ip (ip, ts)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await pool.query(`CREATE TABLE IF NOT EXISTS dia_leads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(40) NOT NULL UNIQUE,
        kind VARCHAR(24) NOT NULL,
        name VARCHAR(160),
        phone VARCHAR(32),
        email VARCHAR(200),
        topic VARCHAR(200),
        message TEXT,
        profile TEXT,
        score INT NULL,
        source VARCHAR(200),
        path VARCHAR(300),
        utm VARCHAR(500),
        ip VARCHAR(64),
        ua VARCHAR(255),
        consent TINYINT NOT NULL DEFAULT 0,
        fingerprint CHAR(64),
        sheet_synced TINYINT NOT NULL DEFAULT 0,
        sheet_error VARCHAR(500),
        follow VARCHAR(12) NOT NULL DEFAULT 'new',
        created_at BIGINT NOT NULL,
        INDEX idx_dia_leads_created (created_at),
        INDEX idx_dia_leads_kind (kind, created_at),
        INDEX idx_dia_leads_fp (fingerprint, created_at),
        INDEX idx_dia_leads_email (email, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await pool.query("ALTER TABLE dia_leads ADD COLUMN IF NOT EXISTS follow VARCHAR(12) NOT NULL DEFAULT 'new'");
      await pool.query(`CREATE TABLE IF NOT EXISTS after_arrival_leads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(80) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        phone VARCHAR(32) NOT NULL,
        city VARCHAR(120),
        service VARCHAR(160),
        source VARCHAR(200),
        path VARCHAR(300),
        ip VARCHAR(64),
        ua VARCHAR(255),
        follow_state VARCHAR(12) NOT NULL DEFAULT 'new',
        created_at BIGINT NOT NULL,
        INDEX idx_after_arrival_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await pool.query(`CREATE TABLE IF NOT EXISTS needs_submissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(80) NOT NULL UNIQUE,
        business VARCHAR(200) NOT NULL,
        category VARCHAR(120),
        city VARCHAR(120),
        address VARCHAR(400),
        phone VARCHAR(40),
        website VARCHAR(400),
        email VARCHAR(160),
        message TEXT,
        follow_state VARCHAR(12) NOT NULL DEFAULT 'new',
        created_at BIGINT NOT NULL,
        ip VARCHAR(64),
        ua VARCHAR(255),
        INDEX idx_needs_submissions_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await pool.query(`CREATE TABLE IF NOT EXISTS contact_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(80) NOT NULL UNIQUE,
        name VARCHAR(160) NOT NULL,
        topic VARCHAR(200),
        message TEXT,
        source VARCHAR(300),
        follow_state VARCHAR(12) NOT NULL DEFAULT 'new',
        created_at BIGINT NOT NULL,
        ip VARCHAR(64),
        ua VARCHAR(255),
        INDEX idx_contact_messages_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await pool.query(`CREATE TABLE IF NOT EXISTS admission_applicants (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(80) NOT NULL UNIQUE,
        track VARCHAR(20) NOT NULL DEFAULT 'study',
        name VARCHAR(200) NOT NULL,
        email VARCHAR(200),
        phone VARCHAR(40),
        level VARCHAR(20),
        field VARCHAR(40),
        target VARCHAR(20),
        gpa DOUBLE,
        de INT,
        en INT,
        budget DOUBLE,
        city VARCHAR(120),
        utype VARCHAR(60),
        results MEDIUMTEXT,
        note TEXT,
        checklist TEXT,
        check_json TEXT,
        final_at BIGINT NULL,
        follow_state VARCHAR(12) NOT NULL DEFAULT 'new',
        created_at BIGINT NOT NULL,
        ip VARCHAR(64),
        ua VARCHAR(255),
        INDEX idx_admission_applicants_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await pool.query(`CREATE TABLE IF NOT EXISTS news_articles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(300) NOT NULL UNIQUE,
        title VARCHAR(400) NOT NULL,
        excerpt TEXT,
        content LONGTEXT,
        category VARCHAR(60),
        category_label VARCHAR(160),
        cover VARCHAR(400),
        source_name VARCHAR(200),
        source_url VARCHAR(600),
        published_at VARCHAR(40),
        status VARCHAR(20) NOT NULL DEFAULT 'published',
        origin VARCHAR(20) NOT NULL DEFAULT 'auto',
        views INT NOT NULL DEFAULT 0,
        edited TINYINT NOT NULL DEFAULT 0,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        INDEX idx_news_status_pub (status, published_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await pool.query(`CREATE TABLE IF NOT EXISTS app_settings (
        name VARCHAR(80) PRIMARY KEY,
        value LONGTEXT NOT NULL,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      try { await pool.query('ALTER TABLE requests ADD COLUMN note VARCHAR(1000) NULL'); } catch (err) { /* ستون از قبل وجود دارد */ }
      try { await pool.query('ALTER TABLE admission_applicants ADD COLUMN checklist TEXT NULL'); } catch (err) { /* ستون از قبل وجود دارد */ }
      try { await pool.query('ALTER TABLE admission_applicants ADD COLUMN check_json TEXT NULL'); } catch (err) { /* ستون از قبل وجود دارد */ }
      try { await pool.query('ALTER TABLE admission_applicants ADD COLUMN final_at BIGINT NULL'); } catch (err) { /* ستون از قبل وجود دارد */ }
      try { await pool.query("ALTER TABLE admission_applicants ADD COLUMN track VARCHAR(20) NOT NULL DEFAULT 'study'"); } catch (err) { /* ستون از قبل وجود دارد */ }
    },
    async insertRequest(row) {
      const [result] = await pool.query(
        `INSERT INTO requests (code, name, phone, route, route_title, status, score, need, docs_missing, message, profile, created_at, ip, ua)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [row.code, row.name, row.phone, row.route, row.route_title, row.status,
          row.score, row.need, row.docs_missing, row.message, row.profile,
          row.created_at, row.ip, row.ua]
      );
      return { lastId: Number(result.insertId || 0), changes: Number(result.affectedRows || 0) };
    },
    async insertDiaLead(row) {
      const [result] = await pool.query(
        `INSERT INTO dia_leads (code, kind, name, phone, email, topic, message, profile, score, source, path, utm, ip, ua, consent, fingerprint, sheet_synced, sheet_error, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [row.code, row.kind, row.name, row.phone, row.email, row.topic, row.message,
          row.profile, row.score, row.source, row.path, row.utm, row.ip, row.ua,
          row.consent ? 1 : 0, row.fingerprint, row.sheet_synced ? 1 : 0,
          row.sheet_error || null, row.created_at]
      );
      return { lastId: Number(result.insertId || 0), changes: Number(result.affectedRows || 0) };
    },
    async findRecentDiaLead(fingerprint, since) {
      const [rows] = await pool.query('SELECT * FROM dia_leads WHERE fingerprint = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1', [fingerprint, since]);
      return rows && rows[0] ? rows[0] : undefined;
    },
    async findDiaLeadByEmail(email, since) {
      const [rows] = await pool.query('SELECT * FROM dia_leads WHERE kind = ? AND email = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1', ['newsletter', email, since]);
      return rows && rows[0] ? rows[0] : undefined;
    },
    async listDiaLeads(kind, limit) {
      if (kind && kind !== 'all') {
        const [rows] = await pool.query('SELECT * FROM dia_leads WHERE kind = ? ORDER BY created_at DESC LIMIT ?', [kind, limit]);
        return rows;
      }
      const [rows] = await pool.query('SELECT * FROM dia_leads ORDER BY created_at DESC LIMIT ?', [limit]);
      return rows;
    },
    async markDiaLeadSheet(id, synced, error) {
      const [result] = await pool.query('UPDATE dia_leads SET sheet_synced = ?, sheet_error = ? WHERE id = ?', [synced ? 1 : 0, error ? String(error).slice(0, 400) : null, id]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async setDiaLeadFollowState(code, state) {
      const [result] = await pool.query('UPDATE dia_leads SET follow = ? WHERE code = ?', [state, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async countRecentRequests(ip, since) {
      const [rows] = await pool.query('SELECT COUNT(*) AS c FROM requests WHERE ip = ? AND created_at > ?', [ip, since]);
      return Number(rows && rows[0] && rows[0].c || 0);
    },
    async listRequests(limit) {
      const [rows] = await pool.query('SELECT * FROM requests ORDER BY created_at DESC LIMIT ?', [limit]);
      return rows;
    },
    async insertAfterArrivalLead(row) {
      const [result] = await pool.query(
        `INSERT INTO after_arrival_leads (code, name, phone, city, service, source, path, ip, ua, follow_state, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [row.code, row.name, row.phone, row.city, row.service, row.source, row.path, row.ip, row.ua, row.follow_state || 'new', row.created_at]
      );
      return { lastId: Number(result.insertId || 0), changes: Number(result.affectedRows || 0) };
    },
    async listAfterArrivalLeads(limit) {
      const [rows] = await pool.query('SELECT * FROM after_arrival_leads ORDER BY created_at DESC LIMIT ?', [limit]);
      return rows;
    },
    async setAfterArrivalFollowState(code, state) {
      const [result] = await pool.query('UPDATE after_arrival_leads SET follow_state = ? WHERE code = ?', [state, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async insertNeedsSubmission(row) {
      const [result] = await pool.query(
        `INSERT INTO needs_submissions (code, business, category, city, address, phone, website, email, message, follow_state, created_at, ip, ua)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [row.code, row.business, row.category, row.city, row.address, row.phone, row.website, row.email, row.message, row.follow_state || 'new', row.created_at, row.ip, row.ua]
      );
      return { lastId: Number(result.insertId || 0), changes: Number(result.affectedRows || 0) };
    },
    async listNeedsSubmissions(limit) {
      const [rows] = await pool.query('SELECT * FROM needs_submissions ORDER BY created_at DESC LIMIT ?', [limit]);
      return rows;
    },
    async setNeedsSubmissionState(code, state) {
      const [result] = await pool.query('UPDATE needs_submissions SET follow_state = ? WHERE code = ?', [state, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async deleteNeedsSubmission(code) {
      const [result] = await pool.query('DELETE FROM needs_submissions WHERE code = ?', [code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async insertContactMessage(row) {
      const [result] = await pool.query(
        `INSERT INTO contact_messages (code, name, topic, message, source, follow_state, created_at, ip, ua)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [row.code, row.name, row.topic, row.message, row.source, row.follow_state || 'new', row.created_at, row.ip, row.ua]
      );
      return { lastId: Number(result.insertId || 0), changes: Number(result.affectedRows || 0) };
    },
    async listContactMessages(limit) {
      const [rows] = await pool.query('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT ?', [limit]);
      return rows;
    },
    async setContactMessageState(code, state) {
      const [result] = await pool.query('UPDATE contact_messages SET follow_state = ? WHERE code = ?', [state, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async deleteContactMessage(code) {
      const [result] = await pool.query('DELETE FROM contact_messages WHERE code = ?', [code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async insertAdmissionApplicant(row) {
      const [result] = await pool.query(
        `INSERT INTO admission_applicants (code, track, name, email, phone, level, field, target, gpa, de, en, budget, city, utype, results, note, follow_state, created_at, ip, ua)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [row.code, row.track || 'study', row.name, row.email, row.phone, row.level, row.field, row.target, row.gpa, row.de, row.en, row.budget, row.city, row.utype, row.results, row.note, row.follow_state || 'new', row.created_at, row.ip, row.ua]
      );
      return { lastId: Number(result.insertId || 0), changes: Number(result.affectedRows || 0) };
    },
    async listAdmissionApplicants(limit) {
      const [rows] = await pool.query('SELECT * FROM admission_applicants ORDER BY created_at DESC LIMIT ?', [limit]);
      return rows;
    },
    async setAdmissionApplicantState(code, state) {
      const [result] = await pool.query('UPDATE admission_applicants SET follow_state = ? WHERE code = ?', [state, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async setAdmissionApplicantChecklist(code, json) {
      const [result] = await pool.query('UPDATE admission_applicants SET checklist = ? WHERE code = ?', [json, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async setAdmissionApplicantCheck(code, json) {
      const [result] = await pool.query('UPDATE admission_applicants SET check_json = ? WHERE code = ?', [json, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async setAdmissionApplicantFinal(code, at) {
      const [result] = await pool.query('UPDATE admission_applicants SET final_at = ? WHERE code = ?', [at, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async setAdmissionApplicantField(code, field) {
      const [result] = await pool.query('UPDATE admission_applicants SET field = ? WHERE code = ?', [field, code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async deleteAdmissionApplicant(code) {
      const [result] = await pool.query('DELETE FROM admission_applicants WHERE code = ?', [code]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async getSetting(name) {
      const [rows] = await pool.query('SELECT name, value FROM app_settings WHERE name = ?', [name]);
      return rows && rows[0] ? rows[0] : undefined;
    },
    async setSetting(name, value) {
      await pool.query(
        'INSERT INTO app_settings (name, value, updated_at) VALUES (?, ?, ?) '
        + 'ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = VALUES(updated_at)',
        [name, value, Date.now()]
      );
      return { changes: 1 };
    },
    /* ---------- آرشیو خبرهای سایت ---------- */
    async insertNewsArticle(row) {
      const [result] = await pool.query(
        `INSERT IGNORE INTO news_articles
          (slug, title, excerpt, content, category, category_label, cover, source_name, source_url, published_at, status, origin, views, edited, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [row.slug, row.title, row.excerpt || '', row.content || '', row.category || 'top',
          row.category_label || '', row.cover || '', row.source_name || '', row.source_url || '',
          row.published_at || '', row.status || 'published', row.origin || 'auto',
          Number(row.views || 0), row.edited ? 1 : 0, row.created_at, row.updated_at]
      );
      return { lastId: Number(result.insertId || 0), changes: Number(result.affectedRows || 0) };
    },
    async listNewsArticles(opts = {}) {
      const filter = newsFilter(opts);
      const limit = Math.max(1, Math.min(500, Number(opts.limit || 200)));
      const offset = Math.max(0, Number(opts.offset || 0));
      const [rows] = await pool.query('SELECT * FROM news_articles' + filter.sql + newsOrder(opts.sort) + ' LIMIT ? OFFSET ?', [...filter.params, limit, offset]);
      return rows;
    },
    async countNewsArticles(opts = {}) {
      const filter = newsFilter(opts);
      const [rows] = await pool.query('SELECT COUNT(*) AS c FROM news_articles' + filter.sql, filter.params);
      return Number(rows && rows[0] && rows[0].c || 0);
    },
    async getNewsArticleBySlug(slug) {
      const [rows] = await pool.query('SELECT * FROM news_articles WHERE slug = ?', [slug]);
      return rows && rows[0] ? rows[0] : undefined;
    },
    async getNewsArticleById(id) {
      const [rows] = await pool.query('SELECT * FROM news_articles WHERE id = ?', [Number(id)]);
      return rows && rows[0] ? rows[0] : undefined;
    },
    async updateNewsArticle(id, patch) {
      const sets = [];
      const params = [];
      for (const key of NEWS_EDITABLE_FIELDS) {
        if (patch[key] === undefined) continue;
        sets.push(key + ' = ?');
        params.push(patch[key]);
      }
      if (!sets.length) return { changes: 0 };
      params.push(Number(id));
      const [result] = await pool.query('UPDATE news_articles SET ' + sets.join(', ') + ' WHERE id = ?', params);
      return { changes: Number(result.affectedRows || 0) };
    },
    async bumpNewsArticleViews(slug) {
      const [result] = await pool.query('UPDATE news_articles SET views = views + 1 WHERE slug = ?', [slug]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async listRelatedNewsArticles(slug, category, limit) {
      const take = Math.max(1, Math.min(12, Number(limit || 3)));
      const nowIso = new Date().toISOString();
      const live = "status = 'published' AND slug <> ? AND (published_at IS NULL OR published_at = '' OR published_at <= ?)";
      if (category) {
        const [rows] = await pool.query('SELECT * FROM news_articles WHERE ' + live + ' AND category = ? ORDER BY published_at DESC LIMIT ?', [slug, nowIso, category, take]);
        if (rows.length) return rows;
      }
      const [rows] = await pool.query('SELECT * FROM news_articles WHERE ' + live + ' ORDER BY published_at DESC LIMIT ?', [slug, nowIso, take]);
      return rows;
    },
    async findRequestByCode(code) {
      const [rows] = await pool.query('SELECT * FROM requests WHERE code = ? LIMIT 1', [code]);
      return rows && rows[0] ? rows[0] : undefined;
    },
    async setNote(id, note) {
      const [result] = await pool.query('UPDATE requests SET note = ? WHERE id = ?', [note, id]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async setFollowState(id, state) {
      const [result] = await pool.query('UPDATE requests SET follow_state = ? WHERE id = ?', [state, id]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async deleteRequest(id) {
      const [result] = await pool.query('DELETE FROM requests WHERE id = ?', [id]);
      return { changes: Number(result.affectedRows || 0) };
    },
    async getSession(hash) {
      const [rows] = await pool.query('SELECT expires_at FROM sessions WHERE token = ?', [hash]);
      return rows && rows[0] ? rows[0] : undefined;
    },
    async insertSession(hash, createdAt, expiresAt) {
      await pool.query('REPLACE INTO sessions (token, created_at, expires_at) VALUES (?, ?, ?)', [hash, createdAt, expiresAt]);
    },
    async deleteExpiredSessions(now) {
      await pool.query('DELETE FROM sessions WHERE expires_at < ?', [now]);
    },
    async deleteSession(hash) {
      await pool.query('DELETE FROM sessions WHERE token = ?', [hash]);
    },
    async deleteAllSessions() {
      const [r] = await pool.query('DELETE FROM sessions');
      return Number(r && r.affectedRows || 0);
    },
    async countRecentAttempts(ip, since) {
      const [rows] = await pool.query('SELECT COUNT(*) AS c FROM login_attempts WHERE ip = ? AND ts > ?', [ip, since]);
      return Number(rows && rows[0] && rows[0].c || 0);
    },
    async addAttempt(ip, ts) {
      await pool.query('INSERT INTO login_attempts (ip, ts) VALUES (?, ?)', [ip, ts]);
    },
    async clearAttempts(ip) {
      await pool.query('DELETE FROM login_attempts WHERE ip = ?', [ip]);
    }
  };
}

/* ---------------- MongoDB (Atlas) ---------------- */
async function createMongo() {
  const { MongoClient } = await import('mongodb');
  const options = {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000
  };
  if (process.env.MONGODB_USER) {
    options.auth = {
      username: process.env.MONGODB_USER,
      password: process.env.MONGODB_PASSWORD || ''
    };
    options.authSource = process.env.MONGODB_AUTH_SOURCE || 'admin';
  }
  /* فقط اتصال رمزنگاری‌شده پذیرفته می‌شود. اگر نشانی سرویس ابری باشد TLS خودکار است. */
  const uri = String(process.env.MONGODB_URI || '');
  if (/^mongodb:\/\//i.test(uri) && !/[?&]tls=true/i.test(uri) && !/localhost|127\.0\.0\.1/i.test(uri)) {
    if (process.env.MONGODB_TLS === '0') {
      console.warn('[db] هشدار: اتصال بدون رمزنگاری و MONGODB_TLS=0؛ فقط برای شبکهٔ داخلی امن است.');
    } else {
      options.tls = true;
    }
  }
  const client = new MongoClient(process.env.MONGODB_URI, options);
  await client.connect();
  const dbName = process.env.MONGODB_DB || (() => {
    try {
      const name = new URL(process.env.MONGODB_URI).pathname.replace(/^\//, '');
      return name || 'otrish';
    } catch (err) { return 'otrish'; }
  })();
  const mdb = client.db(dbName);
  const requests = mdb.collection('requests');
  const sessions = mdb.collection('sessions');
  const attempts = mdb.collection('login_attempts');
  const counters = mdb.collection('counters');
  const diaLeads = mdb.collection('dia_leads');
  const afterArrivalLeads = mdb.collection('after_arrival_leads');
  const needsSubmissions = mdb.collection('needs_submissions');
  const contactMessages = mdb.collection('contact_messages');
  const admissionApplicants = mdb.collection('admission_applicants');
  const newsArticles = mdb.collection('news_articles');
  const appSettings = mdb.collection('app_settings');

  async function nextRequestId() {
    const doc = await counters.findOneAndUpdate(
      { _id: 'requests' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const value = doc && (doc.value || doc);
    return Number(value && value.seq || 1);
  }

  async function nextDiaLeadId() {
    const doc = await counters.findOneAndUpdate(
      { _id: 'dia_leads' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const value = doc && (doc.value || doc);
    return Number(value && value.seq || 1);
  }

  async function nextNeedsSubmissionId() {
    const doc = await counters.findOneAndUpdate(
      { _id: 'needs_submissions' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const value = doc && (doc.value || doc);
    return Number(value && value.seq || 1);
  }

  async function nextContactMessageId() {
    const doc = await counters.findOneAndUpdate(
      { _id: 'contact_messages' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const value = doc && (doc.value || doc);
    return Number(value && value.seq || 1);
  }

  async function nextAdmissionApplicantId() {
    const doc = await counters.findOneAndUpdate(
      { _id: 'admission_applicants' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const value = doc && (doc.value || doc);
    return Number(value && value.seq || 1);
  }

  async function nextAfterArrivalId() {
    const doc = await counters.findOneAndUpdate(
      { _id: 'after_arrival_leads' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const value = doc && (doc.value || doc);
    return Number(value && value.seq || 1);
  }

  async function nextNewsArticleId() {
    const doc = await counters.findOneAndUpdate(
      { _id: 'news_articles' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const value = doc && (doc.value || doc);
    return Number(value && value.seq || 1);
  }

  return {
    dialect: 'mongodb',
    async init() {
      await Promise.all([
        requests.createIndex({ id: 1 }, { unique: true }),
        requests.createIndex({ code: 1 }, { unique: true }),
        requests.createIndex({ created_at: -1 }),
        requests.createIndex({ ip: 1, created_at: -1 }),
        sessions.createIndex({ expires_at: 1 }),
        attempts.createIndex({ ip: 1, ts: -1 }),
        diaLeads.createIndex({ id: 1 }, { unique: true }),
        diaLeads.createIndex({ code: 1 }, { unique: true }),
        diaLeads.createIndex({ created_at: -1 }),
        diaLeads.createIndex({ kind: 1, created_at: -1 }),
        diaLeads.createIndex({ fingerprint: 1, created_at: -1 }),
        diaLeads.createIndex({ email: 1, created_at: -1 }),
        afterArrivalLeads.createIndex({ id: 1 }, { unique: true }),
        afterArrivalLeads.createIndex({ code: 1 }, { unique: true }),
        afterArrivalLeads.createIndex({ created_at: -1 }),
        needsSubmissions.createIndex({ id: 1 }, { unique: true }),
        needsSubmissions.createIndex({ code: 1 }, { unique: true }),
        needsSubmissions.createIndex({ created_at: -1 }),
        contactMessages.createIndex({ id: 1 }, { unique: true }),
        contactMessages.createIndex({ code: 1 }, { unique: true }),
        contactMessages.createIndex({ created_at: -1 }),
        newsArticles.createIndex({ id: 1 }, { unique: true }),
        newsArticles.createIndex({ slug: 1 }, { unique: true }),
        newsArticles.createIndex({ status: 1, published_at: -1 }),
        appSettings.createIndex({ name: 1 }, { unique: true })
      ]);
    },
    async insertRequest(row) {
      const id = await nextRequestId();
      try {
        await requests.insertOne({ ...row, id, follow_state: 'new' });
      } catch (err) {
        if (err && (err.code === 11000)) throw new Error('duplicate code');
        throw err;
      }
      return { lastId: id, changes: 1 };
    },
    async insertDiaLead(row) {
      const id = await nextDiaLeadId();
      try {
        await diaLeads.insertOne({ ...row, id });
      } catch (err) {
        if (err && err.code === 11000) throw new Error('duplicate code');
        throw err;
      }
      return { lastId: id, changes: 1 };
    },
    async findRecentDiaLead(fingerprint, since) {
      return diaLeads.findOne({ fingerprint, created_at: { $gt: since } }, { projection: { _id: 0 } });
    },
    async findDiaLeadByEmail(email, since) {
      return diaLeads.findOne({ kind: 'newsletter', email, created_at: { $gt: since } }, { projection: { _id: 0 } });
    },
    async listDiaLeads(kind, limit) {
      const query = kind && kind !== 'all' ? { kind } : {};
      return diaLeads.find(query, { projection: { _id: 0 } }).sort({ created_at: -1 }).limit(limit).toArray();
    },
    async markDiaLeadSheet(id, synced, error) {
      const result = await diaLeads.updateOne({ id }, { $set: { sheet_synced: !!synced, sheet_error: error ? String(error).slice(0, 400) : '' } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async setDiaLeadFollowState(code, state) {
      const result = await diaLeads.updateOne({ code }, { $set: { follow: state } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async countRecentRequests(ip, since) {
      return requests.countDocuments({ ip, created_at: { $gt: since } });
    },
    async listRequests(limit) {
      const rows = await requests.find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 }).limit(limit).toArray();
      return rows;
    },
    async insertAfterArrivalLead(row) {
      const id = await nextAfterArrivalId();
      try {
        await afterArrivalLeads.insertOne({ ...row, id, follow_state: row.follow_state || 'new' });
      } catch (err) {
        if (err && err.code === 11000) throw new Error('duplicate code');
        throw err;
      }
      return { lastId: id, changes: 1 };
    },
    async listAfterArrivalLeads(limit) {
      return afterArrivalLeads.find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 }).limit(limit).toArray();
    },
    async setAfterArrivalFollowState(code, state) {
      const result = await afterArrivalLeads.updateOne({ code }, { $set: { follow_state: state } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async insertNeedsSubmission(row) {
      const id = await nextNeedsSubmissionId();
      try {
        await needsSubmissions.insertOne({ ...row, id, follow_state: row.follow_state || 'new' });
      } catch (err) {
        if (err && err.code === 11000) throw new Error('duplicate code');
        throw err;
      }
      return { lastId: id, changes: 1 };
    },
    async listNeedsSubmissions(limit) {
      return needsSubmissions.find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 }).limit(limit).toArray();
    },
    async setNeedsSubmissionState(code, state) {
      const result = await needsSubmissions.updateOne({ code }, { $set: { follow_state: state } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async deleteNeedsSubmission(code) {
      const result = await needsSubmissions.deleteOne({ code });
      return { changes: Number(result.deletedCount || 0) };
    },
    async insertContactMessage(row) {
      const id = await nextContactMessageId();
      try {
        await contactMessages.insertOne({ ...row, id, follow_state: row.follow_state || 'new' });
      } catch (err) {
        if (err && err.code === 11000) throw new Error('duplicate code');
        throw err;
      }
      return { lastId: id, changes: 1 };
    },
    async listContactMessages(limit) {
      return contactMessages.find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 }).limit(limit).toArray();
    },
    async setContactMessageState(code, state) {
      const result = await contactMessages.updateOne({ code }, { $set: { follow_state: state } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async deleteContactMessage(code) {
      const result = await contactMessages.deleteOne({ code });
      return { changes: Number(result.deletedCount || 0) };
    },
    async insertAdmissionApplicant(row) {
      const id = await nextAdmissionApplicantId();
      try {
        await admissionApplicants.insertOne({ ...row, id, follow_state: row.follow_state || 'new' });
      } catch (err) {
        if (err && err.code === 11000) throw new Error('duplicate code');
        throw err;
      }
      return { lastId: id, changes: 1 };
    },
    async listAdmissionApplicants(limit) {
      return admissionApplicants.find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 }).limit(limit).toArray();
    },
    async setAdmissionApplicantState(code, state) {
      const result = await admissionApplicants.updateOne({ code }, { $set: { follow_state: state } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async setAdmissionApplicantChecklist(code, json) {
      const result = await admissionApplicants.updateOne({ code }, { $set: { checklist: json } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async setAdmissionApplicantCheck(code, json) {
      const result = await admissionApplicants.updateOne({ code }, { $set: { check_json: json } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async setAdmissionApplicantFinal(code, at) {
      const result = await admissionApplicants.updateOne({ code }, { $set: { final_at: at } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async setAdmissionApplicantField(code, field) {
      const result = await admissionApplicants.updateOne({ code }, { $set: { field } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async deleteAdmissionApplicant(code) {
      const result = await admissionApplicants.deleteOne({ code });
      return { changes: Number(result.deletedCount || 0) };
    },
    async getSetting(name) {
      const row = await appSettings.findOne({ name }, { projection: { _id: 0 } });
      return row || undefined;
    },
    async setSetting(name, value) {
      await appSettings.updateOne({ name }, { $set: { value, updated_at: Date.now() } }, { upsert: true });
      return { changes: 1 };
    },
    /* ---------- آرشیو خبرهای سایت ---------- */
    async insertNewsArticle(row) {
      const id = await nextNewsArticleId();
      try {
        await newsArticles.insertOne({
          ...row, id, views: Number(row.views || 0), edited: row.edited ? 1 : 0,
          status: row.status || 'published', origin: row.origin || 'auto'
        });
      } catch (err) {
        if (err && err.code === 11000) return { lastId: 0, changes: 0 };
        throw err;
      }
      return { lastId: id, changes: 1 };
    },
    async listNewsArticles(opts = {}) {
      const filter = {};
      if (opts.status) filter.status = opts.status;
      if (opts.category) filter.category = opts.category;
      if (opts.q) filter.$or = [{ title: { $regex: opts.q, $options: 'i' } }, { excerpt: { $regex: opts.q, $options: 'i' } }];
      const and = [];
      if (opts.publishedBefore) and.push({ $or: [{ published_at: '' }, { published_at: null }, { published_at: { $lte: opts.publishedBefore } }] });
      if (opts.publishedAfter) and.push({ published_at: { $gt: opts.publishedAfter } });
      if (and.length) filter.$and = and;
      const sort = opts.sort === 'views' ? { views: -1, published_at: -1 } : opts.sort === 'old' ? { published_at: 1 } : { published_at: -1 };
      return newsArticles.find(filter, { projection: { _id: 0 } })
        .sort(sort)
        .skip(Math.max(0, Number(opts.offset || 0)))
        .limit(Math.max(1, Math.min(500, Number(opts.limit || 200))))
        .toArray();
    },
    async countNewsArticles(opts = {}) {
      const filter = {};
      if (opts.status) filter.status = opts.status;
      if (opts.category) filter.category = opts.category;
      if (opts.q) filter.$or = [{ title: { $regex: opts.q, $options: 'i' } }, { excerpt: { $regex: opts.q, $options: 'i' } }];
      const and = [];
      if (opts.publishedBefore) and.push({ $or: [{ published_at: '' }, { published_at: null }, { published_at: { $lte: opts.publishedBefore } }] });
      if (opts.publishedAfter) and.push({ published_at: { $gt: opts.publishedAfter } });
      if (and.length) filter.$and = and;
      return newsArticles.countDocuments(filter);
    },
    async getNewsArticleBySlug(slug) {
      return newsArticles.findOne({ slug }, { projection: { _id: 0 } });
    },
    async getNewsArticleById(id) {
      return newsArticles.findOne({ id: Number(id) }, { projection: { _id: 0 } });
    },
    async updateNewsArticle(id, patch) {
      const allowed = {};
      for (const key of NEWS_EDITABLE_FIELDS) {
        if (patch[key] !== undefined) allowed[key] = patch[key];
      }
      if (!Object.keys(allowed).length) return { changes: 0 };
      const result = await newsArticles.updateOne({ id: Number(id) }, { $set: allowed });
      return { changes: Number(result.matchedCount || 0) };
    },
    async bumpNewsArticleViews(slug) {
      const result = await newsArticles.updateOne({ slug }, { $inc: { views: 1 } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async listRelatedNewsArticles(slug, category, limit) {
      const take = Math.max(1, Math.min(12, Number(limit || 3)));
      const nowIso = new Date().toISOString();
      const liveFilter = {
        status: 'published',
        slug: { $ne: slug },
        $or: [{ published_at: '' }, { published_at: null }, { published_at: { $lte: nowIso } }]
      };
      if (category) {
        const rows = await newsArticles.find({ ...liveFilter, category }, { projection: { _id: 0 } })
          .sort({ published_at: -1 }).limit(take).toArray();
        if (rows.length) return rows;
      }
      return newsArticles.find(liveFilter, { projection: { _id: 0 } })
        .sort({ published_at: -1 }).limit(take).toArray();
    },
    async findRequestByCode(code) {
      return requests.findOne({ code }, { projection: { _id: 0 } });
    },
    async setNote(id, note) {
      const result = await requests.updateOne({ id }, { $set: { note } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async setFollowState(id, state) {
      const result = await requests.updateOne({ id }, { $set: { follow_state: state } });
      return { changes: Number(result.matchedCount || 0) };
    },
    async deleteRequest(id) {
      const result = await requests.deleteOne({ id });
      return { changes: Number(result.deletedCount || 0) };
    },
    async getSession(hash) {
      const doc = await sessions.findOne({ _id: hash });
      return doc ? { expires_at: doc.expires_at } : undefined;
    },
    async insertSession(hash, createdAt, expiresAt) {
      await sessions.updateOne({ _id: hash }, { $set: { created_at: createdAt, expires_at: expiresAt } }, { upsert: true });
    },
    async deleteExpiredSessions(now) {
      await sessions.deleteMany({ expires_at: { $lt: now } });
    },
    async deleteSession(hash) {
      await sessions.deleteOne({ _id: hash });
    },
    async deleteAllSessions() {
      const r = await sessions.deleteMany({});
      return Number(r.deletedCount || 0);
    },
    async countRecentAttempts(ip, since) {
      return attempts.countDocuments({ ip, ts: { $gt: since } });
    },
    async addAttempt(ip, ts) {
      await attempts.insertOne({ ip, ts });
    },
    async clearAttempts(ip) {
      await attempts.deleteMany({ ip });
    }
  };
}

async function ready(adapter) {
  await adapter.init();
  return adapter;
}

export async function createDb() {
  if (process.env.MONGODB_URI) {
    /* اتصال گذرا ممکن است در لحظهٔ بالا آمدن کانتینر قطع شود؛ چند بار تلاش می‌کنیم
       تا داده‌ها به‌اشتباه در SQLite موقت ذخیره نشوند. */
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        return await ready(await createMongo());
      } catch (err) {
        console.error(`[db] MongoDB attempt ${attempt}/3 failed:`, err && err.message);
        if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 2500));
      }
    }
    console.error('[db] MongoDB در دسترس نیست، انتقال به SQLite');
  }
  if (process.env.DB_HOST) {
    try {
      return await ready(await createMysql());
    } catch (err) {
      console.error('[db] MySQL در دسترس نیست، انتقال به SQLite:', err && err.message);
    }
  }
  return ready(await createSqlite());
}
