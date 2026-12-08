const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'store-data.json');
const OTP_TTL_MS = 10 * 60 * 1000;

function loadData() {
  if (!fs.existsSync(DATA_FILE)) return { users: [], orders: [], otps: {}, loginRecords: [] };
  try {
    const saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return { users: [], orders: [], otps: {}, loginRecords: [], ...saved };
  } catch (error) {
    return { users: [], orders: [], otps: {}, loginRecords: [] };
  }
}

const data = loadData();
function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}
function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  response.end(JSON.stringify(body));
}
function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch (error) { reject(error); }
    });
    request.on('error', reject);
  });
}
function passwordHash(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}
function orderId() {
  return `YS-${Date.now().toString(36).toUpperCase()}`;
}
function serveFile(request, response) {
  const requested = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
  const fileName = requested === '/' ? 'new_project.html' : requested.slice(1);
  const filePath = path.resolve(ROOT, fileName);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    response.writeHead(404); response.end('Not found'); return;
  }
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg' };
  response.writeHead(200, { 'Content-Type': types[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(response);
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
    response.end(); return;
  }
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (!url.pathname.startsWith('/api/')) { serveFile(request, response); return; }
  try {
    const body = request.method === 'POST' ? await readJson(request) : {};
    if (request.method === 'POST' && url.pathname === '/api/auth/signup') {
      if (!body.fullName || !body.email || !body.phone || !body.password) return sendJson(response, 400, { error: 'All account fields are required.' });
      if (data.users.some(user => user.email.toLowerCase() === body.email.toLowerCase())) return sendJson(response, 409, { error: 'An account with this email already exists.' });
      data.users.push({ id: crypto.randomUUID(), fullName: body.fullName, email: body.email, phone: body.phone, password: passwordHash(body.password), createdAt: new Date().toISOString(), lastLoginAt: null });
      saveData(); return sendJson(response, 201, { message: 'Account created.' });
    }
    if (request.method === 'POST' && url.pathname === '/api/auth/login') {
      const user = data.users.find(item => item.email.toLowerCase() === String(body.email || '').toLowerCase());
      if (!user || user.password !== passwordHash(String(body.password || ''))) return sendJson(response, 401, { error: 'Invalid email or password.' });
      const loginAt = new Date().toISOString();
      user.lastLoginAt = loginAt;
      data.loginRecords.push({ id: crypto.randomUUID(), userId: user.id, email: user.email, loginAt });
      saveData();
      return sendJson(response, 200, { message: 'Signed in.', user: { fullName: user.fullName, email: user.email, phone: user.phone } });
    }
    if (request.method === 'POST' && url.pathname === '/api/auth/send-whatsapp-otp') {
      if (!body.phone) return sendJson(response, 400, { error: 'Phone number is required.' });
      const code = String(crypto.randomInt(100000, 1000000));
      data.otps[body.phone] = { code, expiresAt: Date.now() + OTP_TTL_MS };
      saveData();
      return sendJson(response, 200, { message: 'OTP created.', developmentCode: code });
    }
    if (request.method === 'POST' && url.pathname === '/api/auth/verify-whatsapp-otp') {
      const otp = data.otps[body.phone];
      if (!otp || otp.expiresAt < Date.now() || otp.code !== String(body.code)) return sendJson(response, 401, { error: 'Invalid or expired code.' });
      delete data.otps[body.phone]; saveData(); return sendJson(response, 200, { message: 'OTP verified.' });
    }
    if (request.method === 'POST' && url.pathname === '/api/orders') {
      if (!body.product || !body.address || !body.payment) return sendJson(response, 400, { error: 'Product, address, and payment details are required.' });
      const order = { id: orderId(), ...body, status: 'Paid', createdAt: new Date().toISOString() };
      data.orders.push(order); saveData(); return sendJson(response, 201, { order });
    }
    if (request.method === 'GET' && url.pathname === '/api/dashboard') {
      return sendJson(response, 200, {
        users: data.users.length,
        orders: data.orders.length,
        revenue: data.orders.reduce((sum, order) => sum + Number(order.payment.amount || 0), 0),
        userRecords: data.users.map(({ password, ...user }) => user).reverse(),
        loginRecords: data.loginRecords.slice(-20).reverse()
      });
    }
    sendJson(response, 404, { error: 'API route not found.' });
  } catch (error) {
    sendJson(response, 400, { error: 'Invalid request.' });
  }
});

server.listen(PORT, () => console.log(`Phone Store backend running at http://localhost:${PORT}`));
