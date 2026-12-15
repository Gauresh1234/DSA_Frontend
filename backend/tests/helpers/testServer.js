const http = require('node:http');

function installInMemorySessionStore(sessionStore) {
  const sessions = new Map();

  sessionStore.get = (sid, callback) => {
    const raw = sessions.get(sid);
    if (!raw) return callback(null, null);
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.cookie?.expires && new Date(parsed.cookie.expires).getTime() <= Date.now()) {
        sessions.delete(sid);
        return callback(null, null);
      }
      return callback(null, parsed);
    } catch (error) {
      return callback(error);
    }
  };

  sessionStore.set = (sid, sess, callback) => {
    try {
      sessions.set(sid, JSON.stringify(sess));
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  };

  sessionStore.destroy = (sid, callback) => {
    sessions.delete(sid);
    callback?.(null);
  };

  sessionStore.touch = (sid, sess, callback) => {
    if (sessions.has(sid)) {
      sessions.set(sid, JSON.stringify(sess));
    }
    callback?.(null);
  };

  return sessions;
}

class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
    this.csrfToken = null;
  }

  _cookieHeader() {
    if (!this.cookies.size) return '';
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }

  _storeCookies(response) {
    const setCookies = typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [];
    for (const raw of setCookies) {
      const [pair, ...attrs] = raw.split(';');
      const eqIndex = pair.indexOf('=');
      if (eqIndex === -1) continue;
      const name = pair.slice(0, eqIndex).trim();
      const value = pair.slice(eqIndex + 1).trim();
      const lowerAttrs = attrs.map(a => a.trim().toLowerCase());
      const expired = value === '' || lowerAttrs.some(a => a.startsWith('max-age=0') || a.includes('1970'));
      if (expired) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  async request(path, { method = 'GET', body, headers = {}, includeCsrf = false } = {}) {
    const reqHeaders = { ...headers };
    if (includeCsrf) {
      if (!this.csrfToken) {
        await this.fetchCsrfToken();
      }
      reqHeaders['x-csrf-token'] = this.csrfToken;
    }

    const cookieHeader = this._cookieHeader();
    if (cookieHeader) reqHeaders.cookie = cookieHeader;

    let encodedBody;
    if (body !== undefined) {
      reqHeaders['content-type'] = 'application/json';
      encodedBody = JSON.stringify(body);
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: reqHeaders,
      body: encodedBody,
    });
    this._storeCookies(response);

    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: response.status, headers: response.headers, body: json, text };
  }

  async fetchCsrfToken() {
    const res = await this.request('/api/csrf-token');
    this.csrfToken = res.body?.csrfToken || null;
    return this.csrfToken;
  }
}

async function startTestServer(app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    createClient: () => new CookieClient(baseUrl),
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

module.exports = {
  installInMemorySessionStore,
  startTestServer,
};
