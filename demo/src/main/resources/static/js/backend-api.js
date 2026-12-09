(function () {
  'use strict';

  // FBSU Student Service System — link between the screens (js/app.js) and the Spring Boot backend.
  //
  // app.js asks for things the way it always did: api('POST', '/api/login', …), api('POST', '/api/action', …).
  // This file answers those calls by calling the real backend (http://localhost:8080/api/...) and turning
  // its answers into the shape the screens expect.
  //
  // Linked to the backend (stored in MySQL):
  //   sign-in, password change, name / plate / car model, wallet balance and transactions,
  //   tuition and its payment, bookings (parking, peer tutoring, office hours, rooms), cancelling,
  //   smart swap, and the admin's users screen (add, new password, delete).
  // Kept in this browser (the backend has nothing for them yet):
  //   the security gate log and the sign-in session (the backend issues no token yet).
  //
  // Load order in index.html: data.js, local-server.js, backend-api.js, app.js.

  const D = window.SSS_DATA;
  const P = D.parking;

  // Opened from Spring Boot (http://localhost:8080/) → same address. Opened as a file → call port 8080.
  const BASE = window.location.protocol === 'file:' ? 'http://localhost:8080' : '';

  const SESSIONS_KEY = 'fbsu-backend-sessions';
  const SESSION_MS = 12 * 3600000;
  const LECTURE_MS = P.lectureMinutes * 60000;
  const EARLY_ENTRY_MS = 30 * 60000;

  /* ------------------------------------------------------------------ helpers */

  class Fail extends Error {
    constructor(status, message) { super(message); this.status = status; }
  }

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toDate = (isoDate, time = '00:00') => new Date(`${isoDate}T${time}:00`);
  const round2 = (n) => Math.round(n * 100) / 100;
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage blocked */ }
  }

  function randomHex(bytes) {
    const buf = new Uint8Array(bytes);
    window.crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  /* ------------------------------------------------ prices: same as the backend */

  // BookingService.calculateParkingCost: 5.75 per hour, at most 15 a day; a smart-swap bay is one hour cheaper.
  function parkingCost(lectures, flex) {
    let cost = (lectures * P.lectureMinutes / 60) * P.rate;
    if (cost > P.dailyCap) cost = P.dailyCap;
    if (flex) cost = Math.max(0, cost - P.rate);
    return round2(cost);
  }
  // app.js reads its price rules from here when it loads, so the screens quote what the backend charges.
  window.LOCAL_SERVER.rules.parkingCost = parkingCost;

  // data.js marks bays 8 and 14 as smart-swap for show. With the backend, a bay is smart-swap only
  // when its owner really shared it, so the list is filled from the server on every refresh.
  P.flex.length = 0;

  /* --------------------------------------------------------------------- http */

  async function http(method, path, body) {
    let res;
    try {
      res = await fetch(BASE + path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (e) {
      throw new Fail(503, 'تعذّر الاتصال بالخادم. تأكد أن مشروع Spring Boot شغّال على المنفذ 8080.');
    }
    const raw = await res.text();
    let data = raw;
    try { data = raw ? JSON.parse(raw) : null; } catch (e) { /* plain text, e.g. an Arabic error message */ }
    if (!res.ok) {
      const message = typeof data === 'string' && data
        ? data
        : `الخادم رفض الطلب (${res.status}).`;
      // 401 makes app.js sign the user out, so a backend refusal is always reported as 400.
      throw new Fail(res.status === 404 ? 404 : 400, message);
    }
    return data;
  }

  /* ----------------------------------------------- sessions and local profiles */

  // The backend has no sign-in token yet, so the session (who is signed in) is kept in this browser.
  const ROLE_OF = { Admin: 'admin', SECURITY_GUARD: 'guard' };
  const roleOf = (backendRole) => ROLE_OF[backendRole] || 'student';

  function openSession(user) {
    const all = readJson(SESSIONS_KEY, {});
    const now = Date.now();
    for (const [t, s] of Object.entries(all)) if (s.exp < now) delete all[t];
    const token = randomHex(32);
    all[token] = {
      userId: user.userId, username: user.universityId, name: user.name,
      role: roleOf(user.role), exp: now + SESSION_MS
    };
    writeJson(SESSIONS_KEY, all);
    return token;
  }

  // Signs a user out of this browser's other tabs (after a password change or a delete).
  function dropSessions(userId, exceptToken) {
    const all = readJson(SESSIONS_KEY, {});
    for (const [t, s] of Object.entries(all)) if (s.userId === userId && t !== exceptToken) delete all[t];
    writeJson(SESSIONS_KEY, all);
  }

  function auth(token, roles) {
    const all = readJson(SESSIONS_KEY, {});
    const s = Object.prototype.hasOwnProperty.call(all, token) ? all[token] : null;
    if (!s || s.exp < Date.now()) throw new Fail(401, 'انتهت الجلسة.');
    if (roles && !roles.includes(s.role)) throw new Fail(403, 'غير مصرح.');
    return s;
  }

  // The signed-in user as the backend has it now (name, plate, car model, role, active).
  // A deleted (deactivated) account is signed out on its next request.
  async function currentUser(s) {
    try {
      return await http('GET', `/api/users/${s.userId}`);
    } catch (e) {
      if (e.status === 503) throw e;
      throw new Fail(401, 'انتهت الجلسة.');
    }
  }

  // Office-hours staff and the admin may use the faculty parking sector, as BookingService allows.
  const mayUseFacultyParking = (backendRole) => backendRole === 'Instructor' || backendRole === 'Admin';

  async function userIdOf(username) {
    const users = await http('GET', '/api/users');
    const u = users.find((x) => x.universityId === username);
    if (!u) throw new Fail(404, 'المستخدم غير موجود.');
    return u.userId;
  }

  async function fetchGateLog() {
    const list = await http('GET', '/api/gate/log').catch(() => []);
    return Array.isArray(list) ? list.slice(0, 500) : [];
  }
  const openEntryIn = (log, bookingId) => log.find((g) => g.bookingId === bookingId && !g.outAt);

  /* ------------------------------------------- catalogue: data.js ↔ backend ids */

  // The screens know tutors, offices, rooms and bays by the ids in data.js ('rakan', 'lab01', bay 7).
  // The backend knows them by number. They are matched by course code, name and space code (P-07).
  let catalogCache = null;

  async function loadCatalog() {
    const [tutors, faculty, facilities, lots] = await Promise.all([
      http('GET', '/api/tutors'), http('GET', '/api/faculty'),
      http('GET', '/api/facilities'), http('GET', '/api/parking/lots')
    ]);
    const c = { tutor: {}, tutorRef: {}, office: {}, officeRef: {}, room: {}, roomRef: {}, space: {}, spot: {} };
    for (const t of D.tutors) {
      const m = tutors.find((x) => x.courseCode === t.code);
      if (m) { c.tutor[t.id] = m.tutorId; c.tutorRef[m.tutorId] = t.id; }
    }
    for (const f of D.faculty) {
      const m = faculty.find((x) => x.user && x.user.name === f.name);
      if (m) { c.office[f.id] = m.facultyMemberId; c.officeRef[m.facultyMemberId] = f.id; }
    }
    for (const r of D.rooms) {
      const m = facilities.find((x) => x.name === r.name);
      if (m) { c.room[r.id] = m.facilityId; c.roomRef[m.facilityId] = r.id; }
    }
    for (const lot of lots) {
      for (const s of lot.spaces || []) {
        const m = /^P-(\d+)$/.exec(s.spaceCode || '');
        if (m) { c.space[Number(m[1])] = s.spaceId; c.spot[s.spaceId] = Number(m[1]); }
      }
    }
    return c;
  }

  async function catalog() {
    if (!catalogCache) catalogCache = loadCatalog().catch((e) => { catalogCache = null; throw e; });
    return catalogCache;
  }

  async function backendId(kind, ref, missing) {
    let id = (await catalog())[kind][ref];
    if (id === undefined) { catalogCache = null; id = (await catalog())[kind][ref]; }
    if (id === undefined) throw new Fail(400, missing);
    return id;
  }

  /* ------------------------------------------ backend booking → screen booking */

  const sectorOf = (n) => P.sectors.find((s) => n >= s.from && n <= s.to) || { id: '?', name: '' };
  const bookingEnd = (b) => toDate(b.date, b.time).getTime() + b.duration * 60000;
  const isUpcoming = (b) => b.status === 'confirmed' && bookingEnd(b) > Date.now();

  function toScreen(b, c, log = []) {
    const base = {
      id: `BK-${b.bookingId}`, date: b.date, time: b.timeSlot || '00:00', duration: b.durationInMinutes || 0,
      cost: b.cost || 0, status: b.status === false ? 'cancelled' : 'confirmed',
      ownerId: b.user ? b.user.userId : null
    };
    if (b.parkingSpace) {
      const n = c.spot[b.parkingSpace.spaceId];
      if (n === undefined) return null; // a bay added by hand in Postman, not on the map
      const sector = sectorOf(n);
      const owner = b.user || {};
      const plate = owner.plate || '—';
      return {
        ...base, type: 'parking', ref: String(n), key: `parking:${n}:${b.date}:${base.time}`,
        title: `موقف #${pad(n)} — قطاع ${sector.id}`, sub: owner.carModel ? `${owner.carModel} • ${plate}` : plate,
        plate, location: `قطاع ${sector.id} — ${sector.name}`,
        shared: Boolean(b.shared), fromSwap: Boolean(b.fromSwap),
        pass: `FBSU-P2|BK-${b.bookingId}|${b.barcode || ''}`,
        inside: Boolean(openEntryIn(log, `BK-${b.bookingId}`))
      };
    }
    if (b.tutor) {
      const ref = c.tutorRef[b.tutor.tutorId] || '';
      return {
        ...base, type: 'tutoring', ref, key: `tutoring:${ref}:${b.date}:${base.time}`,
        title: `${b.tutor.courseCode} — ${b.tutor.user ? b.tutor.user.name : ''}`,
        sub: b.note || b.tutor.courseName || '', location: b.tutor.location || ''
      };
    }
    if (b.facultyMember) {
      const ref = c.officeRef[b.facultyMember.facultyMemberId] || '';
      return {
        ...base, type: 'office', ref, key: `office:${ref}:${b.date}:${base.time}`,
        title: b.facultyMember.user ? b.facultyMember.user.name : '', sub: b.note || '',
        location: b.facultyMember.location || ''
      };
    }
    if (b.facility) {
      const ref = c.roomRef[b.facility.facilityId] || '';
      return {
        ...base, type: 'room', ref, key: `room:${ref}:${b.date}:${base.time}`,
        title: b.facility.name, sub: b.note || '', location: b.facility.location || ''
      };
    }
    return null; // other services have no screen yet
  }

  /* ---------------------------------------------- backend transaction → screen */

  function txnToScreen(t) {
    const type = t.transactionType || '';
    const label = t.description || type;
    const kind = type === 'أرباح' ? 'earn'
      : type === 'مكافأة' ? 'flex'
      : type === 'استرداد' ? 'refund'
      : type === 'إيداع' ? 'deposit'
      : label.includes('رسوم') ? 'tuition' : 'service';
    const amount = Math.abs(Number(t.amount) || 0);
    const ts = t.timestamp ? new Date(String(t.timestamp).replace(' ', 'T')).getTime() : Date.now();
    return { id: `TXN-${t.transactionId}`, ts, label, amount: type === 'خصم' ? -amount : amount, kind };
  }

  /* ------------------------------------------------- what one account can see */

  async function stateFor(s) {
    const c = await catalog();
    const [me, balance, txns, all, tuitions, log] = await Promise.all([
      currentUser(s),
      http('GET', `/api/wallet/${s.userId}/balance`).catch(() => 0),
      http('GET', `/api/wallet/${s.userId}/transactions`).catch(() => []),
      http('GET', '/api/bookings'),
      http('GET', `/api/tuitions/user/${s.userId}`).catch(() => []),
      fetchGateLog()
    ]);

    const bookings = [];
    const takenKeys = [];
    const today = iso(new Date());
    const baysToday = {}; // bay → active bookings of other people today
    for (const raw of all) {
      const b = toScreen(raw, c, log);
      if (!b) continue;
      if (b.ownerId === s.userId) { bookings.push(b); continue; }
      // A faculty member sees the office-hours appointments students booked with them, and may cancel them.
      const withMe = raw.facultyMember && raw.facultyMember.user && raw.facultyMember.user.userId === s.userId;
      if (withMe) {
        bookings.push({ ...b, title: `موعد مع ${raw.user ? raw.user.name : 'طالب'}` });
        continue;
      }
      if (b.status !== 'confirmed') continue;
      if (b.type !== 'parking') { if (isUpcoming(b)) takenKeys.push(b.key); continue; }
      if (b.date === today) (baysToday[b.ref] = baysToday[b.ref] || []).push(b);
    }

    // The backend allows one booking per bay per day, except a bay its owner shared (smart swap).
    const busySpots = [];
    const flex = [];
    for (const [ref, list] of Object.entries(baysToday)) {
      if (list.length === 1 && list[0].shared) flex.push(Number(ref));
      else busySpots.push(Number(ref));
    }
    P.flex.length = 0;
    P.flex.push(...flex);

    // The open tuition (something left to pay), otherwise the latest one.
    const open = tuitions.filter((t) => (t.totalAmount || 0) - (t.paidAmount || 0) > 0);
    const tuition = open[0] || tuitions[tuitions.length - 1];

    const name = me.name || s.name;
    return {
      profile: { name, short: name.split(' ')[0], id: s.username, vehicle: { model: me.carModel || '', plate: me.plate || '' } },
      config: { demo: true },
      state: {
        balance: Number(balance) || 0,
        tuition: tuition ? { total: tuition.totalAmount || 0, paid: tuition.paidAmount || 0, tuitionId: tuition.tuitionId }
          : { total: 0, paid: 0 },
        txns: txns.map(txnToScreen).sort((a, b) => b.ts - a.ts),
        bookings, takenKeys, busySpots,
        facultyParking: mayUseFacultyParking(me.role)
      }
    };
  }

  async function userList() {
    const users = await http('GET', '/api/users');
    const rows = await Promise.all(users.map(async (u) => {
      const role = roleOf(u.role);
      const balance = role === 'guard' ? 0
        : await http('GET', `/api/wallet/${u.userId}/balance`).catch(() => 0);
      return { username: u.universityId, role, name: u.name, plate: u.plate || '', balance: Number(balance) || 0 };
    }));
    const order = ['admin', 'student', 'guard'];
    return rows.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || String(a.username).localeCompare(String(b.username)));
  }

  async function sessionView(s) {
    const wallet = s.role !== 'guard';
    const me = await currentUser(s); // also signs out an account the admin deleted
    return {
      role: s.role, username: s.username, name: me.name || s.name, config: { demo: true },
      ...(wallet ? await stateFor(s) : {}),
      ...(s.role !== 'student' ? { gateLog: await fetchGateLog() } : {}),
      ...(s.role === 'admin' ? { users: await userList() } : {})
    };
  }

  /* ---------------------------------------------------------- student actions */

  const backendNumber = (id) => {
    const m = /^BK-(\d+)$/i.exec(String(id || ''));
    if (!m) throw new Fail(404, 'الحجز غير موجود.');
    return m[1];
  };

  async function book(s, payload) {
    const saved = await http('POST', '/api/bookings', { ...payload, user: { userId: s.userId } });
    return toScreen(saved, await catalog());
  }

  const ACTIONS = {
    async 'book-parking'(s, body) {
      const spaceId = await backendId('space', Number(body.spot), 'الموقف غير موجود في قاعدة البيانات.');
      return book(s, {
        date: body.date, timeSlot: body.time, durationInMinutes: Number(body.lectures) * P.lectureMinutes,
        parkingSpace: { spaceId }
      });
    },

    async 'book-tutoring'(s, body) {
      const tutorId = await backendId('tutor', body.ref, 'المدرّس غير موجود في قاعدة البيانات.');
      return book(s, {
        date: body.date, timeSlot: body.time, durationInMinutes: Number(body.hours) * 60,
        note: text(body.note, 200), tutor: { tutorId }
      });
    },

    async 'book-office'(s, body) {
      const facultyMemberId = await backendId('office', body.ref, 'عضو هيئة التدريس غير موجود في قاعدة البيانات.');
      return book(s, {
        date: body.date, timeSlot: body.time, durationInMinutes: Number(body.duration),
        note: text(body.topic, 120), facultyMember: { facultyMemberId }
      });
    },

    async 'book-room'(s, body) {
      const facilityId = await backendId('room', body.ref, 'القاعة غير موجودة في قاعدة البيانات.');
      const purpose = text(body.purpose, 120);
      const team = text(body.team, 120);
      return book(s, {
        date: body.date, timeSlot: body.time, durationInMinutes: Number(body.duration),
        note: team ? `${purpose} • الفريق: ${team}` : purpose, facility: { facilityId }
      });
    },

    async cancel(s, body) {
      const log = await fetchGateLog();
      if (log.some((g) => g.bookingId === body.id)) {
        throw new Fail(400, 'استُخدم هذا الحجز عند البوابة، فلا يمكن إلغاؤه واسترداد مبلغه.');
      }
      const saved = await http('PUT', `/api/bookings/${backendNumber(body.id)}/cancel?userId=${s.userId}`);
      return toScreen(saved, await catalog(), log);
    },

    async 'share-spot'(s, body) {
      const saved = await http('PUT', `/api/bookings/${backendNumber(body.id)}/share?userId=${s.userId}`);
      return toScreen(saved, await catalog());
    },

    async 'pay-tuition'(s, body) {
      const tuitions = await http('GET', `/api/tuitions/user/${s.userId}`);
      const open = tuitions.find((t) => (t.totalAmount || 0) - (t.paidAmount || 0) > 0);
      if (!open) throw new Fail(400, 'لا توجد رسوم متبقية.');
      const amount = round2(Number(body.amount));
      await http('POST', `/api/tuitions/${open.tuitionId}/pay?userId=${s.userId}&amount=${amount}`);
      // The receipt shows the transaction the backend just recorded.
      const txns = (await http('GET', `/api/wallet/${s.userId}/transactions`)).map(txnToScreen).sort((a, b) => b.ts - a.ts);
      return txns[0];
    },

    async 'update-profile'(s, body) {
      await http('PUT', `/api/users/${s.userId}/profile`, {
        name: text(body.name, 60).replace(/\s+/g, ' '), plate: text(body.plate, 20), carModel: text(body.model, 40)
      });
      return null;
    },

    'end-session'() { throw new Fail(400, 'إنهاء الجلسة غير متاح في هذه النسخة.'); },
    reset() { throw new Fail(400, 'إعادة الضبط غير متاحة بعد ربط المنصة بقاعدة البيانات.'); }
  };

  /* --------------------------------------------------------------------- gate */

  function overtime(end, at) {
    const periods = at > end ? Math.ceil((at - end) / LECTURE_MS) : 0;
    return { periods, cost: round2(periods * P.lecturePrice) };
  }

  async function findParking(code) {
    const raw = text(code, 200);
    let id = raw;
    let barcode = null;
    if (!/^BK-\d+$/i.test(raw)) {
      const [prefix, bookingId, sig] = raw.split('|');
      if (prefix !== 'FBSU-P2' || !bookingId || !sig) throw new Fail(400, 'هذا ليس باركود تصريح موقف صادراً من النظام.');
      id = bookingId;
      barcode = sig;
    }
    let saved;
    try {
      saved = await http('GET', `/api/bookings/${backendNumber(id)}`);
    } catch (e) {
      throw new Fail(404, 'لا يوجد حجز موقف بهذا الرقم.');
    }
    const b = saved && saved.parkingSpace ? toScreen(saved, await catalog()) : null;
    if (!b) throw new Fail(404, 'لا يوجد حجز موقف بهذا الرقم.');
    if (barcode !== null && barcode !== saved.barcode) throw new Fail(400, 'باركود غير صحيح أو مزوّر.');
    return { b, user: saved.user };
  }

  function gateInfo({ b, user }, log) {
    const now = Date.now();
    const entry = openEntryIn(log, b.id);
    const start = toDate(b.date, b.time).getTime();
    let status;
    if (entry) status = { kind: 'inside', inAt: entry.inAt, ot: overtime(entry.paidUntil, now) };
    else if (b.status === 'cancelled') status = { kind: 'cancelled' };
    else if (now >= bookingEnd(b)) status = { kind: 'expired' };
    else if (now < start - EARLY_ENTRY_MS) status = { kind: 'early', opensAt: start - EARLY_ENTRY_MS };
    else status = { kind: 'ok' };
    return {
      pass: { id: b.id, spot: Number(b.ref), date: b.date, time: b.time, duration: b.duration,
        sid: user.universityId, name: user.name, plate: b.plate },
      status
    };
  }

  /* ------------------------------------------------------------------- routes */

  const ROUTES = {
    async 'POST /api/login'(body) {
      const universityId = text(body.username, 50);
      const password = typeof body.password === 'string' ? body.password : '';
      const user = await http('POST', '/api/users/login', { universityId, password });
      const token = openSession(user);
      return { token, ...(await sessionView(auth(token))) };
    },

    'POST /api/logout'(body, token) {
      const all = readJson(SESSIONS_KEY, {});
      delete all[token];
      writeJson(SESSIONS_KEY, all);
      return {};
    },

    async 'GET /api/me'(body, token) { return sessionView(auth(token)); },

    async 'POST /api/action'(body, token) {
      const s = auth(token, ['student', 'admin']);
      const run = Object.prototype.hasOwnProperty.call(ACTIONS, body.type) && ACTIONS[body.type];
      if (!run) throw new Fail(400, 'إجراء غير معروف.');
      const result = await run(s, body);
      return { result, ...(await stateFor(s)) };
    },

    async 'POST /api/gate/lookup'(body, token) {
      auth(token, ['guard', 'admin']);
      const [found, log] = await Promise.all([findParking(body.code), fetchGateLog()]);
      return gateInfo(found, log);
    },

    async 'POST /api/gate/in'(body, token) {
      const guard = auth(token, ['guard', 'admin']);
      const [found, log] = await Promise.all([findParking(body.bookingId), fetchGateLog()]);
      const info = gateInfo(found, log);
      if (info.status.kind !== 'ok') throw new Fail(409, 'لا يُسمح بالدخول بهذا التصريح.');
      const bookingNum = backendNumber(found.b.id);
      await http('POST', `/api/gate/entries?bookingNum=${bookingNum}`, {
        bookingId: found.b.id, spot: info.pass.spot, sid: info.pass.sid, name: info.pass.name,
        plate: info.pass.plate, userId: found.user.userId, paidUntil: bookingEnd(found.b),
        inAt: Date.now(), guardIn: guard.name
      });
      const updatedLog = await fetchGateLog();
      return { info: gateInfo(found, updatedLog), gateLog: updatedLog };
    },

    async 'POST /api/gate/out'(body, token) {
      const guard = auth(token, ['guard', 'admin']);
      const id = text(body.bookingId, 20);
      const log = await fetchGateLog();
      const entry = openEntryIn(log, id);
      if (!entry) throw new Fail(409, 'لا يوجد دخول مسجّل لهذا الحجز.');
      const now = Date.now();
      const ot = overtime(entry.paidUntil, now);
      // Overtime is charged to the student's wallet in the backend.
      let unpaid = '';
      if (ot.cost) {
        try {
          await http('POST', `/api/wallet/${entry.userId}/deduct?amount=${ot.cost}`);
        } catch (e) {
          unpaid = e.message;
        }
      }
      await http('PUT', '/api/gate/entries/exit', {
        bookingId: id, guardOut: guard.name,
        extra: unpaid ? 0 : ot.cost, unpaid: unpaid ? ot.cost : 0
      });
      if (unpaid) throw new Fail(400, `سُجّل الخروج، لكن تعذّر خصم رسوم تجاوز المدة (${ot.cost} ر.س): ${unpaid}`);
      return { ot, gateLog: await fetchGateLog() };
    },

    // Admin: adds the user to the backend (and a wallet for anyone who is not a guard).
    async 'POST /api/admin/users'(body, token) {
      auth(token, ['admin']);
      const role = body.role === 'admin' ? 'Admin' : body.role === 'guard' ? 'SECURITY_GUARD' : 'Student';
      const universityId = text(body.username, 50);
      const guard = role === 'SECURITY_GUARD';
      const user = await http('POST', '/api/users', {
        name: text(body.name, 60), universityId, password: typeof body.password === 'string' ? body.password : '', role,
        plate: guard ? null : text(body.plate, 20) || null, carModel: guard ? null : text(body.model, 40) || null
      });
      if (!guard) await http('POST', `/api/wallet/${user.userId}/create`);
      return { users: await userList() };
    },

    // Admin: a new password for someone who forgot theirs.
    async 'POST /api/admin/users/password'(body, token) {
      auth(token, ['admin']);
      const userId = await userIdOf(text(body.username, 50));
      await http('PUT', `/api/users/${userId}/password/reset`, { password: typeof body.password === 'string' ? body.password : '' });
      dropSessions(userId);
      return {};
    },

    // Admin: deletes (deactivates) an account. Its wallet, transactions and bookings stay as a record.
    async 'POST /api/admin/users/delete'(body, token) {
      const admin = auth(token, ['admin']);
      const userId = await userIdOf(text(body.username, 50));
      if (userId === admin.userId) throw new Fail(400, 'لا يمكنك حذف حسابك وأنت داخل به.');
      await http('DELETE', `/api/users/${userId}`);
      dropSessions(userId);
      return { users: await userList() };
    },

    // Anyone signed in changes their own password; their other sessions are signed out.
    async 'POST /api/password'(body, token) {
      const s = auth(token);
      await http('PUT', `/api/users/${s.userId}/password`, {
        current: typeof body.current === 'string' ? body.current : '', next: typeof body.next === 'string' ? body.next : ''
      });
      dropSessions(s.userId, token);
      return {};
    }
  };

  // app.js calls this the way it called LOCAL_SERVER: (method, path, body, token) → { status, data }.
  window.BACKEND_API = async function (method, url, body, token) {
    const route = ROUTES[`${method} ${url}`];
    if (!route) return { status: 404, data: { error: 'غير موجود.' } };
    try {
      const input = body && typeof body === 'object' ? body : {};
      return { status: 200, data: (await route(input, token || '')) || {} };
    } catch (e) {
      if (e instanceof Fail) return { status: e.status, data: { error: e.message } };
      console.error(e);
      return { status: 500, data: { error: 'حدث خطأ غير متوقع.' } };
    }
  };
})();
