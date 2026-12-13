import { createHash, randomBytes, randomInt } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function stickerApi(directory) {
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(join(directory, 'stickers.sqlite'));
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec('CREATE TABLE IF NOT EXISTS stickers (' +
    'id INTEGER PRIMARY KEY, visitor TEXT UNIQUE NOT NULL, name TEXT NOT NULL, ' +
    'color INTEGER NOT NULL, font INTEGER NOT NULL, x REAL NOT NULL, y REAL NOT NULL, tilt INTEGER NOT NULL)');
  const list = db.prepare('SELECT id, name, color, font, x, y, tilt FROM stickers ORDER BY id');
  const own = db.prepare('SELECT id FROM stickers WHERE visitor = ?');
  const add = db.prepare('INSERT INTO stickers (visitor,name,color,font,x,y,tilt) VALUES (?,?,?,?,?,?,?) ON CONFLICT(visitor) DO NOTHING');

  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    function send(status, value) {
      res.writeHead(status);
      res.end(JSON.stringify(value));
    }
    try {
      if (req.url !== '/api/stickers') return send(404, { error: 'Unknown endpoint.' });
      const cookie = /(?:^|;\s*)hello_visitor=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '');
      const token = cookie?.[1] ?? randomBytes(32).toString('hex');
      const visitor = createHash('sha256').update(token).digest('hex');
      function wall() {
        return { stickers: list.all(), mine: own.get(visitor)?.id ?? null };
      }
      if (req.method === 'GET') {
        const secure = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
        res.setHeader('Set-Cookie', 'hello_visitor=' + token +
          '; Path=/api/stickers; HttpOnly; SameSite=Lax; Max-Age=34560000' + (secure ? '; Secure' : ''));
        return send(200, wall());
      }
      if (req.method !== 'POST') return send(405, { error: 'Unsupported method.' });
      if (!cookie) return send(403, { error: 'Allow cookies and reload to leave your sticker.' });
      if (req.headers['content-type'] !== 'application/json' || req.headers['sec-fetch-site'] === 'cross-site') {
        return send(403, { error: 'Invalid sticker request.' });
      }
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 2048) return send(413, { error: 'Sticker is too large.' });
        chunks.push(chunk);
      }
      let data;
      try { data = JSON.parse(Buffer.concat(chunks).toString()); }
      catch { return send(400, { error: 'Invalid sticker.' }); }
      const { color, font, x, y } = data ?? {};
      const name = typeof data?.name === 'string' ? data.name.trim().normalize('NFC') : '';
      if (!name || name.length > 24 || /[\p{Cc}\p{Cf}]/u.test(name) ||
          !Number.isInteger(color) || color < 0 || color >= 8 ||
          !Number.isInteger(font) || font < 0 || font >= 10 ||
          ![x,y].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
        return send(400, { error: 'Check the sticker details. Use 1–24 printable characters for your name.' });
      }
      const tilt = randomInt(4, 12) * (randomInt(2) ? 1 : -1);
      const result = add.run(visitor, name, color, font, x, y, tilt);
      send(result.changes ? 201 : 409, wall());
    } catch (error) {
      console.error('Sticker storage error', error.code);
      send(500, { error: 'Could not reach the sticker wall. Try again.' });
    }
  };
}
