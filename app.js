const byId = id => document.getElementById(id);
const state = { doctors: [], appointments: [], slots: [], day: dateInIndia(), selectedSlot: '' };

function dateInIndia(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function prettyDate(value, options = { weekday: 'long', month: 'long', day: 'numeric' }) {
  return new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'Asia/Kolkata' }).format(new Date(`${value}T12:00:00+05:30`));
}
function timeLabel(value) {
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date(value));
}
function notice(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => toast.classList.remove('visible'), 2600);
}
async function request(url, options) {
  const response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'Request could not be completed.'), { status: response.status });
  return data;
}
function doctorById(id) { return state.doctors.find(doctor => doctor.id === id); }
function avatar(doctor, className = 'tiny-avatar') {
  return `<span class="${className}" style="background:${doctor?.color || '#e7eee8'}">${escapeHtml(doctor?.initials || 'CS')}</span>`;
}
function renderSchedule() {
  const items = state.appointments;
  byId('schedule-count').textContent = `${items.length} appointment${items.length === 1 ? '' : 's'} scheduled`;
  byId('metric-total').textContent = items.length;
  byId('metric-open').textContent = Math.max(0, state.slots.length * state.doctors.length - items.length);
  byId('metric-doctors').textContent = state.doctors.length;
  byId('provider-stack').innerHTML = state.doctors.slice(0, 4).map(doctor => avatar(doctor)).join('');
  byId('availability-date').textContent = prettyDate(state.day, { month: 'short', day: 'numeric' });
  if (!items.length) {
    byId('schedule-list').innerHTML = '<div class="empty-state"><strong>A clear schedule</strong>No appointments booked for this day yet.</div>';
  } else {
    byId('schedule-list').innerHTML = items.map(item => `<article class="schedule-item">
      <span class="schedule-time">${timeLabel(item.startsAt)}</span><span class="time-line"></span>${avatar(item, 'tiny-avatar')}
      <div><div class="patient-name">${escapeHtml(item.patientName)}</div><div class="patient-reason">${escapeHtml(item.reason)}</div></div>
      <span class="schedule-doctor">${escapeHtml(item.doctorName)}</span><button class="cancel-link" data-cancel="${escapeHtml(item.id)}" aria-label="Cancel appointment for ${escapeHtml(item.patientName)}">Cancel</button>
    </article>`).join('');
  }
  byId('availability-list').innerHTML = state.doctors.map(doctor => {
    const booked = items.filter(item => item.doctorId === doctor.id).length;
    return `<div class="availability-row">${avatar(doctor)}<div class="availability-info"><strong>${escapeHtml(doctor.name)}</strong><small>${escapeHtml(doctor.specialty)}</small></div><span class="availability-count">${Math.max(0, state.slots.length - booked)} open</span></div>`;
  }).join('');
}
function renderProviders() {
  byId('provider-list').innerHTML = state.doctors.slice(0, 4).map(doctor => `<div class="provider-row">${avatar(doctor)}<div><strong>${escapeHtml(doctor.name)}</strong><small>${escapeHtml(doctor.specialty)}</small></div><i class="on-duty" title="Available today"></i></div>`).join('');
  byId('booking-doctor').innerHTML = state.doctors.map(doctor => `<option value="${escapeHtml(doctor.id)}">${escapeHtml(doctor.name)} · ${escapeHtml(doctor.specialty)}</option>`).join('');
}
async function refreshDay() {
  byId('selected-day').value = state.day;
  byId('availability-date').textContent = prettyDate(state.day, { month: 'short', day: 'numeric' });
  try {
    const data = await request(`/api/appointments?day=${encodeURIComponent(state.day)}`);
    state.appointments = data.appointments;
    state.slots = data.slots;
    renderSchedule();
  } catch (error) {
    byId('schedule-list').innerHTML = `<div class="empty-state"><strong>Schedule unavailable</strong>${escapeHtml(error.message)}</div>`;
  }
}
function renderSlots() {
  const doctorId = byId('booking-doctor').value;
  const booked = new Set(state.appointments.filter(item => item.doctorId === doctorId).map(item => item.startsAt));
  const selectedDate = byId('booking-date').value;
  if (selectedDate !== state.day) {
    state.day = selectedDate;
    refreshDay().then(() => renderSlots());
    byId('slot-grid').innerHTML = '<span class="slot-empty">Loading openings…</span>';
    return;
  }
  const open = state.slots.filter(slot => !booked.has(slot));
  if (!open.length) {
    byId('slot-grid').innerHTML = '<span class="slot-empty">No openings for this provider and date.</span>';
    return;
  }
  byId('slot-grid').innerHTML = state.slots.map(slot => {
    const isBooked = booked.has(slot);
    const chosen = state.selectedSlot === slot;
    return `<button type="button" class="slot-button ${isBooked ? 'taken' : ''} ${chosen ? 'selected' : ''}" data-slot="${escapeHtml(slot)}" ${isBooked ? 'disabled' : ''} aria-pressed="${chosen}">${timeLabel(slot)}</button>`;
  }).join('');
}
function openBooking() {
  state.selectedSlot = '';
  byId('booking-date').value = state.day;
  byId('booking-time').value = '';
  byId('booking-error').classList.add('hidden');
  byId('booking-form').reset();
  byId('booking-date').value = state.day;
  byId('booking-doctor').value = state.doctors[0]?.id || '';
  renderSlots();
  byId('booking-dialog').showModal();
}
function closeBooking() { byId('booking-dialog').close(); }

byId('open-booking').addEventListener('click', openBooking);
byId('tip-booking').addEventListener('click', openBooking);
byId('close-dialog').addEventListener('click', closeBooking);
byId('cancel-dialog').addEventListener('click', closeBooking);
byId('booking-dialog').addEventListener('click', event => { if (event.target === byId('booking-dialog')) closeBooking(); });
byId('booking-doctor').addEventListener('change', () => { state.selectedSlot = ''; renderSlots(); });
byId('booking-date').addEventListener('change', () => { state.selectedSlot = ''; state.day = byId('booking-date').value; refreshDay().then(renderSlots); });
byId('slot-grid').addEventListener('click', event => {
  const button = event.target.closest('[data-slot]');
  if (!button || button.disabled) return;
  state.selectedSlot = button.dataset.slot;
  byId('booking-time').value = state.selectedSlot;
  renderSlots();
});
byId('booking-form').addEventListener('submit', async event => {
  event.preventDefault();
  const errorBox = byId('booking-error');
  errorBox.classList.add('hidden');
  const startsAt = state.selectedSlot;
  if (!startsAt) {
    errorBox.textContent = 'Choose an available time before confirming.';
    errorBox.classList.remove('hidden');
    return;
  }
  const submit = byId('confirm-booking');
  submit.disabled = true;
  submit.textContent = 'Booking…';
  try {
    await request('/api/appointments', { method: 'POST', body: JSON.stringify({
      doctorId: byId('booking-doctor').value,
      startsAt,
      patientName: byId('patient-name').value,
      patientEmail: byId('patient-email').value,
      reason: byId('visit-reason').value
    }) });
    closeBooking();
    await refreshDay();
    notice('Appointment confirmed.');
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove('hidden');
    if (error.status === 409) await refreshDay();
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Confirm appointment <span>→</span>';
  }
});
byId('schedule-list').addEventListener('click', async event => {
  const button = event.target.closest('[data-cancel]');
  if (!button) return;
  button.disabled = true;
  try {
    await request(`/api/appointments/${encodeURIComponent(button.dataset.cancel)}/cancel`, { method: 'POST' });
    await refreshDay();
    notice('Appointment cancelled. Its slot is open again.');
  } catch (error) { notice(error.message); button.disabled = false; }
});
byId('selected-day').addEventListener('change', () => { state.day = byId('selected-day').value || dateInIndia(); refreshDay(); });
byId('prev-day').addEventListener('click', () => shiftDay(-1));
byId('next-day').addEventListener('click', () => shiftDay(1));
function shiftDay(amount) {
  const date = new Date(`${state.day}T12:00:00+05:30`);
  date.setUTCDate(date.getUTCDate() + amount);
  state.day = dateInIndia(date);
  refreshDay();
}
byId('today-button').addEventListener('click', () => { state.day = dateInIndia(); refreshDay(); });
byId('view-all').addEventListener('click', () => byId('appointments').scrollIntoView({ behavior: 'smooth', block: 'start' }));
byId('show-providers').addEventListener('click', () => notice('All four demo providers are shown.'));
byId('load-sample').addEventListener('click', () => {
  byId('note-input').value = 'Patient reports a mild headache for two days and says rest has helped. No other concerns were recorded. Vitals were within the clinic’s usual range. A follow-up visit was discussed for next week.';
  updateCharacterCount();
});
function updateCharacterCount() { byId('char-count').textContent = `${byId('note-input').value.length.toLocaleString()} / 5,000`; }
byId('note-input').addEventListener('input', updateCharacterCount);
byId('summarize-button').addEventListener('click', async () => {
  const note = byId('note-input').value.trim();
  const output = byId('summary-output');
  if (!note) { output.textContent = 'Add a fictional note or load the example first.'; output.className = 'summary-output error'; return; }
  const button = byId('summarize-button');
  button.disabled = true;
  button.innerHTML = '<span>◌</span> Preparing summary…';
  output.className = 'summary-output';
  output.innerHTML = '<strong>AI DRAFT · REVIEW REQUIRED</strong>Generating a concise handoff…';
  try {
    const data = await request('/api/notes/summarize', { method: 'POST', body: JSON.stringify({ note }) });
    output.innerHTML = `<strong>AI DRAFT · REVIEW REQUIRED</strong>${escapeHtml(data.summary)}`;
  } catch (error) {
    output.textContent = error.message;
    output.className = 'summary-output error';
  } finally {
    button.disabled = false;
    button.innerHTML = '<span>✳</span> Summarize note';
  }
});
document.querySelectorAll('.nav-link').forEach(link => link.addEventListener('click', () => {
  document.querySelectorAll('.nav-link').forEach(item => item.classList.remove('active'));
  link.classList.add('active');
  const label = link.textContent.trim().replace(/\s+AI$/, '');
  byId('crumb-current').textContent = label;
  if (link.hash === '#notes') byId('notes').scrollIntoView({ behavior: 'smooth', block: 'start' });
  else if (link.hash === '#appointments') byId('appointments').scrollIntoView({ behavior: 'smooth', block: 'start' });
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}));

async function init() {
  byId('page-title').innerHTML = `Good morning, Jamie <span class="wave">✳</span>`;
  document.querySelector('.welcome-row .eyebrow').innerHTML = `${prettyDate(state.day, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()} <span class="eyebrow-dot"></span> YOUR CLINIC AT A GLANCE`;
  try {
    const data = await request('/api/doctors');
    state.doctors = data.doctors;
    renderProviders();
    await refreshDay();
  } catch (error) {
    byId('schedule-list').innerHTML = `<div class="empty-state"><strong>Could not load the clinic</strong>${escapeHtml(error.message)}</div>`;
  }
}
init();
