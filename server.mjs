import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const root = fileURLToPath(new URL('./', import.meta.url));
const dataDir = resolve(root, 'data');
await mkdir(dataDir, { recursive: true });
const db = new DatabaseSync(resolve(dataDir, 'careslot.sqlite'));
db.exec(await readFile(resolve(root, 'schema.sql'), 'utf8'));
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

const doctors = [
  { id: 'dr-chen', name: 'Dr. Maya Chen', specialty: 'Family medicine', color: '#dff2e8', initials: 'MC' },
  { id: 'dr-patel', name: 'Dr. Arjun Patel', specialty: 'Cardiology', color: '#e6edff', initials: 'AP' },
  { id: 'dr-rivera', name: 'Dr. Sofia Rivera', specialty: 'Dermatology', color: '#f8e7e1', initials: 'SR' },
  { id: 'dr-wilson', name: 'Dr. James Wilson', specialty: 'Pediatrics', color: '#f4e9d7', initials: 'JW' }
];
const insertDoctor = db.prepare('INSERT OR IGNORE INTO doctors (id, name, specialty, color, initials) VALUES (?, ?, ?, ?, ?)');
for (const doctor of doctors) insertDoctor.run(doctor.id, doctor.name, doctor.specialty, doctor.color, doctor.initials);

const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8' };
function send(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}
async function bodyJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 24_000) throw Object.assign(new Error('Request is too large.'), { status: 413 });
  }
  try { return JSON.parse(body || '{}'); }
  catch { throw Object.assign(new Error('Send valid JSON.'), { status: 400 }); }
}
function validDay(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value); }
function daySlots(day) {
  return ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30']
    .map(time => new Date(`${day}T${time}:00+05:30`).toISOString());
}
const listDoctors = db.prepare('SELECT id, name, specialty, color, initials FROM doctors ORDER BY name');
const listForDay = db.prepare(`SELECT a.id, a.doctor_id AS doctorId, a.patient_name AS patientName,
  a.patient_email AS patientEmail, a.starts_at AS startsAt, a.reason, a.status,
  d.name AS doctorName, d.specialty, d.color, d.initials
  FROM appointments a JOIN doctors d ON d.id = a.doctor_id
  WHERE substr(a.starts_at, 1, 10) = ? AND a.status = 'booked' ORDER BY a.starts_at`);
const findDoctor = db.prepare('SELECT id FROM doctors WHERE id = ?');
const insertAppointment = db.prepare(`INSERT INTO appointments
  (id, doctor_id, patient_name, patient_email, starts_at, reason) VALUES (?, ?, ?, ?, ?, ?)`);
const cancelAppointment = db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ? AND status = 'booked'");

const isSeeded = db.prepare("SELECT value FROM app_meta WHERE key = 'sample-data-seeded'").get();
if (!isSeeded) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const slots = daySlots(today);
  const samples = [
    ['sample-1', 'dr-chen', 'Avery Brooks', 'avery@example.test', slots[0], 'Annual check-up'],
    ['sample-2', 'dr-patel', 'Jordan Lee', 'jordan@example.test', slots[2], 'Follow-up visit'],
    ['sample-3', 'dr-rivera', 'Sam Taylor', 'sam@example.test', slots[4], 'Skin consultation'],
    ['sample-4', 'dr-wilson', 'Casey Morgan', 'casey@example.test', slots[6], 'Routine visit']
  ];
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const row of samples) insertAppointment.run(...row);
    db.prepare("INSERT INTO app_meta (key, value) VALUES ('sample-data-seeded', '1')").run();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

async function handleApi(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { status: 'ok', service: 'careslot' });
  if (req.method === 'GET' && url.pathname === '/api/doctors') return send(res, 200, { doctors: listDoctors.all() });
  if (req.method === 'GET' && url.pathname === '/api/appointments') {
    const day = url.searchParams.get('day');
    if (!validDay(day)) return send(res, 400, { error: 'Choose a valid date.' });
    return send(res, 200, { appointments: listForDay.all(day), slots: daySlots(day) });
  }
  if (req.method === 'POST' && url.pathname === '/api/appointments') {
    const input = await bodyJson(req);
    const patientName = String(input.patientName || '').trim().slice(0, 80);
    const patientEmail = String(input.patientEmail || '').trim().slice(0, 160);
    const reason = String(input.reason || '').trim().slice(0, 180);
    const startsAt = String(input.startsAt || '');
    const doctorId = String(input.doctorId || '');
    const date = new Date(startsAt);
    if (!patientName || !/^\S+@\S+\.\S+$/.test(patientEmail) || !reason || !findDoctor.get(doctorId) || Number.isNaN(date.valueOf())) {
      return send(res, 400, { error: 'Check the patient details, doctor, reason, and appointment time.' });
    }
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
    if (!daySlots(day).includes(date.toISOString())) return send(res, 400, { error: 'That appointment time is not available.' });
    const id = randomUUID();
    try {
      insertAppointment.run(id, doctorId, patientName, patientEmail, startsAt, reason);
      return send(res, 201, { appointment: { id, doctorId, patientName, patientEmail, startsAt, reason, status: 'booked' } });
    } catch (error) {
      if (String(error?.code || '').startsWith('SQLITE_CONSTRAINT')) return send(res, 409, { error: 'That slot was just booked. Choose another time.' });
      throw error;
    }
  }
  const cancelMatch = url.pathname.match(/^\/api\/appointments\/([\w-]+)\/cancel$/);
  if (req.method === 'POST' && cancelMatch) {
    const result = cancelAppointment.run(cancelMatch[1]);
    return result.changes ? send(res, 200, { ok: true }) : send(res, 404, { error: 'Booking not found or already cancelled.' });
  }
  if (req.method === 'POST' && url.pathname === '/api/notes/summarize') {
    const input = await bodyJson(req);
    const note = String(input.note || '').trim();
    if (!note || note.length > 5000) return send(res, 400, { error: 'Enter a note between 1 and 5,000 characters.' });
    if (!process.env.OPENAI_API_KEY) return send(res, 503, { error: 'AI summaries need an OPENAI_API_KEY. Add it to your local .env file and restart the app.' });
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        instructions: 'Summarize the supplied fictional clinic visit note in 3 concise bullet points: patient-reported concern, observations explicitly present, and follow-up explicitly present. Do not diagnose, infer facts, or recommend treatment. If a section is absent, say it was not included. Return only the summary.',
        input: note,
        store: false,
        max_output_tokens: 180
      }),
      signal: AbortSignal.timeout(20_000)
    });
    const result = await response.json();
    if (!response.ok) return send(res, 502, { error: 'The summary service could not complete the request. Check its configuration and try again.' });
    const summary = (result.output || []).flatMap(item => item.content || []).filter(item => item.type === 'output_text').map(item => item.text).join('\n').trim();
    if (!summary) return send(res, 502, { error: 'The summary service returned no text. Try again.' });
    return send(res, 200, { summary, model: process.env.OPENAI_MODEL || 'gpt-4o-mini', stored: false });
  }
  return send(res, 404, { error: 'API route not found.' });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    const requested = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const allowedFiles = new Set(['/index.html', '/styles.css', '/app.js']);
    if (!allowedFiles.has(requested)) return send(res, 404, { error: 'Page not found.' });
    const file = resolve(root, `.${requested}`);
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(content);
  } catch (error) {
    if (!res.headersSent) send(res, error.status || 500, { error: error.status ? error.message : 'Something went wrong. Please try again.' });
    else res.end();
  }
});
const port = Number(process.env.PORT || 4173);
const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
server.listen(port, host, () => console.log(`CareSlot is available at http://${host}:${port}`));

function closeDatabase() { db.close(); }
process.on('SIGINT', () => { closeDatabase(); process.exit(0); });
process.on('SIGTERM', () => { closeDatabase(); process.exit(0); });
