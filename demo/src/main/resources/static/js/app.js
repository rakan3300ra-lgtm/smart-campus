// FBSU Student Service System — single-page app (hash routing, state in localStorage).
(function () {
  'use strict';

  const D = window.SSS_DATA;
  const P = D.parking;
  const KEY = 'fbsu-sss-v1';
  const $ = (sel, root = document) => root.querySelector(sel);

  /* ---------------------------------------------------------------- helpers */

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const num = (n) => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (n) => `<span class="mono">${num(n)}</span> ر.س`;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toDate = (isoDate, time = '00:00') => new Date(`${isoDate}T${time}:00`);

  const dateFmt = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtDate = (isoDate) => (isoDate === iso(new Date()) ? 'اليوم' : dateFmt.format(toDate(isoDate)));

  function fmtTime(t) {
    const [h, m] = t.split(':').map(Number);
    return `<span class="mono">${pad(h % 12 || 12)}:${pad(m)}</span> ${h < 12 ? 'ص' : 'م'}`;
  }

  function addMinutes(t, mins) {
    const [h, m] = t.split(':').map(Number);
    const total = h * 60 + m + mins;
    return `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
  }

  // Pricing and time rules come from js/local-server.js, so what a screen quotes is what gets charged.
  const { nextSlotDate, bookingEnd, parkingCost, parkingHours, parkingGrace } = window.LOCAL_SERVER.rules;

  // Next five university working days (Sunday–Thursday) on which lastTime is still in the future.
  // In demo mode (always on in this build, see js/local-server.js) every day counts; graceMs keeps a slot in progress bookable.
  function workingDays(lastTime, graceMs = 0) {
    const days = [];
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    while (days.length < 5) {
      if ((state.demo || d.getDay() <= 4) && toDate(iso(d), lastTime).getTime() + graceMs > Date.now()) days.push(iso(d));
      d.setDate(d.getDate() + 1);
    }
    return days;
  }

  const fmtDuration = (mins) => (mins % 60 === 0 ? `<span class="mono">${mins / 60}</span> س` : `<span class="mono">${mins}</span> د`);

  function fmtLeft(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  }

  const ICONS = {
    parking: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/>',
    flex: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    tutoring: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 2.5 9 2.5 12 0v-5"/><path d="M22 10v6"/>',
    office: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    rooms: '<path d="M4 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><path d="M2 21h20"/><path d="M16 8h3a1 1 0 0 1 1 1v12"/><path d="M12 12v.01"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z"/><path d="M17 14h.01"/>',
    bookings: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5"/><path d="M5 12h11"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    arrow: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17v.01"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6l2-8Z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M4 4l16 16"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6A17.3 17.3 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>'
  };
  const icon = (name) =>
    `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  /* ------------------------------------------------------------------ state */

  // This file keeps only the session token and the theme. Accounts, bookings and the wallet are
  // owned by js/local-server.js ("the server" in the comments below), which runs in this page.
  const EMPTY = () => ({ demo: false, balance: 0, tuition: { total: 0, paid: 0 }, bookings: [], txns: [], takenKeys: [], busySpots: [], gateLog: [], users: [] });

  // The session is kept per tab (sessionStorage) so two tabs can hold two accounts, e.g. a student
  // and a guard. localStorage keeps the most recent sign-in, which a newly opened tab starts with.
  const readStore = (store) => {
    try { return JSON.parse(store.getItem(KEY)) || {}; } catch (e) { return {}; }
  };
  const tabStore = () => { try { return window.sessionStorage; } catch (e) { return null; } };

  function loadLocal() {
    const shared = readStore(localStorage);
    const tab = tabStore() ? readStore(tabStore()) : {};
    // A tab that signed out stays signed out on reload instead of adopting another tab's account.
    // A new tab starts with the most recent sign-in, but marks it as borrowed (own: false): signing
    // out of a borrowed session only forgets it here and leaves the tab that created it signed in.
    const s = 'session' in tab ? tab.session : (shared.session ? { ...shared.session, own: false } : null);
    const valid = s && s.token && s.username && s.name && ['admin', 'student', 'guard'].includes(s.role);
    return { session: valid ? s : null, theme: shared.theme };
  }

  // signedOutToken: the session this tab just ended, so another tab's saved account is left alone.
  function save(signedOutToken) {
    try { if (tabStore()) tabStore().setItem(KEY, JSON.stringify({ session: state.session })); } catch (e) { /* ignore */ }
    try {
      const saved = readStore(localStorage).session;
      const others = !state.session && saved && saved.token !== signedOutToken;
      localStorage.setItem(KEY, JSON.stringify({ session: others ? saved : state.session, theme: state.theme }));
    } catch (e) { /* ignore */ }
  }

  const local = loadLocal();
  let state = { ...EMPTY(), session: local.session || null, theme: local.theme || document.documentElement.dataset.theme || 'dark' };

  function signOut() {
    stopScan();
    const endedToken = state.session ? state.session.token : '';
    state = { ...EMPTY(), session: null, theme: state.theme };
    ui.gate = null;
    ui.gateError = '';
    save(endedToken);
    closeModal();
    if (location.hash) location.hash = '';
    render();
  }

  // The platform's logic runs in this page (js/local-server.js); there is no network call.
  // Kept async so screens are written the same way they would be against a real backend.
  async function api(method, url, body) {
    const res = await window.BACKEND_API(method, url, body, state.session ? state.session.token : '');
    if (res.status === 401 && state.session) {
      signOut();
      throw new Error('انتهت الجلسة. سجّل الدخول من جديد.');
    }
    if (res.status !== 200) throw new Error(res.data.error || 'حدث خطأ غير متوقع.');
    return res.data;
  }

  // Adopt whatever the server sent: wallet data, profile, the gate log, the user list.
  function applyServer(data) {
    if (data.config) state.demo = Boolean(data.config.demo);
    if (data.state) Object.assign(state, data.state);
    if (data.profile) {
      const { vehicle, ...who } = data.profile;
      Object.assign(D.student, who);
      Object.assign(P.vehicle, vehicle);
      if (state.session && state.session.name !== who.name) { state.session.name = who.name; save(); }
    }
    if (data.gateLog) state.gateLog = data.gateLog;
    if (data.users) state.users = data.users;
  }

  // One call brings everything this account may see.
  async function refresh() {
    if (!state.session) return;
    applyServer(await api('GET', '/api/me'));
  }

  const ui = { tutorQuery: '', tutorCourse: 'all', bookingsTab: 'upcoming', parkSector: 'all', lastFocus: null, hadActive: false,
    gate: null, gateError: '' };

  const isUpcoming = (b) => b.status === 'confirmed' && bookingEnd(b) > Date.now();
  // Still relevant to the student: not finished yet, or the car is inside on it (even past its time).
  const isActive = (b) => isUpcoming(b) || Boolean(b.inside);
  const upcoming = () => state.bookings.filter(isActive)
    .sort((a, b) => toDate(a.date, a.time) - toDate(b.date, b.time));
  const isTaken = (key) => state.takenKeys.includes(key) ||
    state.bookings.some((b) => b.key === key && b.status === 'confirmed');
  const activeSession = (roomId) => state.bookings.find((b) =>
    b.type === 'room' && b.status === 'confirmed' && b.endsAt && b.endsAt > Date.now() && (!roomId || b.ref === roomId));

  /* ----------------------------------------------------------------- toasts */

  function toast(message, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${kind === 'warn' ? 'warn' : ''}`;
    el.innerHTML = `${icon(kind === 'warn' ? 'alert' : 'check')}<span>${esc(message)}</span>`;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  /* ------------------------------------------------------------------ modal */

  const FINE_POINTER = window.matchMedia('(pointer: fine)').matches;

  function openModal(html) {
    if (!ui.lastFocus) ui.lastFocusKey = focusSelector(document.activeElement);
    ui.lastFocus = ui.lastFocus || document.activeElement;
    $('#modal-root').innerHTML =
      `<div class="modal-backdrop" data-action="backdrop"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">${html}</div></div>`;
    // With a keyboard, start in the first field. On touch, focus the dialog itself so the on-screen keyboard stays down.
    const first = FINE_POINTER
      ? $('#modal-root input, #modal-root select, #modal-root textarea, #modal-root .modal-foot button')
      : $('#modal-root .modal');
    if (first) first.focus();
  }

  function closeModal() {
    $('#modal-root').innerHTML = '';
    // The opener may have been redrawn while the dialog was open: find the same control again.
    const back = ui.lastFocus && document.contains(ui.lastFocus) ? ui.lastFocus
      : ui.lastFocusKey ? $(ui.lastFocusKey) : null;
    if (back) back.focus();
    ui.lastFocus = null;
    ui.lastFocusKey = '';
  }

  const modalHead = (title, sub) => `
    <div class="modal-head">
      <div><h3 id="modal-title">${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>
      <button class="icon-btn" data-action="close-modal" aria-label="إغلاق">${icon('x')}</button>
    </div>`;

  const slotOption = (name, value, label, opts = {}) => `
    <label class="option">
      <input type="radio" name="${name}" value="${esc(value)}" ${opts.checked ? 'checked' : ''} ${opts.disabled ? 'disabled' : ''} required>
      <span>${label}</span>
    </label>`;

  // Radio options for weekly slots (tutors / faculty); taken slots are disabled.
  function weeklySlotOptions(type, entity) {
    let picked = false;
    return entity.slots
      .map((s) => ({ date: nextSlotDate(s.dow, s.time), time: s.time }))
      .sort((a, b) => toDate(a.date, a.time) - toDate(b.date, b.time))
      .map((s) => {
        const disabled = isTaken(`${type}:${entity.id}:${s.date}:${s.time}`);
        const checked = !disabled && !picked;
        if (checked) picked = true;
        return slotOption('slot', `${s.date}|${s.time}`,
          `${fmtDate(s.date)}<br>${fmtTime(s.time)}`, { checked, disabled });
      }).join('');
  }

  function tutoringModal(tutor) {
    openModal(`
      ${modalHead('حجز حصة تقوية', `${esc(tutor.name)} • ${esc(tutor.code)} ${esc(tutor.course)}`)}
      <form data-form="tutoring" data-ref="${tutor.id}" novalidate>
        <div class="modal-body">
          <fieldset class="field">
            <legend>اختر الموعد</legend>
            <div class="options">${weeklySlotOptions('tutoring', tutor)}</div>
          </fieldset>
          <div class="field">
            <label for="f-hours">مدة الحصة</label>
            <select class="input" id="f-hours" name="hours">
              <option value="1">ساعة واحدة</option><option value="2">ساعتان</option><option value="3">3 ساعات</option>
            </select>
          </div>
          <div class="field">
            <label for="f-note">ما الذي تريد مراجعته؟ <span class="muted">(اختياري)</span></label>
            <textarea class="input" id="f-note" name="note" maxlength="200" placeholder="مثال: مراجعة الشابتر الثالث وحل نماذج الميدتيرم…" autocomplete="off"></textarea>
          </div>
          <div class="summary" id="cost-summary">${costSummary(1)}</div>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="submit">تأكيد الحجز والخصم من الرصيد</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  function costSummary(hours) {
    const cost = hours * D.hourRate;
    const after = state.balance - cost;
    return `
      <div class="kv"><span>التكلفة (${hours} × ${D.hourRate} ر.س)</span><strong>${money(cost)}</strong></div>
      <div class="kv"><span>الرصيد بعد الخصم</span><strong style="color:var(${after < 0 ? '--danger-text' : '--ok-text'})">${money(after)}</strong></div>`;
  }

  function officeModal(f) {
    openModal(`
      ${modalHead('حجز موعد ساعات مكتبية', `${esc(f.name)} • ${esc(f.role)}`)}
      <form data-form="office" data-ref="${f.id}" novalidate>
        <div class="modal-body">
          <fieldset class="field">
            <legend>الموعد المتاح</legend>
            <div class="options">${weeklySlotOptions('office', f)}</div>
          </fieldset>
          <fieldset class="field">
            <legend>مدة اللقاء</legend>
            <div class="options">
              ${slotOption('duration', '15', '15 دقيقة', { checked: true })}
              ${slotOption('duration', '30', '30 دقيقة')}
            </div>
          </fieldset>
          <div class="field">
            <label for="f-topic">موضوع اللقاء</label>
            <input class="input" id="f-topic" name="topic" maxlength="120" required placeholder="مثال: مناقشة مقترح مشروع التخرج…" autocomplete="off">
            <span class="hint">يصل إشعار فوري إلى ${esc(f.name)} بمجرد تأكيد الحجز.</span>
          </div>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="submit">تأكيد الموعد</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  function roomSlotOptions(roomId, date) {
    let picked = false;
    return D.roomSlots.map((t) => {
      const disabled = isTaken(`room:${roomId}:${date}:${t}`) || toDate(date, t) <= new Date();
      const checked = !disabled && !picked;
      if (checked) picked = true;
      return slotOption('slot', t, `${fmtTime(t)}`, { checked, disabled });
    }).join('');
  }

  function roomModal(room) {
    const days = workingDays(D.roomSlots[D.roomSlots.length - 1]);
    openModal(`
      ${modalHead('حجز قاعة / معمل', `${esc(room.name)} • السعة ${room.capacity} طلاب`)}
      <form data-form="room" data-ref="${room.id}" novalidate>
        <div class="modal-body">
          <div class="field">
            <label for="f-date">اليوم</label>
            <select class="input" id="f-date" name="date">
              ${days.map((d) => `<option value="${d}">${fmtDate(d)}</option>`).join('')}
            </select>
          </div>
          <fieldset class="field">
            <legend>وقت البداية</legend>
            <div class="options" id="room-slots" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr))">${roomSlotOptions(room.id, days[0])}</div>
          </fieldset>
          <fieldset class="field">
            <legend>مدة الحجز</legend>
            <div class="options">
              ${slotOption('duration', '20', '20 دقيقة', { checked: true })}
              ${slotOption('duration', '30', '30 دقيقة')}
            </div>
            <span class="hint">الإخلاء إلزامي عند انتهاء المدة لضمان العدالة في استخدام المرافق.</span>
          </fieldset>
          <div class="field">
            <label for="f-team">أعضاء الفريق <span class="muted">(اختياري، حتى ${room.capacity - 1} زملاء)</span></label>
            <input class="input" id="f-team" name="team" maxlength="120" placeholder="مثال: راكان المطيري، عبد العزيز السالم…" autocomplete="off">
          </div>
          <div class="field">
            <label for="f-purpose">الغرض من الحجز</label>
            <input class="input" id="f-purpose" name="purpose" maxlength="120" required placeholder="مثال: إنجاز واجب هندسة البرمجيات…" autocomplete="off">
          </div>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="submit">تأكيد حجز القاعة</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  function tuitionModal() {
    const remaining = state.tuition.total - state.tuition.paid;
    const max = Math.min(state.balance, remaining);
    openModal(`
      ${modalHead('سداد الرسوم الدراسية من الرصيد', 'يُخصم المبلغ من رصيدك الجامعي ويُقيَّد مباشرة على حسابك لدى الشؤون المالية.')}
      <form data-form="tuition" novalidate>
        <div class="modal-body">
          <div class="summary" style="margin-bottom:14px">
            <div class="kv"><span>الرصيد المتاح</span><strong>${money(state.balance)}</strong></div>
            <div class="kv"><span>الرسوم المتبقية</span><strong>${money(remaining)}</strong></div>
          </div>
          <div class="field">
            <label for="f-amount">المبلغ المراد سداده (ر.س)</label>
            <input class="input mono" id="f-amount" name="amount" type="number" inputmode="decimal" min="1" max="${max}" step="0.01" value="${max}" autocomplete="off" required>
            <span class="hint">الحد الأقصى: ${num(max)} ر.س</span>
          </div>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-gold" type="submit">تأكيد السداد</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  const receiptHtml = (txn) => `
    <div class="receipt">
      <div class="receipt-head"><span>إيصال سداد رسوم دراسية إلكتروني</span><span class="mono">${txn.id}</span></div>
      <div class="kv"><span>المستفيد</span><strong>${esc(D.student.name)} — <span class="mono">${D.student.id}</span></strong></div>
      <div class="kv"><span>المبلغ المخصوم</span><strong>${money(Math.abs(txn.amount))}</strong></div>
      <div class="kv"><span>التاريخ</span><strong>${fmtDate(iso(new Date(txn.ts)))}</strong></div>
      <div class="kv"><span>البيان</span><strong>${esc(txn.label)}</strong></div>
      <div class="ok">${icon('check')} معتمد من عمادة القبول والتسجيل والشؤون المالية</div>
    </div>`;

  function receiptModal(txn) {
    openModal(`
      ${modalHead('إيصال السداد')}
      <div class="modal-body">${receiptHtml(txn)}</div>
      <div class="modal-foot">
        <button class="btn btn-primary" data-action="print">طباعة الإيصال</button>
        <button class="btn btn-ghost" data-action="close-modal">إغلاق</button>
      </div>`);
  }

  function successModal(b, title = 'تم تأكيد الحجز') {
    openModal(`
      ${modalHead(title)}
      <div class="modal-body">
        ${b.type === 'parking' ? `
        ${passBlock(b)}
        <p class="pass-line"><bdi>${esc(b.sub)}</bdi>${b.cost ? ` <span class="muted">— المبلغ</span> <bdi>${money(b.cost)}</bdi>` : ''}</p>` : `
        <div class="success-mark">${icon('check')}</div>
        <div class="summary">
          <div class="kv"><span>رقم الحجز</span><strong class="mono">${b.id}</strong></div>
          <div class="kv"><span>الخدمة</span><strong>${esc(b.title)}</strong></div>
          <div class="kv"><span>الموعد</span><strong>${fmtDate(b.date)} — ${fmtTime(b.time)}</strong></div>
          <div class="kv"><span>المدة</span><strong>${fmtDuration(b.duration)}</strong></div>
          <div class="kv"><span>المكان</span><strong>${esc(b.location)}</strong></div>
          ${b.cost ? `<div class="kv"><span>المبلغ المخصوم</span><strong>${money(b.cost)}</strong></div>` : ''}
        </div>`}
      </div>
      <div class="modal-foot">
        <a class="btn btn-primary" href="#/bookings" data-action="close-modal">عرض حجوزاتي</a>
        <button class="btn btn-ghost" data-action="close-modal">تم</button>
      </div>`);
  }

  function profileModal() {
    openModal(`
      ${modalHead('حسابي', `الرقم الجامعي <span class="mono">${esc(D.student.id)}</span>`)}
      <form data-form="profile" novalidate>
        <div class="modal-body">
          <div class="field">
            <label for="a-name">الاسم الكامل</label>
            <input class="input" id="a-name" name="name" maxlength="60" autocomplete="name" value="${esc(D.student.name)}" required>
          </div>
          <div class="grid grid-2" style="gap:12px">
            <div class="field">
              <label for="a-plate">رقم لوحة المركبة</label>
              <input class="input" id="a-plate" name="plate" maxlength="20" autocomplete="off" value="${esc(P.vehicle.plate || '')}" required>
            </div>
            <div class="field">
              <label for="a-model">نوع المركبة <span class="muted">(اختياري)</span></label>
              <input class="input" id="a-model" name="model" maxlength="40" autocomplete="off" value="${esc(P.vehicle.model || '')}">
            </div>
          </div>
          <span class="hint">تغيير اللوحة يُطبَّق على تصاريح المواقف القادمة التي لم تدخل بها بعد.</span>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="submit">حفظ</button>
          <button class="btn btn-ghost" type="button" data-action="password">تغيير كلمة المرور</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  function passwordModal() {
    openModal(`
      ${modalHead('تغيير كلمة المرور', 'ستُسجَّل خروجك من الأجهزة الأخرى.')}
      <form data-form="password" novalidate>
        <div class="modal-body">
          <div class="field">
            <label for="a-current">كلمة المرور الحالية</label>
            <input class="input" id="a-current" name="current" type="password" autocomplete="current-password" required>
          </div>
          <div class="field">
            <label for="a-next">كلمة المرور الجديدة</label>
            <input class="input" id="a-next" name="next" type="password" autocomplete="new-password" minlength="8" required>
            <span class="hint">8 أحرف على الأقل.</span>
          </div>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="submit">تغيير كلمة المرور</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  function cancelModal(b) {
    openModal(`
      ${modalHead('إلغاء الحجز؟', `${esc(b.title)} — ${fmtDate(b.date)} ${fmtTime(b.time)}`)}
      <div class="modal-body">
        <p>${b.cost ? `سيُعاد مبلغ ${money(b.cost)} إلى رصيدك الجامعي.` : 'سيُتاح الموعد لطلاب آخرين فور الإلغاء.'}</p>
      </div>
      <div class="modal-foot">
        <button class="btn btn-danger" data-action="confirm-cancel" data-id="${b.id}">نعم، إلغاء الحجز</button>
        <button class="btn btn-ghost" data-action="close-modal">تراجع</button>
      </div>`);
  }

  function resetModal() {
    openModal(`
      ${modalHead('إعادة ضبط بياناتك؟')}
      <div class="modal-body">
        <p>ستُحذف حجوزاتك وعملياتك ويعود رصيدك إلى قيمته الأولى. لا يمكن التراجع عن ذلك.</p>
      </div>
      <div class="modal-foot">
        <button class="btn btn-danger" data-action="confirm-reset">نعم، أعد الضبط</button>
        <button class="btn btn-ghost" data-action="close-modal">تراجع</button>
      </div>`);
  }

  /* ------------------------------------------------------------------ views */

  // One app for everyone: each screen lists the roles that may open it.
  const WALLET = ['student', 'admin'];
  const ROUTES = {
    dashboard: { title: 'الرئيسية', short: 'الرئيسية', icon: 'home', view: dashboardView, roles: WALLET },
    parking: { title: 'المواقف الذكية', short: 'المواقف', icon: 'parking', view: parkingView, roles: WALLET },
    tutoring: { title: 'التدريس الأقراني', short: 'التدريس', icon: 'tutoring', view: tutoringView, roles: WALLET },
    office: { title: 'الساعات المكتبية', short: 'المكتبية', icon: 'office', view: officeView, roles: WALLET },
    rooms: { title: 'القاعات والمعامل', short: 'القاعات', icon: 'rooms', view: roomsView, roles: WALLET },
    wallet: { title: 'المحفظة والرسوم', short: 'المحفظة', icon: 'wallet', view: walletView, roles: WALLET },
    bookings: { title: 'حجوزاتي', short: 'حجوزاتي', icon: 'bookings', view: bookingsView, roles: WALLET },
    gate: { title: 'بوابة الأمن', short: 'البوابة', icon: 'search', view: gateView, roles: ['guard', 'admin'] },
    users: { title: 'المستخدمون', short: 'المستخدمون', icon: 'users', view: usersView, roles: ['admin'] }
  };

  // On a phone the bottom bar shows these screens; the rest sit behind «المزيد».
  const PRIMARY = { admin: ['dashboard', 'parking', 'gate', 'bookings'], student: ['dashboard', 'parking', 'bookings', 'wallet'], guard: ['gate'] };
  const isPrimary = (name) => (PRIMARY[role()] || []).includes(name);

  const ROLE_LABEL = { admin: 'مدير النظام', student: 'طالب', guard: 'حارس أمن' };
  const role = () => (state.session ? state.session.role : '');
  const hasWallet = () => WALLET.includes(role());
  const allowedRoutes = () => Object.keys(ROUTES).filter((name) => ROUTES[name].roles.includes(role()));

  // The screen in the address bar if this role may open it, otherwise the role's first screen.
  const currentRoute = () => {
    const name = location.hash.replace(/^#\/?/, '');
    const allowed = allowedRoutes();
    return allowed.includes(name) ? name : allowed[0] || 'dashboard';
  };

  const TYPE_META = {
    parking: { icon: 'parking', label: 'موقف سيارة', cls: 'parking' },
    tutoring: { icon: 'tutoring', label: 'حصة تقوية', cls: '' },
    office: { icon: 'office', label: 'ساعات مكتبية', cls: 'office' },
    room: { icon: 'rooms', label: 'قاعة / معمل', cls: 'room' }
  };

  function bookingItem(b, withActions = true) {
    const meta = TYPE_META[b.type];
    const live = b.endsAt && b.endsAt > Date.now() && b.status === 'confirmed';
    const status = b.status === 'cancelled' ? '<span class="pill pill-off">ملغى</span>'
      : b.inside ? (isUpcoming(b) ? '<span class="pill pill-info">داخل الحرم</span>' : '<span class="pill pill-busy">داخل الحرم — تجاوزت المدة</span>')
      : live ? '<span class="pill pill-busy">جلسة جارية</span>'
      : isUpcoming(b) ? '<span class="pill pill-ok">مؤكد</span>'
      : '<span class="pill pill-off">منتهٍ</span>';
    return `
      <div class="item ${b.status === 'cancelled' ? 'cancelled' : ''}">
        <div class="item-icon ${meta.cls}">${icon(meta.icon)}</div>
        <div class="item-body">
          <div class="item-title">${esc(b.title)}</div>
          <div class="item-sub">${meta.label} • <span class="mono">${esc(b.id)}</span> • ${fmtDate(b.date)} • ${fmtTime(b.time)} • ${fmtDuration(b.duration)}</div>
          <div class="item-sub">${esc(b.sub)}</div>
        </div>
        <div class="item-side">
          ${status}
          ${b.type === 'parking' && b.pass && isActive(b) ? `<button class="btn btn-gold btn-sm" data-action="show-pass" data-id="${b.id}">عرض التصريح</button>` : ''}
          ${withActions && isUpcoming(b) && !live && !b.inside ? `<button class="btn btn-danger btn-sm" data-action="cancel" data-id="${b.id}">إلغاء</button>` : ''}
        </div>
      </div>`;
  }

  const emptyState = (text, href, cta) => `
    <div class="empty">${icon('inbox')}<p>${text}</p>
      ${href ? `<p style="margin-top:10px"><a class="btn btn-primary btn-sm" href="${href}">${cta}</a></p>` : ''}
    </div>`;

  function sessionTimer(b) {
    return `
      <div class="timer">
        <div>
          <div class="timer-label">الوقت المتبقي للإخلاء الإلزامي</div>
          <div class="timer-value" data-countdown>${fmtLeft(b.endsAt - Date.now())}</div>
        </div>
        <div class="timer-meta">
          <div>البداية: <strong>${fmtTime(b.time)}</strong></div>
          <div>المغادرة: <strong>${fmtTime(addMinutes(b.time, b.duration))}</strong></div>
        </div>
      </div>`;
  }

  function tuitionProgress() {
    const { total, paid } = state.tuition;
    const pct = total ? Math.round((paid / total) * 100) : 0;
    return `
      <div class="kv"><span>إجمالي رسوم الفصل</span><strong>${money(total)}</strong></div>
      <div class="kv"><span>المُسدد</span><strong style="color:var(--ok-text)">${money(paid)} (${pct}%)</strong></div>
      <div class="kv"><span>المتبقي</span><strong>${money(total - paid)}</strong></div>
      <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="نسبة سداد الرسوم" style="margin-top:8px"><i style="width:${pct}%"></i></div>`;
  }

  function dashboardView() {
    const next = upcoming();
    const live = activeSession();
    const stats = [
      { icon: 'wallet', gold: true, value: num(state.balance), unit: 'ر.س', label: 'الرصيد الجامعي' },
      { icon: 'bookings', value: next.length, unit: '', label: 'حجوزات قادمة' },
      { icon: 'tutoring', value: D.student.tutorHours, unit: 'ساعة', label: `ساعات تدريس مكتملة — <span class="mono">${D.student.tutorCourse}</span>` },
      { icon: 'office', gold: true, value: num(state.tuition.total - state.tuition.paid), unit: 'ر.س', label: 'الرسوم الدراسية المتبقية' }
    ];
    const services = [
      { href: '#/parking', icon: 'parking', title: 'المواقف الذكية', text: `خريطة حية لـ 30 موقفاً، حجز بـ ${num(P.lecturePrice)} ر.س للمحاضرة مع تصريح باركود للبوابة، وتبادل ذكي يكسبك رصيداً.` },
      { href: '#/tutoring', icon: 'tutoring', title: 'التدريس الأقراني', text: `احجز حصة تقوية مع طالب متميز بسعر موحد ${D.hourRate} ر.س للساعة.` },
      { href: '#/office', icon: 'office', title: 'الساعات المكتبية', text: 'موعد مباشر مع العميد أو رئيسة القسم أو مكتب الإرشاد.' },
      { href: '#/rooms', icon: 'rooms', title: 'القاعات والمعامل', text: 'قاعات عمل جماعي ومعامل حاسب بفترات محددة ومؤقت إخلاء.' },
      { href: '#/wallet', icon: 'wallet', title: 'المحفظة والرسوم', text: 'حوّل رصيد التدريس إلى سداد مباشر للرسوم الدراسية.' }
    ];
    return `
      <section class="hero">
        <h2>أهلاً <span>${esc(D.student.short)}</span>، كل خدماتك الجامعية في مكان واحد</h2>
        <p>${esc(D.student.college)} • ${esc(D.student.term)}</p>
        <div class="hero-actions">
          <a class="btn btn-gold" href="#/tutoring">${icon('tutoring')} احجز حصة تقوية</a>
          <a class="btn btn-ghost" href="#/parking">${icon('parking')} احجز موقفاً</a>
          <a class="btn btn-ghost" href="#/rooms">${icon('rooms')} احجز قاعة لفريقك</a>
        </div>
      </section>

      <div class="grid grid-4">
        ${stats.map((s) => `
          <div class="card stat">
            <div class="stat-icon ${s.gold ? 'gold' : ''}">${icon(s.icon)}</div>
            <div>
              <div class="stat-value"><span class="mono">${s.value}</span> <small>${s.unit}</small></div>
              <div class="stat-label">${s.label}</div>
            </div>
          </div>`).join('')}
      </div>

      ${live ? `
        <div class="section-title"><h3>جلسة جارية الآن</h3><a class="link" href="#/rooms">إدارة الجلسة</a></div>
        <div class="card accent-busy">
          <div class="person"><div><div class="person-name">${esc(live.title)}</div><div class="item-sub">${esc(live.sub)}</div></div>
          <span class="pill pill-busy">مشغول حالياً</span></div>
          ${sessionTimer(live)}
        </div>` : ''}

      <div class="grid grid-split">
        <div>
          <div class="section-title"><h3>مواعيدك القادمة</h3><a class="link" href="#/bookings">عرض الكل</a></div>
          <div class="list">
            ${next.length ? next.slice(0, 3).map((b) => bookingItem(b, false)).join('')
              : emptyState('لا توجد مواعيد قادمة.', '#/tutoring', 'احجز أول موعد')}
          </div>
        </div>
        <div>
          <div class="section-title"><h3>سداد الرسوم الدراسية</h3><a class="link" href="#/wallet">المحفظة</a></div>
          <div class="card accent-gold">${tuitionProgress()}</div>
        </div>
      </div>

      <div class="section-title"><h3>الخدمات</h3></div>
      <div class="grid grid-auto">
        ${services.map((s) => `
          <a class="card service" href="${s.href}">
            <div class="stat-icon">${icon(s.icon)}</div>
            <h4>${s.title}</h4><p>${s.text}</p>
            <span class="go">انتقل للخدمة ${icon('arrow')}</span>
          </a>`).join('')}
      </div>`;
  }

  /* ---------------------------------------------------------------- parking */

  const spots = () => P.sectors.flatMap((sector) =>
    Array.from({ length: sector.to - sector.from + 1 }, (_, i) => ({ n: sector.from + i, sector })));
  const spotLabel = (n) => `#${pad(n)}`;
  const myParking = (n) => state.bookings.find((b) =>
    b.type === 'parking' && isActive(b) && (n === undefined || b.ref === String(n)));

  function spotStatus(spot) {
    const mine = myParking(spot.n);
    if (mine) return mine.shared ? 'flex' : 'mine';
    if (spot.sector.facultyOnly && !state.facultyParking) return 'faculty';
    if (P.occupied.includes(spot.n) || state.busySpots.includes(spot.n)) return 'occupied';
    return P.flex.includes(spot.n) ? 'flex' : 'available';
  }

  const SPOT_META = {
    available: { label: 'متاح الآن', hint: 'احجز الآن' },
    occupied: { label: 'مشغول', hint: 'غير متاح' },
    flex: { label: 'تبادل ذكي', hint: 'خصم ساعة' },
    mine: { label: 'محجوز لك', hint: 'عرض التصريح' },
    faculty: { label: 'أعضاء التدريس', hint: 'غير متاح للطلاب' }
  };

  // Priced per lecture slot (P.lectureMinutes); smart-swap bays get one hour's rate off.
  const round2 = (n) => Math.round(n * 100) / 100;

  function parkingCostSummary(lectures, flex) {
    const base = round2(lectures * P.lecturePrice);
    const total = parkingCost(lectures, flex);
    return `
      <div class="kv"><span>التعرفة (${lectures} محاضرة × ${num(P.lecturePrice)} ر.س)</span><strong>${money(base)}</strong></div>
      ${flex ? `<div class="kv"><span>خصم التبادل الذكي</span><strong style="color:var(--ok-text)">− ${money(P.rate)}</strong></div>` : ''}
      <div class="kv"><span>الإجمالي المستحق</span><strong style="color:var(--gold-text)">${money(total)}</strong></div>
      <div class="kv"><span>الرصيد بعد الخصم</span><strong style="color:var(${state.balance - total < 0 ? '--danger-text' : '--ok-text'})">${money(state.balance - total)}</strong></div>`;
  }


  const parkingStartOptions = (date) => parkingHours()
    .filter((t) => toDate(date, t).getTime() + parkingGrace() > Date.now())
    .map((t) => `<option value="${t}">${pad(Number(t.slice(0, 2)) % 12 || 12)}:00 ${t < '12:00' ? 'ص' : 'م'}</option>`).join('');

  function parkingModal(spot, flex) {
    const hours = parkingHours();
    const days = workingDays(hours[hours.length - 1], parkingGrace());
    openModal(`
      ${modalHead(`حجز الموقف ${spotLabel(spot.n)}`, `قطاع ${spot.sector.id} — ${esc(spot.sector.name)}${flex ? ' • موقف تبادل ذكي' : ''}`)}
      <form data-form="parking" data-ref="${spot.n}" data-flex="${flex ? 1 : 0}" novalidate>
        <div class="modal-body">
          <div class="field">
            <label for="p-date">اليوم</label>
            <select class="input" id="p-date" name="date">${days.map((d) => `<option value="${d}">${fmtDate(d)}</option>`).join('')}</select>
          </div>
          <div class="grid grid-2" style="gap:12px">
            <div class="field">
              <label for="p-start">من الساعة</label>
              <select class="input" id="p-start" name="start">${parkingStartOptions(days[0])}</select>
            </div>
            <div class="field">
              <label for="p-lectures">عدد المحاضرات</label>
              <select class="input" id="p-lectures" name="lectures">
                ${[1, 2, 3, 4].map((n) => `<option value="${n}">${n} (${fmtDuration(n * P.lectureMinutes).replace(/<[^>]+>/g, '')})</option>`).join('')}
              </select>
              <span class="hint">مدة المحاضرة ${P.lectureMinutes} دقيقة. البقاء بعد انتهاء المدة يُحتسب بسعر محاضرة جديدة عند الخروج.</span>
            </div>
          </div>
          <div class="summary" style="margin-bottom:10px">
            <div class="kv"><span>المركبة المسجلة</span><strong>${esc(P.vehicle.model || '—')}</strong></div>
            <div class="kv"><span>رقم اللوحة</span><strong style="color:var(--gold-text)">${esc(P.vehicle.plate)}</strong></div>
          </div>
          <div class="summary" id="p-cost">${parkingCostSummary(1, flex)}</div>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="submit">تأكيد الحجز وإصدار التصريح</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  function parkingView() {
    const all = spots().map((s) => ({ ...s, status: spotStatus(s) }));
    const count = (status) => all.filter((s) => s.status === status).length;
    const sectors = P.sectors.filter((s) => ui.parkSector === 'all' || s.id === ui.parkSector);
    const mine = myParking();
    const stats = [
      { icon: 'parking', value: all.length, label: 'إجمالي مواقف الحرم' },
      { icon: 'check', value: count('available'), label: 'مواقف شاغرة الآن' },
      { icon: 'flex', gold: true, value: count('flex'), label: 'مواقف بالتبادل الذكي' },
      { icon: 'wallet', gold: true, value: num(P.lecturePrice), unit: 'ر.س / محاضرة', label: `مدة المحاضرة ${P.lectureMinutes} دقيقة` }
    ];
    return `
      <div class="page-head">
        <div><h2>مخطط مواقف الجامعة</h2>
        <p>اضغط على أي موقف متاح لحجزه وإصدار تصريح رقمي. المواقف المحجوزة تتحدّث مع كل حجز؛ المواقف «المشغولة» في هذا العرض ثابتة للتوضيح.</p></div>
        ${state.demo ? '<span class="pill pill-gold">وضع التجربة: الحجز متاح في أي يوم وساعة</span>' : ''}
      </div>
      <div class="grid grid-4">
        ${stats.map((s) => `
          <div class="card stat">
            <div class="stat-icon ${s.gold ? 'gold' : ''}">${icon(s.icon)}</div>
            <div><div class="stat-value"><span class="mono">${s.value}</span> <small>${s.unit || ''}</small></div>
            <div class="stat-label">${s.label}</div></div>
          </div>`).join('')}
      </div>

      <div class="section-title"><h3>خريطة المواقف</h3></div>
      <div class="chip-row" role="group" aria-label="تصفية حسب القطاع">
        <button class="chip-filter" data-action="filter-sector" data-id="all" aria-pressed="${ui.parkSector === 'all'}">جميع القطاعات (${all.length})</button>
        ${P.sectors.map((s) => `<button class="chip-filter" data-action="filter-sector" data-id="${s.id}" aria-pressed="${ui.parkSector === s.id}">قطاع ${s.id} — ${esc(s.name)}</button>`).join('')}
      </div>
      <div class="legend">
        ${Object.entries(SPOT_META).map(([key, m]) => `<span><i class="dot ${key}"></i>${m.label}</span>`).join('')}
      </div>
      ${sectors.map((sector) => {
        const list = all.filter((s) => s.sector.id === sector.id);
        const free = list.filter((s) => s.status === 'available' || s.status === 'flex').length;
        return `
        <section class="sector" aria-label="قطاع ${sector.id}">
          <header class="sector-head">
            <span class="sector-id mono">${sector.id}</span>
            <h4>${esc(sector.name)}</h4>
            <span class="sector-count">${sector.facultyOnly ? 'مخصص لأعضاء هيئة التدريس' : `<span class="mono">${free}</span> متاح من <span class="mono">${list.length}</span>`}</span>
          </header>
          <div class="spots">
            ${list.map((s) => {
              const m = SPOT_META[s.status];
              const body = `
                <span class="spot-num mono">${spotLabel(s.n)}</span>
                <span class="spot-bay">${s.status === 'flex' ? icon('flex') : s.status === 'available' ? 'P' : ''}</span>
                <span class="spot-state">${m.label}</span>
                <span class="spot-hint">${m.hint}</span>`;
              return s.status === 'occupied' || s.status === 'faculty'
                ? `<div class="spot ${s.status}" aria-label="الموقف ${s.n}: ${m.label}">${body}</div>`
                : `<button class="spot ${s.status}" data-action="spot" data-id="${s.n}" aria-label="الموقف ${s.n}: ${m.label} — ${m.hint}">${body}</button>`;
            }).join('')}
          </div>
        </section>`;
      }).join('')}

      <div class="section-title"><h3>شارك واربح — التبادل الذكي</h3></div>
      <div class="grid grid-split">
        <div class="card accent-gold">
          ${mine ? `
            <div class="person">
              <div><div class="person-name">${esc(mine.title)}</div>
              <div class="item-sub">${fmtDate(mine.date)} • ${fmtTime(mine.time)} • ${fmtDuration(mine.duration)}</div></div>
              ${mine.shared ? '<span class="pill pill-gold">معروض للتبادل</span>' : '<span class="pill pill-info">محجوز لك</span>'}
            </div>
            <p class="desc">${mine.shared
              ? 'موقفك متاح الآن لزملائك في فترة غيابك، وسيعود إليك عند رجوعك.'
              : `ستغادر في البريك؟ اعرض موقفك لزميل لديه محاضرة في الوقت نفسه واكسب ${num(P.flexReward)} ر.س في رصيدك الجامعي.`}</p>
            <div class="card-foot">
              <button class="btn btn-ghost btn-sm" data-action="show-pass" data-id="${mine.id}">عرض التصريح</button>
              <button class="btn btn-gold btn-sm" data-action="share-spot" data-id="${mine.id}" ${mine.shared ? 'disabled' : ''}>${icon('flex')} اعرض موقفي للتبادل</button>
            </div>` : `
            <div class="person-name" style="margin-bottom:6px">لا يوجد لديك موقف محجوز</div>
            <p class="desc" style="margin-bottom:0">احجز موقفاً من الخريطة أولاً، ثم يمكنك عرضه للتبادل الذكي عند مغادرتك المؤقتة وكسب ${num(P.flexReward)} ر.س عن كل تبادل.</p>`}
        </div>
        <ol class="card steps">
          <li><strong>رصد الخروج</strong> تقرأ كاميرا البوابة لوحة مركبتك عند خروجك في البريك.</li>
          <li><strong>تحويل الموقف إلى تبادل ذكي</strong> يُفتح الموقف لمن لديه محاضرة في التوقيت نفسه بدل بقائه فارغاً.</li>
          <li><strong>مكافأة فورية</strong> يُضاف الرصيد إلى محفظتك ويمكن استخدامه في الرسوم أو الخدمات.</li>
        </ol>
      </div>`;
  }

  function tutorCards() {
    const q = ui.tutorQuery.trim().toLowerCase();
    const list = D.tutors.filter((t) =>
      (ui.tutorCourse === 'all' || t.code === ui.tutorCourse) &&
      (!q || `${t.name} ${t.code} ${t.course}`.toLowerCase().includes(q)));
    if (!list.length) return emptyState('لا يوجد مدرّسون مطابقون لبحثك.');
    return `<div class="grid grid-2">${list.map((t) => `
      <article class="card accent-${t.accent}">
        <div class="person">
          <div class="person-id">
            <div class="avatar ${t.accent}">${esc(t.short)}</div>
            <div>
              <div class="person-name">${esc(t.name)}</div>
              <div class="person-role">${esc(t.course)} • المعدل <span class="mono">${t.gpa} / 5.00</span></div>
            </div>
          </div>
          <span class="pill pill-gold pill-plain mono">${esc(t.code)}</span>
        </div>
        <p class="note">${esc(t.desc)}</p>
        <div class="chips">
          ${t.slots.map((s) => `<span class="chip">${fmtDate(nextSlotDate(s.dow, s.time))} ${fmtTime(s.time)}</span>`).join('')}
        </div>
        <div class="card-foot">
          <span class="loc">${icon('pin')} ${esc(t.location)}</span>
          <button class="btn btn-primary btn-sm" data-action="book-tutoring" data-id="${t.id}">احجز حصة تقوية</button>
        </div>
      </article>`).join('')}</div>`;
  }

  function tutoringView() {
    const courses = ['all', ...D.tutors.map((t) => t.code)];
    return `
      <div class="page-head">
        <div><h2>الحصص والشروحات الطلابية المعتمدة</h2>
        <p>طلاب متميزون معتمدون من الكلية. تُخصم قيمة الحصة من رصيدك الجامعي، وتتحول إيرادات المدرّس إلى رصيد لسداد الرسوم.</p></div>
        <span class="pill pill-ok">سعر موحد: ${D.hourRate} ر.س / ساعة</span>
      </div>
      <div class="toolbar">
        <div class="search">${icon('search')}
          <input class="input" type="search" id="tutor-search" value="${esc(ui.tutorQuery)}" placeholder="ابحث باسم المدرّس أو المقرر…" autocomplete="off" aria-label="بحث في المدرّسين">
        </div>
      </div>
      <div class="chip-row" role="group" aria-label="تصفية حسب المقرر">
        ${courses.map((c) => `<button class="chip-filter ${c === 'all' ? '' : 'mono'}" data-action="filter-course" data-id="${c}" aria-pressed="${ui.tutorCourse === c}">${c === 'all' ? 'كل المقررات' : c}</button>`).join('')}
      </div>
      <div id="tutor-list">${tutorCards()}</div>

      <div class="section-title"><h3>نشاطك كمدرّس معتمد</h3><a class="link" href="#/wallet">سجل الإيرادات</a></div>
      <div class="card accent-teal">
        <div class="person" style="margin-bottom:0">
          <div class="person-id">
            <div class="avatar">${esc(D.student.short)}</div>
            <div>
              <div class="person-name">${esc(D.student.name)} — <span class="mono">${D.student.tutorCourse}</span></div>
              <div class="person-role"><span class="mono">${D.student.tutorHours}</span> ساعة تدريس مكتملة • إجمالي الإيرادات ${money(D.student.tutorHours * D.hourRate)}</div>
            </div>
          </div>
          <span class="pill pill-ok">مدرّس نشط</span>
        </div>
      </div>`;
  }

  function officeView() {
    return `
      <div class="page-head">
        <div><h2>حجز الساعات المكتبية</h2>
        <p>مواعيد مباشرة مع قيادات الكلية ومكاتب الخدمات الأكاديمية، مع إشعار فوري للطرف الآخر عند تأكيد الحجز.</p></div>
      </div>
      <div class="grid grid-2">
        ${D.faculty.map((f) => {
          const free = f.slots.some((s) => !isTaken(`office:${f.id}:${nextSlotDate(s.dow, s.time)}:${s.time}`));
          return `
          <article class="card accent-${f.accent}">
            <div class="person">
              <div class="person-id">
                <div class="avatar lg ${f.accent}">${esc(f.initials)}</div>
                <div><div class="person-name">${esc(f.name)}</div><div class="person-role">${esc(f.role)}</div></div>
              </div>
              ${free ? '<span class="pill pill-ok">متاح للحجز</span>' : '<span class="pill pill-off">مكتمل هذا الأسبوع</span>'}
            </div>
            <p class="desc">${esc(f.desc)}</p>
            <div class="chips">
              ${f.slots.map((s) => `<span class="chip">${fmtDate(nextSlotDate(s.dow, s.time))} ${fmtTime(s.time)} - ${fmtTime(addMinutes(s.time, 30))}</span>`).join('')}
            </div>
            <div class="card-foot">
              <span class="loc">${icon('pin')} ${esc(f.location)}</span>
              <button class="btn ${f.accent === 'gold' ? 'btn-gold' : 'btn-primary'} btn-sm" data-action="book-office" data-id="${f.id}" ${free ? '' : 'disabled'}>حجز موعد (15 / 30 د)</button>
            </div>
          </article>`;
        }).join('')}
      </div>`;
  }

  function roomsView() {
    return `
      <div class="page-head">
        <div><h2>القاعات ومعامل الحاسوب</h2>
        <p>حجوزات قصيرة محددة بدقة (20 أو 30 دقيقة) مع مؤقت إخلاء إلزامي لضمان العدالة في استخدام مرافق الكلية.</p></div>
      </div>
      <div class="grid grid-2">
        ${D.rooms.map((r) => {
          const live = activeSession(r.id);
          return `
          <article class="card ${live ? 'accent-busy' : 'accent-ok'}">
            <div class="person">
              <div><div class="person-name">${esc(r.name)}</div>
              <div class="item-sub">${r.type === 'lab' ? 'معمل حاسب' : 'قاعة عمل جماعي'} • السعة ${r.capacity} طلاب</div></div>
              ${live ? '<span class="pill pill-busy">مشغول حالياً</span>' : '<span class="pill pill-ok">متاحة للحجز الآن</span>'}
            </div>
            ${live ? `
              <p class="desc">${esc(live.sub)}</p>
              ${sessionTimer(live)}
              <div class="card-foot" style="margin-top:12px">
                <span class="loc">${icon('users')} جلستك الحالية</span>
                <button class="btn btn-danger btn-sm" data-action="end-session" data-id="${live.id}">إنهاء الجلسة وإخلاء المعمل</button>
              </div>` : `
              <p class="desc">${esc(r.desc)}</p>
              <div class="chips">${r.features.map((f) => `<span class="chip">${esc(f)}</span>`).join('')}</div>
              <button class="btn btn-primary btn-block" data-action="book-room" data-id="${r.id}">احجز ${r.type === 'lab' ? 'المعمل' : 'القاعة'} لفريقك</button>`}
          </article>`;
        }).join('')}
      </div>`;
  }

  function walletView() {
    const earned = state.txns.filter((t) => t.kind === 'earn').reduce((sum, t) => sum + t.amount, 0);
    const remaining = state.tuition.total - state.tuition.paid;
    const canPay = state.balance > 0 && remaining > 0;
    return `
      <div class="page-head">
        <div><h2>المحفظة وسداد الرسوم الجامعية</h2>
        <p>وفقاً للسياسة المالية للجامعة، إيرادات التدريس تتحول إلى رصيد جامعي رسمي يُستخدم في سداد الرسوم الدراسية أو حجز الخدمات.</p></div>
      </div>
      <div class="grid grid-2">
        <div class="wallet-card">
          <div class="label">الرصيد الجامعي المتاح — ${esc(D.student.name)}</div>
          <div class="value"><span class="mono">${num(state.balance)}</span> <small>ر.س</small></div>
          <div class="wallet-meta">
            <div>إجمالي إيرادات التدريس<strong><span class="mono">${num(earned)}</span> ر.س</strong></div>
            <div>الرقم الجامعي<strong class="mono">${D.student.id}</strong></div>
          </div>
        </div>
        <div class="card accent-gold">
          <h3 style="font-size:16px;margin-bottom:8px">الرسوم الدراسية — ${esc(D.student.term)}</h3>
          ${tuitionProgress()}
          <button class="btn btn-gold btn-block" style="margin-top:14px" data-action="pay-tuition" ${canPay ? '' : 'disabled'}>
            ${remaining <= 0 ? 'تم سداد الرسوم كاملة' : 'سداد من الرصيد الجامعي'}
          </button>
        </div>
      </div>

      <div class="section-title"><h3>سجل العمليات</h3></div>
      <div class="card table-wrap">
        <table>
          <thead><tr><th>البيان</th><th>التاريخ</th><th>رقم العملية</th><th>المبلغ</th><th><span class="sr">إجراء</span></th></tr></thead>
          <tbody>
            ${state.txns.map((t) => `
              <tr>
                <td>${esc(t.label)}</td>
                <td class="muted">${fmtDate(iso(new Date(t.ts)))}</td>
                <td class="mono muted">${t.id}</td>
                <td><span class="amount ${t.amount >= 0 ? 'in' : 'out'}">${t.amount >= 0 ? '+' : '−'}${num(Math.abs(t.amount))}</span></td>
                <td>${t.kind === 'tuition' ? `<button class="btn btn-ghost btn-sm" data-action="receipt" data-id="${t.id}">الإيصال</button>` : ''}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function bookingsView() {
    const up = upcoming();
    const past = state.bookings.filter((b) => !isActive(b))
      .sort((a, b) => toDate(b.date, b.time) - toDate(a.date, a.time));
    const list = ui.bookingsTab === 'upcoming' ? up : past;
    return `
      <div class="page-head">
        <div><p>كل مواعيدك في التدريس الأقراني والساعات المكتبية والقاعات في قائمة واحدة.</p></div>
      </div>
      <div class="tabs" role="tablist">
        <button role="tab" data-action="tab" data-id="upcoming" aria-selected="${ui.bookingsTab === 'upcoming'}">القادمة (${up.length})</button>
        <button role="tab" data-action="tab" data-id="past" aria-selected="${ui.bookingsTab === 'past'}">السابقة والملغاة (${past.length})</button>
      </div>
      <div class="list">
        ${list.length ? list.map((b) => bookingItem(b)).join('')
          : ui.bookingsTab === 'upcoming' ? emptyState('لا توجد حجوزات قادمة.', '#/dashboard', 'تصفح الخدمات')
          : emptyState('لا توجد حجوزات سابقة.')}
      </div>`;
  }

  /* ------------------------------------------------------------ shell/login */

  const themeButton = (cls = '') => `
    <button class="icon-btn ${cls}" data-action="toggle-theme" aria-label="${state.theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}">
      ${icon(state.theme === 'dark' ? 'sun' : 'moon')}
    </button>`;

  // The only sign-in page: the account decides what the user sees next.
  function loginView() {
    return `
      <div class="login">
        <section class="login-art">
          <h1>نظام <span>الخدمات الطلابية</span> الموحّد</h1>
          <p>بوابة واحدة لمواقف الحرم الذكية، حصص التقوية، مواعيد أعضاء هيئة التدريس، حجز القاعات والمعامل، وسداد الرسوم من رصيدك الجامعي.</p>
          <ul>
            <li>${icon('parking')} مواقف ذكية بحجز فوري وباركود للبوابة</li>
            <li>${icon('tutoring')} تدريس أقراني معتمد بسعر موحد</li>
            <li>${icon('office')} ساعات مكتبية مع إشعار فوري</li>
            <li>${icon('rooms')} قاعات ومعامل بمؤقت إخلاء</li>
            <li>${icon('wallet')} محفظة رقمية وسداد مباشر للرسوم</li>
          </ul>
        </section>
        <section class="login-panel">
          ${themeButton('login-theme')}
          <form class="login-form" data-form="login" novalidate>
            <div class="brand">
              <img src="./assets/fbsu-logo.png" alt="شعار جامعة فهد بن سلطان" width="44" height="44">
              <div><div class="brand-name">جامعة فهد بن سلطان</div><div class="brand-sub">نظام الخدمات الطلابية</div></div>
            </div>
            <h2>تسجيل الدخول</h2>
            <p>للطلاب وحراس الأمن والإدارة: ادخل بحسابك وتظهر لك خدماتك تلقائياً.</p>
            <div class="field">
              <label for="l-user">اسم المستخدم</label>
              <input class="input mono" id="l-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required>
            </div>
            <div class="field">
              <label for="l-pw">كلمة المرور</label>
              <div class="pw-wrap">
                <input class="input" id="l-pw" name="password" type="password" autocomplete="current-password" required>
                <button class="pw-toggle" type="button" data-action="toggle-pw" aria-controls="l-pw" aria-pressed="false" aria-label="إظهار كلمة المرور">${icon('eye')}</button>
              </div>
            </div>
            <p class="error" id="form-error" role="alert"></p>
            <button class="btn btn-primary btn-block" type="submit" style="margin-top:8px">دخول</button>
            <p class="hint" style="margin-top:14px;text-align:center">نسيت كلمة المرور أو تحتاج حساباً؟ تواصل مع مدير النظام.</p>
          </form>
        </section>
      </div>`;
  }

  // Same frame for every role; the menu lists only the screens the role may open.
  function shellView(route) {
    const s = state.session;
    const wallet = hasWallet();
    const count = wallet ? upcoming().length : 0;
    const routes = allowedRoutes();
    const solo = routes.length === 1; // one screen only (the guard): no menu needed on a phone
    const hasMore = routes.some((name) => !isPrimary(name));
    return `
      <div class="shell ${solo ? 'solo' : ''}">
        <button class="skip" data-action="skip">تخطَّ إلى المحتوى</button>
        <aside class="sidebar">
          <div class="brand">
            <img src="./assets/fbsu-logo.png" alt="" width="44" height="44">
            <div><div class="brand-name">الخدمات الطلابية</div><div class="brand-sub">جامعة فهد بن سلطان</div></div>
          </div>
          <nav class="nav" aria-label="التنقل الرئيسي">
            <div class="nav-label">القائمة</div>
            ${routes.map((name) => `
              <a href="#/${name}" class="${isPrimary(name) ? '' : 'extra'}" ${name === route ? 'aria-current="page"' : ''}>
                ${icon(ROUTES[name].icon)}<span class="full">${ROUTES[name].title}</span><span class="short">${ROUTES[name].short}</span>
                ${name === 'bookings' && count ? `<span class="count">${count}</span>` : ''}
              </a>`).join('')}
            ${hasMore ? `<button class="nav-more ${isPrimary(route) ? '' : 'on'}" data-action="more" aria-haspopup="dialog">${icon('more')}<span>المزيد</span></button>` : ''}
          </nav>
          <div class="sidebar-foot">
            <div class="user-card">
              <div class="avatar ${s.role === 'admin' ? 'gold' : s.role === 'guard' ? 'blue' : ''}">${esc(s.name.split(' ')[0])}</div>
              <div><div class="user-name">${esc(s.name)}</div><div class="user-id">${ROLE_LABEL[s.role]} • <span class="mono">${esc(s.username)}</span></div></div>
            </div>
            ${wallet ? `<button class="btn btn-ghost btn-sm" data-action="profile">${icon('users')} حسابي ومركبتي</button>` : ''}
            <button class="btn btn-ghost btn-sm" data-action="logout">${icon('logout')} تسجيل الخروج</button>
          </div>
        </aside>
        <div class="main">
          <header class="topbar">
            <div><h1>${ROUTES[route].title}</h1><div class="term">${wallet ? esc(D.student.term) : esc(s.name)}</div></div>
            <div class="topbar-actions">
              ${wallet ? `<a class="balance-chip" href="#/wallet" aria-label="الرصيد الجامعي">${icon('wallet')}<span class="lbl">الرصيد</span> <span class="mono">${num(state.balance)}</span> ر.س</a>` : ''}
              ${themeButton()}
              ${solo ? `<button class="btn btn-ghost btn-sm logout-top" data-action="logout">${icon('logout')} خروج</button>` : ''}
            </div>
          </header>
          <main class="page" id="main" tabindex="-1">${ROUTES[route].view()}</main>
        </div>
      </div>`;
  }

  // Phone only: the screens that do not fit the bottom bar, plus the account actions.
  function moreModal() {
    const s = state.session;
    const route = currentRoute();
    openModal(`
      ${modalHead('المزيد')}
      <div class="modal-body">
        <nav class="more-list" aria-label="بقية الشاشات">
          ${allowedRoutes().filter((name) => !isPrimary(name)).map((name) => `
            <a href="#/${name}" data-action="close-modal" ${name === route ? 'aria-current="page"' : ''}>
              <span class="item-icon">${icon(ROUTES[name].icon)}</span><span>${ROUTES[name].title}</span>${icon('arrow')}
            </a>`).join('')}
        </nav>
        <div class="user-card" style="margin:14px 0 10px">
          <div class="avatar ${s.role === 'admin' ? 'gold' : ''}">${esc(s.name.split(' ')[0])}</div>
          <div><div class="user-name">${esc(s.name)}</div><div class="user-id">${ROLE_LABEL[s.role]} • <span class="mono">${esc(s.username)}</span></div></div>
        </div>
        <div class="more-actions">
          <button class="btn btn-ghost" data-action="profile">${icon('users')} حسابي ومركبتي</button>
          <button class="btn btn-danger" data-action="logout">${icon('logout')} تسجيل الخروج</button>
        </div>
      </div>`);
  }

  /* ------------------------------------------------------- parking pass / QR */

  function qrSvg(text) {
    if (!text || typeof window.qrcode !== 'function') return '';
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch (e) { return ''; }
  }

  // b.pass is the pass text signed by the server; the gate rejects anything it did not sign.
  function passBlock(b) {
    const svg = qrSvg(b.pass);
    const sector = (spots().find((s) => s.n === Number(b.ref)) || { sector: { id: '', name: '' } }).sector;
    return `
      <div class="pass">
        <div class="ticket">
          <div class="ticket-main">
            <div>
              <div class="ticket-label">تصريح موقف • جامعة فهد بن سلطان</div>
              <div class="ticket-spot mono">${spotLabel(Number(b.ref))}</div>
              <div class="ticket-sector">${sector.id ? `قطاع ${esc(sector.id)} — ${esc(sector.name)}` : ''}</div>
            </div>
            <dl class="ticket-meta">
              <div><dt>اليوم</dt><dd>${fmtDate(b.date)}</dd></div>
              <div><dt>من</dt><dd>${fmtTime(b.time)}</dd></div>
              <div><dt>إلى</dt><dd>${fmtTime(addMinutes(b.time, b.duration))}</dd></div>
            </dl>
          </div>
          <div class="ticket-stub">
            ${svg ? `<div class="qr-box" role="img" aria-label="باركود تصريح الموقف">${svg}</div>`
              : '<p class="ticket-noqr">تعذّر رسم الباركود (يتطلب اتصالاً بالإنترنت). أعطِ الحارس رقم الحجز.</p>'}
            <div class="ticket-id mono">${esc(b.id)}</div>
          </div>
        </div>
        <p class="hint">أظهره للحارس عند الدخول والخروج. بعد انتهاء المدة: ${num(P.lecturePrice)} ر.س لكل ${P.lectureMinutes} دقيقة إضافية.</p>
      </div>`;
  }

  /* ---------------------------------------------------------- security gate */

  const tsTime = (ts) => { const d = new Date(ts); return fmtTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`); };
  const tsStamp = (ts) => `${fmtDate(iso(new Date(ts)))} • ${tsTime(ts)}`;

  // Wording for the status the server returned for a scanned pass.
  function gateVerdict(pass, st) {
    if (st.kind === 'inside') {
      return st.ot.periods
        ? { cls: 'warn', text: `داخل الحرم — تجاوز مدة الحجز (${st.ot.periods} فترة إضافية)` }
        : { cls: 'ok', text: 'داخل الحرم — ضمن مدة الحجز' };
    }
    if (st.kind === 'ok') return { cls: 'ok', text: 'حجز ساري — يُسمح بالدخول' };
    if (st.kind === 'cancelled') return { cls: 'bad', text: 'الحجز ملغى — لا يُسمح بالدخول' };
    if (st.kind === 'early') {
      const opens = new Date(st.opensAt);
      const at = `${pad(opens.getHours() % 12 || 12)}:${pad(opens.getMinutes())} ${opens.getHours() < 12 ? 'ص' : 'م'}`;
      const day = iso(opens) === iso(new Date()) ? '' : ` (${dateFmt.format(opens)})`;
      return { cls: 'bad', text: `لم يحن وقت الدخول — يُفتح الدخول ${at}${day}` };
    }
    return { cls: 'bad', text: 'انتهت مدة الحجز — لا يُسمح بالدخول' };
  }

  function gateResult() {
    if (!ui.gate) return '';
    const { pass: p, status: st } = ui.gate;
    const v = gateVerdict(p, st);
    const sector = (spots().find((s) => s.n === p.spot) || { sector: { id: '?', name: '' } }).sector;
    return `
      <div class="gate-result ${v.cls}">
        <div class="gate-verdict">${icon(v.cls === 'bad' ? 'x' : v.cls === 'warn' ? 'alert' : 'check')}<span>${esc(v.text)}</span></div>
        <div class="kv"><span>الطالب</span><strong>${esc(p.name)} — <span class="mono">${esc(p.sid)}</span></strong></div>
        <div class="kv"><span>الموقف</span><strong><span class="mono">${spotLabel(p.spot)}</span> — قطاع ${esc(sector.id)} (${esc(sector.name)})</strong></div>
        <div class="kv"><span>لوحة المركبة</span><strong>${esc(p.plate)}</strong></div>
        <div class="kv"><span>رقم الحجز</span><strong class="mono">${esc(p.id)}</strong></div>
        <div class="kv"><span>مدة الحجز</span><strong>${fmtDate(p.date)} • ${fmtTime(p.time)} ← ${fmtTime(addMinutes(p.time, p.duration))}</strong></div>
        ${st.kind === 'inside' ? `
          <div class="kv"><span>وقت الدخول المسجّل</span><strong>${tsStamp(st.inAt)}</strong></div>
          <div class="kv"><span>رسوم تجاوز المدة حتى الآن</span><strong style="color:var(${st.ot.cost ? '--danger-text' : '--ok-text'})">${money(st.ot.cost)}</strong></div>` : ''}
        <div class="card-foot" style="margin-top:12px">
          ${st.kind === 'ok' ? `<button class="btn btn-primary" data-action="gate-in">${icon('check')} تسجيل الدخول الآن</button>` : ''}
          ${st.kind === 'inside' ? `<button class="btn btn-gold" data-action="gate-out">${icon('logout')} تسجيل الخروج${st.ot.cost ? ` وتحصيل ${num(st.ot.cost)} ر.س` : ''}</button>` : ''}
          <button class="btn btn-ghost" data-action="gate-clear">مسح</button>
        </div>
      </div>`;
  }

  // Security gate screen (guards and the admin).
  function gateView() {
    const today = iso(new Date());
    const rows = [...state.gateLog].sort((a, b) => b.inAt - a.inAt);
    const todayRows = rows.filter((g) => iso(new Date(g.inAt)) === today);
    const inside = rows.filter((g) => !g.outAt);
    const stats = [
      { icon: 'parking', value: inside.length, unit: '', label: 'مركبات داخل الحرم الآن' },
      { icon: 'check', value: todayRows.length, unit: '', label: 'عمليات دخول اليوم' },
      { icon: 'logout', value: todayRows.filter((g) => g.outAt).length, unit: '', label: 'عمليات خروج اليوم' },
      { icon: 'wallet', gold: true, value: num(todayRows.reduce((sum, g) => sum + (g.extra || 0), 0)), unit: 'ر.س', label: 'رسوم تجاوز المدة اليوم' }
    ];
    return `
      <div class="grid grid-4">
        ${stats.map((s) => `
          <div class="card stat">
            <div class="stat-icon ${s.gold ? 'gold' : ''}">${icon(s.icon)}</div>
            <div><div class="stat-value"><span class="mono">${s.value}</span> <small>${s.unit}</small></div>
            <div class="stat-label">${s.label}</div></div>
          </div>`).join('')}
      </div>

      <div class="section-title"><h3>قراءة تصريح الموقف</h3></div>
      <div class="grid grid-2">
        <div class="card accent-teal">
          <video id="scan-video" class="scan-video" aria-label="معاينة كاميرا قارئ الباركود" playsinline muted ${scanner.stream ? '' : 'hidden'}></video>
          <div class="card-foot" style="margin-bottom:12px">
            ${scanner.stream
              ? '<button class="btn btn-danger" data-action="scan-stop">إيقاف الكاميرا</button>'
              : `<button class="btn btn-primary btn-lg btn-block" data-action="scan-start">${icon('camera')} مسح الباركود بالكاميرا</button>`}
          </div>
          <form data-form="gate-code" novalidate>
            <div class="field">
              <label for="g-code">أو أدخل رقم الحجز</label>
              <input class="input mono" id="g-code" name="code" placeholder="BK-9822…" autocomplete="off" autocapitalize="characters" spellcheck="false">
            </div>
            <button class="btn btn-ghost btn-block" type="submit">تحقق من التصريح</button>
          </form>
          <p class="error" id="gate-error" role="alert" style="margin-top:8px">${esc(ui.gateError)}</p>
        </div>
        <div class="card">
          ${gateResult() || `<div class="empty">${icon('parking')}<p>امسح باركود الطالب لعرض بيانات الحجز وتسجيل الدخول أو الخروج.</p></div>`}
        </div>
      </div>

      <div class="section-title"><h3>سجل الدخول والخروج</h3><button class="btn btn-ghost btn-sm" data-action="gate-refresh">تحديث</button></div>
      <div class="card table-wrap">
        ${rows.length ? `
        <table class="stack">
          <thead><tr><th>الطالب</th><th>الموقف</th><th>اللوحة</th><th>الدخول</th><th>الخروج</th><th>رسوم التجاوز</th><th>الحارس</th></tr></thead>
          <tbody>
            ${rows.map((g) => `
              <tr>
                <td class="lead">${esc(g.name)}<div class="item-sub mono">${esc(g.sid)} • ${esc(g.bookingId)}</div></td>
                <td data-label="الموقف" class="mono">${spotLabel(g.spot)}</td>
                <td data-label="اللوحة">${esc(g.plate)}</td>
                <td data-label="الدخول">${tsStamp(g.inAt)}</td>
                <td data-label="الخروج">${g.outAt ? tsStamp(g.outAt) : '<span class="pill pill-ok">داخل الحرم</span>'}</td>
                <td data-label="رسوم التجاوز">${g.outAt ? (g.extra ? `<span class="amount out">${num(g.extra)}</span>` : '—') : '—'}</td>
                <td data-label="الحارس" class="muted">${esc(g.guardIn)}${g.outAt && g.guardOut !== g.guardIn ? `<div class="item-sub">خروج: ${esc(g.guardOut)}</div>` : ''}</td>
              </tr>`).join('')}
          </tbody>
        </table>` : `<div class="empty">${icon('inbox')}<p>لا توجد عمليات مسجلة بعد.</p></div>`}
      </div>`;
  }

  /* ------------------------------------------------------------ admin: users */

  function usersView() {
    const pill = { admin: 'pill-gold', student: 'pill-ok', guard: 'pill-info' };
    return `
      <div class="page-head">
        <div><h2>المستخدمون والصلاحيات</h2>
        <p>أضف طالباً أو حارساً أو مديراً، وضع كلمة مرور جديدة لمن نسي كلمته. كل مستخدم يدخل من الصفحة نفسها ويرى ما يخص دوره فقط.</p></div>
        <button class="btn btn-primary" data-action="user-add">إضافة مستخدم</button>
      </div>
      <div class="card table-wrap">
        <table class="stack">
          <thead><tr><th>الاسم</th><th>اسم المستخدم</th><th>الدور</th><th>اللوحة</th><th>الرصيد</th><th><span class="sr">إجراءات</span></th></tr></thead>
          <tbody>
            ${state.users.map((u) => `
              <tr>
                <td class="lead">${esc(u.name)}</td>
                <td data-label="اسم المستخدم" class="mono">${esc(u.username)}</td>
                <td data-label="الدور"><span class="pill pill-plain ${pill[u.role]}">${ROLE_LABEL[u.role]}</span></td>
                <td data-label="اللوحة">${u.plate ? esc(u.plate) : '—'}</td>
                <td data-label="الرصيد">${u.role === 'guard' ? '—' : money(u.balance)}</td>
                <td class="actions"><div class="row-actions">
                  <button class="btn btn-ghost btn-sm" data-action="user-password" data-id="${esc(u.username)}">كلمة مرور جديدة</button>
                  ${u.username === state.session.username ? ''
                    : `<button class="btn btn-danger btn-sm" data-action="user-delete" data-id="${esc(u.username)}">حذف</button>`}
                </div></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>

      <div class="section-title"><h3>ما يستطيعه كل دور</h3></div>
      <div class="grid grid-auto">
        <div class="card accent-gold"><h4>${ROLE_LABEL.admin}</h4><p class="desc">كل ما يفعله الطالب والحارس، وإدارة المستخدمين وكلمات المرور.</p></div>
        <div class="card accent-ok"><h4>${ROLE_LABEL.student}</h4><p class="desc">حجز المواقف والخدمات، باركود التصريح، المحفظة، وتعديل بياناته ومركبته.</p></div>
        <div class="card accent-blue"><h4>${ROLE_LABEL.guard}</h4><p class="desc">قراءة الباركود، تسجيل الدخول والخروج، وسجل البوابة فقط.</p></div>
      </div>`;
  }

  function userAddModal() {
    openModal(`
      ${modalHead('إضافة مستخدم')}
      <form data-form="user-add" novalidate>
        <div class="modal-body">
          <div class="field">
            <label for="u-role">الدور</label>
            <select class="input" id="u-role" name="role">
              <option value="student">${ROLE_LABEL.student}</option>
              <option value="guard">${ROLE_LABEL.guard}</option>
              <option value="admin">${ROLE_LABEL.admin}</option>
            </select>
          </div>
          <div class="field">
            <label for="u-name">الاسم الكامل</label>
            <input class="input" id="u-name" name="name" maxlength="60" autocomplete="off" required>
          </div>
          <div class="grid grid-2" style="gap:12px">
            <div class="field">
              <label for="u-user">اسم المستخدم</label>
              <input class="input mono" id="u-user" name="username" maxlength="20" autocomplete="off" autocapitalize="none" spellcheck="false" required>
              <span class="hint">حروف إنجليزية أو أرقام، مثل الرقم الجامعي.</span>
            </div>
            <div class="field">
              <label for="u-pw">كلمة المرور</label>
              <input class="input mono" id="u-pw" name="password" maxlength="100" autocomplete="off" required>
              <span class="hint">8 أحرف على الأقل. سلّمها للمستخدم.</span>
            </div>
          </div>
          <div class="grid grid-2" style="gap:12px" id="u-vehicle">
            <div class="field">
              <label for="u-plate">رقم لوحة المركبة</label>
              <input class="input" id="u-plate" name="plate" maxlength="20" placeholder="ب ط ك 1234…" autocomplete="off">
            </div>
            <div class="field">
              <label for="u-model">نوع المركبة <span class="muted">(اختياري)</span></label>
              <input class="input" id="u-model" name="model" maxlength="40" autocomplete="off">
            </div>
          </div>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="submit">إضافة</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  function userPasswordModal(u) {
    openModal(`
      ${modalHead('كلمة مرور جديدة', `${esc(u.name)} • <span class="mono">${esc(u.username)}</span>`)}
      <form data-form="user-password" data-ref="${esc(u.username)}" novalidate>
        <div class="modal-body">
          <div class="field">
            <label for="u-newpw">كلمة المرور الجديدة</label>
            <input class="input mono" id="u-newpw" name="password" maxlength="100" autocomplete="off" required>
            <span class="hint">8 أحرف على الأقل. سيُسجَّل خروج المستخدم من أجهزته، فسلّمه الكلمة الجديدة.</span>
          </div>
          <p class="error" id="form-error" role="alert"></p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="submit">حفظ</button>
          <button class="btn btn-ghost" type="button" data-action="close-modal">إلغاء</button>
        </div>
      </form>`);
  }

  function userDeleteModal(u) {
    openModal(`
      ${modalHead('حذف المستخدم؟', `${esc(u.name)} • <span class="mono">${esc(u.username)}</span>`)}
      <div class="modal-body">
        <p>${u.role === 'guard' ? 'لن يستطيع هذا الحارس الدخول بعد الآن. سجل البوابة يبقى كما هو.'
          : 'سيتعطل الحساب ولن يستطيع الدخول. تبقى محفظته وعملياته وحجوزاته في قاعدة البيانات كسجل.'}</p>
      </div>
      <div class="modal-foot">
        <button class="btn btn-danger" data-action="user-delete-confirm" data-id="${esc(u.username)}">نعم، احذف</button>
        <button class="btn btn-ghost" data-action="close-modal">تراجع</button>
      </div>`);
  }

  /* ----------------------------------------------------------- QR scanning */

  const scanner = { stream: null, raf: 0 };

  function stopScan() {
    cancelAnimationFrame(scanner.raf);
    if (scanner.stream) scanner.stream.getTracks().forEach((t) => t.stop());
    scanner.stream = null;
  }

  // Ask the server what this scanned (or typed) code is and what the guard may do with it.
  async function handleCode(text) {
    try {
      ui.gate = await api('POST', '/api/gate/lookup', { code: String(text).trim() });
      ui.gateError = '';
    } catch (e) {
      ui.gate = null;
      ui.gateError = e.message;
    }
    render();
    if (ui.gate) clearGateCode(); // the pass was read; the field is ready for the next car
    // On a phone the answer sits below the scanner: bring it into view.
    const answer = $('.gate-result') || $('#gate-error');
    if (answer) answer.scrollIntoView({ block: 'nearest' });
  }

  const clearGateCode = () => { const input = $('#g-code'); if (input) input.value = ''; };

  async function startScan() {
    if (typeof window.jsQR !== 'function' || !navigator.mediaDevices) {
      ui.gateError = 'قارئ الباركود غير متاح في هذا المتصفح. أدخل رقم الحجز يدوياً.';
      return render();
    }
    try {
      scanner.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      ui.gateError = '';
    } catch (e) {
      ui.gateError = 'تعذّر تشغيل الكاميرا. اسمح بالوصول إليها أو أدخل رقم الحجز يدوياً.';
    }
    render();
  }

  // Re-attach the live stream to the freshly rendered <video> and keep decoding frames.
  function attachScan() {
    cancelAnimationFrame(scanner.raf);
    const video = $('#scan-video');
    if (!video || !scanner.stream) return;
    video.srcObject = scanner.stream;
    video.play().catch(() => {});
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let lastScan = 0;
    const tick = (now) => {
      if (!scanner.stream) return;
      // About six decodes a second on a frame at most 640px wide is plenty for a QR held to the camera.
      if (now - lastScan >= 160 && video.readyState >= 2 && video.videoWidth) {
        lastScan = now;
        const scale = Math.min(1, 640 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const hit = window.jsQR(img.data, img.width, img.height);
        if (hit && hit.data) { stopScan(); return handleCode(hit.data); }
      }
      scanner.raf = requestAnimationFrame(tick);
    };
    scanner.raf = requestAnimationFrame(tick);
  }

  function render() {
    document.documentElement.dataset.theme = state.theme;
    const themeMeta = $('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = state.theme === 'dark' ? '#050e0d' : '#f5f1e8';
    const route = currentRoute();
    const onGate = Boolean(state.session) && route === 'gate';
    if (!onGate) stopScan(); // the camera runs only while the gate screen is open
    const focusKey = focusSelector(document.activeElement);
    const previousScreen = ui.screen;
    const typed = [...$('#app').querySelectorAll('input[id], textarea[id]')]
      .filter((el) => el.type !== 'radio' && el.type !== 'checkbox').map((el) => [el.id, el.value]);
    $('#app').innerHTML = state.session ? shellView(route) : loginView();
    document.title = `${state.session ? ROUTES[route].title : 'تسجيل الدخول'} | الخدمات الطلابية — جامعة فهد بن سلطان`;
    ui.hadActive = hasWallet() && Boolean(activeSession());
    // Play the entrance once per screen, not on every redraw of the same screen.
    const screen = state.session ? route : 'login';
    if (screen !== ui.screen) {
      ui.screen = screen;
      const stage = $('#main') || $('.login');
      if (stage) stage.classList.add('enter');
      if (screen === 'login' && FINE_POINTER) $('#l-user').focus();
    } else if (screen === previousScreen) {
      // Same screen redrawn: keep what was typed, and put keyboard focus back where it was.
      for (const [id, value] of typed) {
        const field = document.getElementById(id);
        if (field && field.value !== value) field.value = value;
      }
      const again = focusKey ? $(focusKey) : null;
      if (again) again.focus({ preventScroll: true });
    }
    if (onGate) attachScan();
  }

  // A selector that finds the same control again after the screen is redrawn ('' if it cannot).
  function focusSelector(el) {
    if (!el || !$('#app').contains(el)) return '';
    const quote = (v) => `"${String(v).replace(/["\\]/g, '\\$&')}"`;
    if (el.id) return `#app [id=${quote(el.id)}]`;
    if (el.dataset.action) {
      return `#app [data-action=${quote(el.dataset.action)}]${el.dataset.id ? `[data-id=${quote(el.dataset.id)}]` : ''}`;
    }
    if (el.tagName === 'A' && el.getAttribute('href')) return `#app a[href=${quote(el.getAttribute('href'))}]`;
    return '';
  }

  /* ---------------------------------------------------------------- actions */

  // Run a student action on the server, then adopt the fresh state it returns.
  async function act(type, payload = {}) {
    const data = await api('POST', '/api/action', { type, ...payload });
    applyServer(data);
    return data.result;
  }

  async function confirmBooking(type, payload) {
    const booking = await act(type, payload);
    render();
    successModal(booking);
  }

  const picked = (form, name) => (form.querySelector('[name="' + name + '"]:checked') || {}).value;
  const formError = (msg) => { const el = $('#form-error'); if (el) el.textContent = msg; else toast(msg, 'warn'); };

  const FORMS = {
    async login(form) {
      const username = form.username.value.trim();
      const password = form.password.value;
      if (!username) return formError('أدخل اسم المستخدم.');
      if (!password) return formError('أدخل كلمة المرور.');
      const data = await api('POST', '/api/login', { username, password });
      state.session = { token: data.token, role: data.role, username: data.username, name: data.name, own: true };
      ui.gate = null;
      ui.gateError = '';
      applyServer(data);
      save();
      render();
      toast(`مرحباً ${data.name.split(' ')[0]}، تم تسجيل الدخول.`);
    },

    async 'user-add'(form) {
      const body = {
        role: form.role.value, name: form.name.value.trim(), username: form.username.value.trim(),
        password: form.password.value, plate: form.plate.value, model: form.model.value
      };
      if (body.name.length < 3) return formError('اكتب الاسم الكامل.');
      if (!body.username) return formError('اكتب اسم المستخدم.');
      if (body.password.length < 8) return formError('كلمة المرور يجب ألا تقل عن 8 أحرف.');
      if (body.role !== 'guard' && !body.plate.trim()) return formError('اكتب رقم لوحة المركبة.');
      applyServer(await api('POST', '/api/admin/users', body));
      closeModal();
      render();
      toast(`أُضيف ${body.name} بدور ${ROLE_LABEL[body.role]}.`);
    },

    async 'user-password'(form) {
      if (form.password.value.length < 8) return formError('كلمة المرور يجب ألا تقل عن 8 أحرف.');
      await api('POST', '/api/admin/users/password', { username: form.dataset.ref, password: form.password.value });
      closeModal();
      toast('حُفظت كلمة المرور الجديدة.');
    },

    'gate-code'(form) {
      const code = form.code.value.trim();
      if (!code) { ui.gateError = 'أدخل رقم الحجز أو نص الباركود.'; ui.gate = null; return render(); }
      return handleCode(code);
    },

    tutoring(form) {
      const slot = picked(form, 'slot');
      if (!slot) return formError('اختر موعداً متاحاً.');
      const [date, time] = slot.split('|');
      const hours = Number(form.hours.value);
      if (hours * D.hourRate > state.balance) return formError('رصيدك الجامعي لا يكفي لهذه المدة. اختر مدة أقصر.');
      return confirmBooking('book-tutoring', { ref: form.dataset.ref, date, time, hours, note: form.note.value });
    },

    office(form) {
      const slot = picked(form, 'slot');
      if (!slot) return formError('اختر موعداً متاحاً.');
      if (!form.topic.value.trim()) return formError('اكتب موضوع اللقاء.');
      const [date, time] = slot.split('|');
      return confirmBooking('book-office', {
        ref: form.dataset.ref, date, time, duration: Number(picked(form, 'duration')), topic: form.topic.value
      });
    },

    room(form) {
      const time = picked(form, 'slot');
      if (!time) return formError('لا توجد فترات متاحة في هذا اليوم. اختر يوماً آخر.');
      if (!form.purpose.value.trim()) return formError('اكتب الغرض من الحجز.');
      return confirmBooking('book-room', {
        ref: form.dataset.ref, date: form.date.value, time, duration: Number(picked(form, 'duration')),
        purpose: form.purpose.value, team: form.team.value
      });
    },

    parking(form) {
      const time = form.start.value;
      const lectures = Number(form.lectures.value);
      if (!time) return formError('لا توجد أوقات متاحة في هذا اليوم. اختر يوماً آخر.');
      if (parkingCost(lectures, form.dataset.flex === '1') > state.balance) return formError('رصيدك الجامعي لا يكفي لهذه المدة.');
      return confirmBooking('book-parking', { spot: Number(form.dataset.ref), date: form.date.value, time, lectures });
    },

    async profile(form) {
      const name = form.name.value.trim();
      if (name.length < 3) return formError('اكتب اسمك الكامل.');
      if (!form.plate.value.trim()) return formError('اكتب رقم لوحة المركبة.');
      await act('update-profile', { name, plate: form.plate.value, model: form.model.value });
      closeModal();
      render();
      toast('حُفظت بياناتك.');
    },

    async password(form) {
      if (form.next.value.length < 8) return formError('كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.');
      await api('POST', '/api/password', { current: form.current.value, next: form.next.value });
      closeModal();
      toast('تم تغيير كلمة المرور.');
    },

    async tuition(form) {
      const amount = Math.round(Number(form.amount.value) * 100) / 100;
      const max = Math.min(state.balance, state.tuition.total - state.tuition.paid);
      if (!(amount > 0)) return formError('أدخل مبلغاً أكبر من صفر.');
      if (amount > max) return formError(`المبلغ يتجاوز الحد الأقصى (${num(max)} ر.س).`);
      const txn = await act('pay-tuition', { amount });
      render();
      receiptModal(txn);
      toast('تم سداد الرسوم وإصدار الإيصال.');
    }
  };

  const ACTIONS = {
    'toggle-theme'() { state.theme = state.theme === 'dark' ? 'light' : 'dark'; save(); render(); },
    logout() {
      closeModal();
      // End the session for good only in the tab that signed in; a borrowed one is just forgotten here.
      if (state.session && state.session.own) api('POST', '/api/logout').catch(() => {});
      signOut();
    },
    more() { moreModal(); },
    'toggle-pw'(el) {
      const input = document.getElementById(el.getAttribute('aria-controls'));
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      el.setAttribute('aria-pressed', String(show));
      el.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
      el.innerHTML = icon(show ? 'eye-off' : 'eye');
    },
    reset() { resetModal(); },
    async 'confirm-reset'() {
      try { await act('reset'); } finally { closeModal(); }
      render();
      toast('أُعيد ضبط البيانات التجريبية.');
    },
    skip() { const main = $('#main'); if (main) main.focus(); },
    'close-modal'() { closeModal(); },
    backdrop(el, event) { if (event.target === el) closeModal(); },
    print() { window.print(); },
    'book-tutoring'(el) { tutoringModal(D.tutors.find((t) => t.id === el.dataset.id)); },
    'book-office'(el) { officeModal(D.faculty.find((f) => f.id === el.dataset.id)); },
    'book-room'(el) { roomModal(D.rooms.find((r) => r.id === el.dataset.id)); },
    'pay-tuition'() { tuitionModal(); },
    receipt(el) { receiptModal(state.txns.find((t) => t.id === el.dataset.id)); },
    cancel(el) { cancelModal(state.bookings.find((b) => b.id === el.dataset.id)); },
    tab(el) { ui.bookingsTab = el.dataset.id; render(); },
    'filter-course'(el) { ui.tutorCourse = el.dataset.id; render(); },
    'filter-sector'(el) { ui.parkSector = el.dataset.id; render(); },
    'show-pass'(el) { successModal(state.bookings.find((b) => b.id === el.dataset.id), 'تصريح الموقف الرقمي'); },
    'user-add'() { userAddModal(); },
    'user-password'(el) { userPasswordModal(state.users.find((u) => u.username === el.dataset.id)); },
    'user-delete'(el) { userDeleteModal(state.users.find((u) => u.username === el.dataset.id)); },
    async 'user-delete-confirm'(el) {
      try { applyServer(await api('POST', '/api/admin/users/delete', { username: el.dataset.id })); } finally { closeModal(); }
      render();
      toast('حُذف المستخدم.');
    },
    profile() { profileModal(); },
    password() { passwordModal(); },
    'scan-start'() { return startScan(); },
    'scan-stop'() { stopScan(); render(); },
    'gate-clear'() { ui.gate = null; ui.gateError = ''; render(); clearGateCode(); },
    async 'gate-refresh'() { await refresh(); render(); },

    spot(el) {
      const spot = spots().find((s) => s.n === Number(el.dataset.id));
      const status = spotStatus(spot);
      if (status === 'mine') return successModal(myParking(spot.n), 'تصريح الموقف الرقمي');
      parkingModal(spot, P.flex.includes(spot.n));
    },

    async 'share-spot'(el) {
      const b = await act('share-spot', { id: el.dataset.id });
      render();
      toast(`عُرض موقفك للتبادل وأُضيفت مكافأة ${num(Math.min(P.flexReward, b.cost))} ر.س إلى رصيدك.`);
    },

    async 'confirm-cancel'(el) {
      let b;
      try { b = await act('cancel', { id: el.dataset.id }); } finally { closeModal(); }
      render();
      toast(b.cost ? 'أُلغي الحجز وأُعيد المبلغ إلى رصيدك.' : 'أُلغي الحجز.');
    },

    async 'end-session'(el) {
      await act('end-session', { id: el.dataset.id });
      render();
      toast('أُنهيت الجلسة وأصبح المعمل متاحاً.');
    },

    async 'gate-in'() {
      if (!ui.gate) return;
      const p = ui.gate.pass;
      const data = await api('POST', '/api/gate/in', { bookingId: p.id });
      applyServer(data);
      ui.gate = data.info;
      render();
      toast(`سُجّل دخول ${p.name} إلى الموقف ${spotLabel(p.spot)}.`);
    },

    async 'gate-out'() {
      if (!ui.gate) return;
      const id = ui.gate.pass.id;
      // The fee grows with time: check it again, and if it changed, show the new amount before charging.
      const fresh = await api('POST', '/api/gate/lookup', { code: id });
      const shown = ui.gate.status.ot ? ui.gate.status.ot.cost : 0;
      if (fresh.status.kind !== 'inside' || fresh.status.ot.cost !== shown) {
        ui.gate = fresh;
        render();
        return toast(fresh.status.kind === 'inside'
          ? `تغيّرت رسوم التجاوز إلى ${num(fresh.status.ot.cost)} ر.س. اضغط «تسجيل الخروج» مرة أخرى للتأكيد.`
          : 'تغيّرت حالة هذا الحجز. راجع البيانات المحدّثة.', 'warn');
      }
      const data = await api('POST', '/api/gate/out', { bookingId: id });
      applyServer(data);
      ui.gate = null;
      render();
      clearGateCode();
      toast(data.ot.cost ? `سُجّل الخروج. رسوم تجاوز المدة: ${num(data.ot.cost)} ر.س خُصمت من محفظة الطالب.` : 'سُجّل الخروج ضمن مدة الحجز.',
        data.ot.cost ? 'warn' : 'ok');
    }
  };

  /* ----------------------------------------------------------------- events */

  // After one of these, the screen is redrawn and a different button can sit under the finger
  // («تسجيل الدخول» becomes «تسجيل الخروج»), so further taps are ignored for a moment.
  const TRANSACTIONS = new Set(['gate-in', 'gate-out', 'confirm-cancel', 'confirm-reset', 'user-delete-confirm', 'share-spot', 'end-session']);
  let tapLockUntil = 0;

  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-action]');
    if (!el || !ACTIONS[el.dataset.action]) return;
    if (Date.now() < tapLockUntil) return event.preventDefault();
    if (TRANSACTIONS.has(el.dataset.action)) tapLockUntil = Date.now() + 700;
    // Actions may talk to the server: surface any failure as a toast.
    Promise.resolve().then(() => ACTIONS[el.dataset.action](el, event)).catch((e) => toast(e.message, 'warn'));
  });

  document.addEventListener('submit', (event) => {
    const form = event.target.closest('[data-form]');
    if (!form) return;
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true; // no double submit while the server answers
    Promise.resolve().then(() => FORMS[form.dataset.form](form))
      .catch((e) => formError(e.message))
      .finally(() => {
        button.disabled = false;
        const error = $('#form-error');
        const invalid = document.contains(form) && form.querySelector('input:invalid, select:invalid, textarea:invalid');
        if (error && error.textContent && invalid) invalid.focus();
      });
  });

  document.addEventListener('input', (event) => {
    const t = event.target;
    if (t.id === 'tutor-search') {
      ui.tutorQuery = t.value;
      $('#tutor-list').innerHTML = tutorCards();
    } else if (t.id === 'f-hours') {
      $('#cost-summary').innerHTML = costSummary(Number(t.value));
    } else if (t.id === 'u-role') {
      $('#u-vehicle').hidden = t.value === 'guard'; // guards have no vehicle or wallet
    } else if (t.id === 'p-date') {
      $('#p-start').innerHTML = parkingStartOptions(t.value);
    } else if (t.id === 'p-lectures') {
      $('#p-cost').innerHTML = parkingCostSummary(Number(t.value), t.form.dataset.flex === '1');
    } else if (t.id === 'f-date') {
      $('#room-slots').innerHTML = roomSlotOptions(t.form.dataset.ref, t.value);
    }
  });

  document.addEventListener('keydown', (event) => {
    const modal = $('#modal-root .modal');
    if (!modal) return;
    if (event.key === 'Escape') return closeModal();
    if (event.key !== 'Tab') return;
    // Keep keyboard focus inside the open dialog.
    const focusable = [...modal.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select, textarea')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  // Pull fresh data from the server (other students' bookings, gate charges) and redraw.
  const sync = () => refresh().then(render).catch((e) => { if (state.session) toast(e.message, 'warn'); });

  window.addEventListener('hashchange', () => {
    if ($('#modal-root .modal')) closeModal(); // moving to another screen dismisses any open sheet
    render();
    if (state.session) sync();
    window.scrollTo(0, 0);
    const main = $('#main');
    if (main && !$('#modal-root .modal')) main.focus({ preventScroll: true });
  });

  // Live evacuation countdown for active lab sessions.
  setInterval(() => {
    const live = activeSession();
    document.querySelectorAll('[data-countdown]').forEach((el) => {
      el.textContent = fmtLeft(live ? live.endsAt - Date.now() : 0);
    });
    if (ui.hadActive && !live && state.session) {
      render();
      toast('انتهى وقت الجلسة — يرجى إخلاء المعمل.', 'warn');
    }
  }, 1000);

  // Keep every gate's screen current: pick up entries and exits recorded by other guards.
  setInterval(async () => {
    const isGuard = () => state.session && currentRoute() === 'gate' && !$('#modal-root .modal');
    if (!isGuard() || document.hidden) return;
    const before = JSON.stringify(state.gateLog);
    try { await refresh(); } catch (e) { return; }
    if (!isGuard() || JSON.stringify(state.gateLog) === before) return;
    render(); // what the guard is typing, and the focus, survive the redraw
  }, 10000);

  // Another tab of this browser changed the data (a booking, a gate entry): show it here too.
  window.addEventListener('storage', (event) => {
    if (event.key === window.LOCAL_SERVER.DB_KEY && state.session && !$('#modal-root .modal')) sync();
  });

  render();
  if (state.session) sync();
})();
