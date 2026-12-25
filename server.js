const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PASSWORD = process.env.ADMIN_PASSWORD;
if (!PASSWORD || PASSWORD.length < 10) { console.error('Set ADMIN_PASSWORD (10+ characters).'); process.exit(1); }
const file = path.join(__dirname, 'data.json');
if (!fs.existsSync(file)) fs.copyFileSync(path.join(__dirname, 'default-data.json'), file);
const db = JSON.parse(fs.readFileSync(file));
const save = () => { fs.writeFileSync(file + '.tmp', JSON.stringify(db)); fs.renameSync(file + '.tmp', file); };
const sessions = new Set(), hits = new Map();
const limited = (key, max) => {
  const now = Date.now(), list = (hits.get(key) || []).filter(t => now - t < 9e5);
  list.push(now); hits.set(key, list); return list.length > max;
};
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const BUSINESS_EMAIL = process.env.BUSINESS_EMAIL || 'manojpinnika@gmail.com';
const BUSINESS_WHATSAPP = process.env.BUSINESS_WHATSAPP || '917032554637';
const normalizePhone = value => {
  const digits = String(value).replace(/\D/g, '');
  return digits.length === 10 ? '91' + digits : digits;
};
async function postJson(url, headers, payload) {
  const response = await fetch(url, {method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(10000)});
  if (!response.ok) throw new Error('Provider returned HTTP ' + response.status);
}
async function sendEmail(to, subject, text, replyTo) {
  await postJson('https://api.resend.com/emails', {
    Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
    'Content-Type': 'application/json'
  }, {
    from: process.env.RESEND_FROM_EMAIL,
    to: [to],
    subject,
    text,
    reply_to: replyTo
  });
}
async function sendWhatsApp(to, templateName, parameters) {
  const version = process.env.WHATSAPP_GRAPH_API_VERSION;
  const url = `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  await postJson(url, {
    Authorization: 'Bearer ' + process.env.WHATSAPP_ACCESS_TOKEN,
    'Content-Type': 'application/json'
  }, {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: templateName,
      language: {code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en_US'},
      components: [{type: 'body', parameters: parameters.map(text => ({type: 'text', text}))}]
    }
  });
}
async function attemptNotification(sendNotification) {
  try { await sendNotification(); return {status: 'accepted'}; }
  catch (error) {
    console.error('Enquiry notification failed:', error.message);
    return {status: 'failed', message: error.message};
  }
}
async function notifyEnquiry(q) {
  const businessWhatsApp = db.content.whatsapp || BUSINESS_WHATSAPP;
  const emailConfigured = process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL;
  const whatsappConfigured = process.env.WHATSAPP_ACCESS_TOKEN &&
    process.env.WHATSAPP_PHONE_NUMBER_ID &&
    process.env.WHATSAPP_GRAPH_API_VERSION &&
    process.env.WHATSAPP_BUSINESS_TEMPLATE &&
    process.env.WHATSAPP_CUSTOMER_TEMPLATE;
  const result = {};
  const businessText = `New waterproofing enquiry\nName: ${q.who}\nPhone: ${q.phone}\nEmail: ${q.email}\nService: ${q.area}\nDetails: ${q.details}`;
  const customerText = `Hello ${q.who}, we received your enquiry for ${q.area}. Our team will contact you at ${q.phone}.`;
  if (emailConfigured) {
    [result.businessEmail, result.customerEmail] = await Promise.all([
      attemptNotification(() => sendEmail(BUSINESS_EMAIL, 'New waterproofing enquiry from ' + q.who, businessText, q.email)),
      attemptNotification(() => sendEmail(q.email, 'We received your waterproofing enquiry', customerText, BUSINESS_EMAIL))
    ]);
  } else {
    result.businessEmail = {status: 'not_configured', message: 'Configure RESEND_API_KEY and RESEND_FROM_EMAIL.'};
    result.customerEmail = {status: 'not_configured', message: 'Configure RESEND_API_KEY and RESEND_FROM_EMAIL.'};
  }
  if (whatsappConfigured) {
    const businessMessage = attemptNotification(() => sendWhatsApp(
      normalizePhone(businessWhatsApp),
      process.env.WHATSAPP_BUSINESS_TEMPLATE,
      [q.who, q.phone, q.email, q.area, q.details]
    ));
    const customerMessage = q.whatsappConsent
      ? attemptNotification(() => sendWhatsApp(
          normalizePhone(q.phone),
          process.env.WHATSAPP_CUSTOMER_TEMPLATE,
          [q.who, q.area, q.phone]
        ))
      : Promise.resolve({status: 'skipped', message: 'Customer did not opt in to WhatsApp updates.'});
    [result.businessWhatsApp, result.customerWhatsApp] = await Promise.all([businessMessage, customerMessage]);
  } else {
    result.businessWhatsApp = {status: 'not_configured', message: 'Configure the WhatsApp Cloud API and approved templates.'};
    result.customerWhatsApp = q.whatsappConsent
      ? {status: 'not_configured', message: 'Configure the WhatsApp Cloud API and approved templates.'}
      : {status: 'skipped', message: 'Customer did not opt in to WhatsApp updates.'};
  }
  return result;
}
const body = req => new Promise((ok, no) => {
  let s = ''; req.on('data', d => { s += d; if (s.length > 2e4) req.destroy(); });
  req.on('end', () => { try { ok(JSON.parse(s) || {}); } catch (e) { no(e); } });
});
http.createServer(async (req, res) => {
  const send = (code, data = {}) => { res.writeHead(code, {'Content-Type':'application/json','Cache-Control':'no-store'}); res.end(JSON.stringify(data)); };
  const url = req.url.split('?')[0], route = req.method + ' ' + url, ip = req.socket.remoteAddress;
  const authed = sessions.has((req.headers.cookie || '').match(/sid=(\w+)/)?.[1]);
  try {
    if (route === 'GET /' || route === 'GET /admin') {
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
      return res.end(fs.readFileSync(path.join(__dirname, 'public', url === '/' ? 'index.html' : 'admin.html')));
    }
    const type = {'/style.css':'text/css', '/app.js':'text/javascript'}[url];
    if (req.method === 'GET' && type) {
      res.writeHead(200, {'Content-Type': type + '; charset=utf-8'});
      return res.end(fs.readFileSync(path.join(__dirname, 'public', url.slice(1))));
    }
    if (route === 'GET /api/content') return send(200, {
      ...db.content,
      businessEmail: BUSINESS_EMAIL,
      businessWhatsApp: normalizePhone(db.content.whatsapp || BUSINESS_WHATSAPP)
    });
    if (route === 'POST /api/enquiry') {
      if (limited('e' + ip, 20)) return send(429);
      const b = await body(req), q = {at: Date.now(), who: str(b.who, 80), phone: str(b.phone, 20), email: str(b.email, 254), area: str(b.area, 100), details: str(b.details, 1000), whatsappConsent: b.whatsappConsent === true};
      if (!q.who || !/^[0-9+ ]{10,15}$/.test(q.phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q.email)) return send(400);
      db.enquiries.unshift(q); db.enquiries.splice(2000); save();
      return send(200, {saved: true, notifications: await notifyEnquiry(q)});
    }
    if (route === 'POST /api/login') {
      if (limited('l' + ip, 8)) return send(429);
      const hash = v => crypto.createHash('sha256').update(String(v)).digest();
      if (!crypto.timingSafeEqual(hash((await body(req)).password), hash(PASSWORD))) return send(401);
      const sid = crypto.randomBytes(24).toString('hex'); sessions.add(sid);
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure}`); return send(200);
    }
    if (!authed) return send(401);
    if (route === 'GET /api/enquiries') return send(200, db.enquiries);
    if (route === 'PUT /api/content') {
      const b = await body(req);
      const services = (Array.isArray(b.services) ? b.services : []).slice(0, 12).map(s => ({spot: str(s.spot, 30), name: str(s.name, 100), info: str(s.info, 400)})).filter(s => s.spot && s.name);
      if (!services.length) return send(400);
      db.content = {services, whatsapp: str(b.whatsapp, 20).replace(/\D/g, ''), phone: str(b.phone, 30)}; save(); return send(200);
    }
    send(404);
  } catch { send(400); }
}).listen(process.env.PORT || 3000, () => console.log('Running'));
