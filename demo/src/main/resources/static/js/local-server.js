(function () {
  'use strict';

  // FBSU Student Service System — the platform's logic, running inside the browser.
  //
  // There is no server: open index.html and everything works. This file plays the server's
  // part (accounts, roles, bookings, wallet, security gate) and keeps its data in localStorage,
  // so the data belongs to this browser on this device.
  //
  // It is built for demonstrations. Anyone who can open the browser's developer tools can read
  // or change the data, so it must not hold real accounts or real money.

  const D = JSON.parse(JSON.stringify(window.SSS_DATA));
  const P = D.parking;
  const DB_KEY = 'fbsu-db-v1';
  const DEMO = true; // demonstrations: parking can be booked on any day and at any hour
  const HOUR_MS = 3600000;
  const LECTURE_MS = P.lectureMinutes * 60000;
  const SESSION_MS = 12 * HOUR_MS;
  const EARLY_ENTRY_MS = 30 * 60000; // the gate opens this long before the booked start

  // The accounts created the first time the platform is opened. Change them from the
  // «المستخدمون» screen (admin), or edit this list before the first run.
  const SEED_USERS = [
    { username: 'admin', password: 'Admin@1448', role: 'admin', name: 'مدير النظام', plate: 'ا د م 1', model: '' },
    { username: 'student', password: 'Student@1448', role: 'student', name: 'إياد الحربي', plate: 'ب ط ك 1234', model: 'تويوتا كامري 2023' },
    { username: 'guard', password: 'Guard@1448', role: 'guard', name: 'سالم العنزي' }
  ];

  function randomHex(bytes) {
    const buf = new Uint8Array(bytes);
    window.crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  // cyrb53: a small, fast, non-cryptographic hash. It keeps passwords out of plain sight in
  // localStorage and makes a pass hard to forge by hand, which is all a demo needs.
  function cyrb53(str, seed) {
    let h1 = 0xdeadbeef ^ seed;
    let h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
  }
  const digest = (str) => [1, 2, 3, 4].map((seed) => cyrb53(String(str), seed)).join('');


  /* ------------------------------------------------------------------ helpers */

  class Fail extends Error {
    constructor(status, message) { super(message); this.status = status; }
  }
  const need = (cond, message, status = 400) => { if (!cond) throw new Fail(status, message); };

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toDate = (isoDate, time = '00:00') => new Date(`${isoDate}T${time}:00`);
  const round2 = (n) => Math.round(n * 100) / 100;
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const isTime = (v) => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v);

  function nextSlotDate(dow, time) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + ((dow - d.getDay() + 7) % 7));
    if (toDate(iso(d), time) <= new Date()) d.setDate(d.getDate() + 7);
    return iso(d);
  }

  // A future start on a university working day (Sunday–Thursday), at most two weeks ahead.
  // Demo mode lifts the working-day rule; graceMs lets a slot that already started still be booked.
  function isBookableStart(date, time, graceMs = 0) {
    if (!isDate(date) || !isTime(time)) return false;
    const d = toDate(date, time);
    return !isNaN(d) && d.getTime() + graceMs > Date.now() && (DEMO || d.getDay() <= 4) && d - Date.now() < 15 * 864e5;
  }

  // Parking start hours: the catalogue's list, or every hour (including the one in progress) in demo mode.
  const parkingHours = () => (DEMO ? Array.from({ length: 24 }, (_, h) => `${pad(h)}:00`) : P.startHours);
  const parkingGrace = () => (DEMO ? HOUR_MS : 0);

  // Saudi plate: three letters (Arabic or Latin) and one to four digits, in either order.
  // Returns it as "ب ط ك 1234", or '' when it is not a plate.
  function normalizePlate(value) {
    const raw = text(value, 30)
      .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[\s\-ـ]/g, '');
    const L = '([\\u0621-\\u063A\\u0641-\\u064A]{3}|[A-Za-z]{3})';
    const m = raw.match(new RegExp(`^${L}(\\d{1,4})$`)) || raw.replace(/^(\d{1,4})(.+)$/, '$2$1').match(new RegExp(`^${L}(\\d{1,4})$`));
    return m ? `${m[1].toUpperCase().split('').join(' ')} ${m[2]}` : '';
  }

  // Priced per lecture slot; a smart-swap bay gets one hour's rate off.
  const parkingCost = (lectures, flex) => Math.max(0, round2(lectures * P.lecturePrice - (flex ? P.rate : 0)));

  const cleanName = (value) => text(value, 60).replace(/\s+/g, ' ');

  const spotSector = (n) => P.sectors.find((s) => n >= s.from && n <= s.to);

  /* ----------------------------------------------------------------- database */

  function hashPassword(password, salt = randomHex(8)) {
    return { salt, hash: digest(`${salt}:${password}`) };
  }

  const checkPassword = (password, rec) => digest(`${rec.salt}:${password}`) === rec.hash;

  const freshDb = () => ({ secret: randomHex(16), seq: 9822, students: {}, guards: [], gateLog: [], sessions: {} });

  // The whole database is one localStorage entry. If the browser blocks storage, it lives in
  // memory for as long as the page stays open.
  let memory = null;
  let db = null;

  function loadDb() {
    try {
      const saved = JSON.parse(localStorage.getItem(DB_KEY));
      if (saved && saved.students && Array.isArray(saved.guards)) return saved;
    } catch (e) { /* blocked or corrupted storage: fall through */ }
    return memory || freshDb();
  }

  function saveDb() {
    memory = db;
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { /* kept in memory only */ }
  }

  // Read the latest data before every request, so two tabs of the same browser (a student
  // and a guard, say) always work on the same records.
  function openDb() {
    db = loadDb();
    if (!db.sessions) db.sessions = {};
    if (db.seeded) return;
    for (const u of SEED_USERS) {
      if (!userExists(u.username)) createUser(u);
    }
    db.seeded = true;
    saveDb();
  }

  const nextId = (prefix) => `${prefix}-${db.seq++}`;

  function addTxn(s, label, amount, kind) {
    const txn = { id: nextId('TXN-FBSU'), ts: Date.now(), label, amount, kind };
    s.txns.unshift(txn);
    s.balance = round2(s.balance + amount);
    return txn;
  }

  // Demo starting data for a new student account.
  function seedStudent(s) {
    const now = new Date();
    const lab = D.rooms[0];
    const raghad = D.faculty[0];
    const officeDate = nextSlotDate(2, '11:00');
    s.balance = 720;
    s.tuition = { total: 5000, paid: 1500 };
    s.bookings = [
      {
        id: nextId('BK'), type: 'room', ref: lab.id, key: `room:${lab.id}:seed:${s.sid}`,
        title: lab.name, sub: `فريق العمل: ${s.name}، راكان المطيري، عبد العزيز السالم`,
        date: iso(now), time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, duration: 20,
        location: 'كلية الحاسبات وتقنية المعلومات', cost: 0, status: 'confirmed',
        endsAt: now.getTime() + (18 * 60 + 42) * 1000
      },
      {
        id: nextId('BK'), type: 'office', ref: raghad.id, key: `office:${raghad.id}:seed:${s.sid}`,
        title: raghad.name, sub: 'مناقشة مشروع التخرج ومقرر Logic Design',
        date: officeDate, time: '11:00', duration: 30,
        location: raghad.location, cost: 0, status: 'confirmed'
      }
    ];
    s.txns = [
      { id: nextId('TXN-FBSU'), ts: now.getTime() - 2 * 864e5, label: 'مكافأة 10 ساعات تدريس — MATH 101', amount: 700, kind: 'earn' },
      { id: nextId('TXN-FBSU'), ts: now.getTime() - 6 * 864e5, label: 'حجز موقف — القطاع A', amount: -20, kind: 'parking' },
      { id: nextId('TXN-FBSU'), ts: now.getTime() - 12 * 864e5, label: 'سداد رسوم دراسية — القسط الأول', amount: -1500, kind: 'tuition' },
      { id: nextId('TXN-FBSU'), ts: now.getTime() - 20 * 864e5, label: 'مكافأة 22 ساعة تدريس — MATH 101', amount: 1540, kind: 'earn' }
    ];
  }

  /* -------------------------------------------------------------------- users */

  // One sign-in for everyone; the account's role decides what it may do:
  //   student — own bookings, wallet and vehicle
  //   guard   — the security gate (read passes, record entry/exit, see the log)
  //   admin   — everything a student and a guard can do, plus managing users
  // Students and admins (accounts with a wallet) live in db.students, guards in db.guards.
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const USERNAME = /^[a-z0-9.-]{3,20}$/;
  const ROLES = ['admin', 'student', 'guard'];
  const PLATE_HELP = 'رقم اللوحة غير صحيح. اكتب ثلاثة أحرف وحتى أربعة أرقام، مثل: ب ط ك 1234.';

  const userExists = (username) => has(db.students, username) || db.guards.some((g) => g.username === username);
  const roleOf = (s) => s.role || 'student';

  function createUser(input) {
    const username = text(input.username, 20).toLowerCase();
    const name = cleanName(input.name);
    const role = input.role;
    need(ROLES.includes(role), 'اختر دور المستخدم.');
    need(USERNAME.test(username), 'اسم المستخدم: من 3 إلى 20 حرفاً إنجليزياً أو رقماً، بدون مسافات.');
    need(name.length >= 3, 'اكتب الاسم الكامل.');
    need(typeof input.password === 'string' && input.password.length >= 6 && input.password.length <= 100,
      'كلمة المرور يجب ألا تقل عن 6 أحرف.');
    need(!userExists(username), 'اسم المستخدم مستخدم من قبل.', 409);
    if (role === 'guard') {
      db.guards.push({ username, name, ...hashPassword(input.password) });
      return;
    }
    const plate = normalizePlate(input.plate);
    need(plate, PLATE_HELP);
    need(!Object.values(db.students).some((x) => x.plate === plate), 'هذه اللوحة مسجّلة لحساب آخر.', 409);
    const s = db.students[username] = {
      sid: username, role, auth: hashPassword(input.password), name, short: name.split(' ')[0],
      plate, model: text(input.model, 40)
    };
    seedStudent(s);
  }

  const userList = () => [
    ...Object.values(db.students).map((s) => ({ username: s.sid, role: roleOf(s), name: s.name, plate: s.plate, balance: s.balance })),
    ...db.guards.map((g) => ({ username: g.username, role: 'guard', name: g.name }))
  ].sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.username.localeCompare(b.username));

  /* ----------------------------------------------------------- bookings logic */

  const bookingEnd = (b) => b.endsAt || toDate(b.date, b.time).getTime() + b.duration * 60000;
  const isUpcoming = (b) => b.status === 'confirmed' && bookingEnd(b) > Date.now();
  const everyBooking = () => Object.values(db.students).flatMap((s) => s.bookings);
  const openEntry = (bookingId) => db.gateLog.find((g) => g.bookingId === bookingId && !g.outAt);

  // Signed pass: the gate trusts a QR only if the signature matches this browser's secret.
  const sign = (id) => digest(`${db.secret}:${id}`).slice(0, 22);
  const passFor = (b) => `FBSU-P2|${b.id}|${sign(b.id)}`;
  const withPass = (b) => (b.type === 'parking' ? { ...b, pass: passFor(b), inside: Boolean(openEntry(b.id)) } : b);

  function stateFor(s) {
    const now = Date.now();
    const takenKeys = [];
    const busy = new Set();
    for (const other of Object.values(db.students)) {
      if (other === s) continue;
      for (const b of other.bookings) {
        if (!isUpcoming(b)) continue;
        if (b.type !== 'parking') takenKeys.push(b.key);
        else if (toDate(b.date, b.time).getTime() <= now) busy.add(Number(b.ref));
      }
    }
    for (const g of db.gateLog) if (!g.outAt && g.sid !== s.sid) busy.add(g.spot);
    return {
      profile: { name: s.name, short: s.short, id: s.sid, vehicle: { model: s.model, plate: s.plate } },
      config: { demo: DEMO },
      state: {
        balance: s.balance, tuition: s.tuition, txns: s.txns,
        bookings: s.bookings.map(withPass), takenKeys, busySpots: [...busy]
      }
    };
  }

  const slotFree = (key) => !everyBooking().some((b) => b.key === key && b.status === 'confirmed');

  const myBooking = (s, id) => {
    const b = s.bookings.find((x) => x.id === id);
    need(b, 'الحجز غير موجود.', 404);
    return b;
  };

  const ACTIONS = {
    'book-tutoring'(s, body) {
      const tutor = D.tutors.find((t) => t.id === body.ref);
      need(tutor, 'المدرّس غير موجود.');
      const { date, time } = body;
      need(tutor.slots.some((x) => x.time === time && nextSlotDate(x.dow, x.time) === date), 'الموعد غير متاح.');
      const hours = Number(body.hours);
      need([1, 2, 3].includes(hours), 'مدة الحصة غير صحيحة.');
      const key = `tutoring:${tutor.id}:${date}:${time}`;
      need(slotFree(key), 'هذا الموعد حُجز للتو. اختر موعداً آخر.', 409);
      const cost = hours * D.hourRate;
      need(cost <= s.balance, 'رصيدك الجامعي لا يكفي لهذه المدة. اختر مدة أقصر.');
      addTxn(s, `حصة تقوية ${tutor.code} — ${tutor.name}`, -cost, 'tutoring');
      return {
        id: nextId('BK'), type: 'tutoring', ref: tutor.id, key,
        title: `${tutor.code} — ${tutor.name}`, sub: text(body.note, 200) || tutor.course,
        date, time, duration: hours * 60, location: tutor.location, cost, status: 'confirmed'
      };
    },

    'book-office'(s, body) {
      const f = D.faculty.find((x) => x.id === body.ref);
      need(f, 'الجهة غير موجودة.');
      const { date, time } = body;
      need(f.slots.some((x) => x.time === time && nextSlotDate(x.dow, x.time) === date), 'الموعد غير متاح.');
      const duration = Number(body.duration);
      need([15, 30].includes(duration), 'مدة اللقاء غير صحيحة.');
      const topic = text(body.topic, 120);
      need(topic, 'اكتب موضوع اللقاء.');
      const key = `office:${f.id}:${date}:${time}`;
      need(slotFree(key), 'هذا الموعد حُجز للتو. اختر موعداً آخر.', 409);
      return {
        id: nextId('BK'), type: 'office', ref: f.id, key, title: f.name, sub: topic,
        date, time, duration, location: f.location, cost: 0, status: 'confirmed'
      };
    },

    'book-room'(s, body) {
      const room = D.rooms.find((r) => r.id === body.ref);
      need(room, 'القاعة غير موجودة.');
      const { date, time } = body;
      need(D.roomSlots.includes(time) && isBookableStart(date, time), 'الفترة غير متاحة.');
      const duration = Number(body.duration);
      need([20, 30].includes(duration), 'مدة الحجز غير صحيحة.');
      const purpose = text(body.purpose, 120);
      const team = text(body.team, 120);
      need(purpose, 'اكتب الغرض من الحجز.');
      const key = `room:${room.id}:${date}:${time}`;
      need(slotFree(key), 'هذه الفترة حُجزت للتو. اختر فترة أخرى.', 409);
      return {
        id: nextId('BK'), type: 'room', ref: room.id, key, title: room.name,
        sub: team ? `${purpose} • الفريق: ${team}` : purpose,
        date, time, duration, location: 'كلية الحاسبات وتقنية المعلومات', cost: 0, status: 'confirmed'
      };
    },

    'book-parking'(s, body) {
      const n = Number(body.spot);
      const sector = spotSector(n);
      need(Number.isInteger(n) && sector, 'الموقف غير موجود.');
      need(!sector.facultyOnly && !P.occupied.includes(n), 'هذا الموقف غير متاح للحجز.');
      const { date, time } = body;
      need(parkingHours().includes(time) && isBookableStart(date, time, parkingGrace()), 'وقت البداية غير متاح.');
      const lectures = Number(body.lectures);
      need([1, 2, 3, 4].includes(lectures), 'عدد المحاضرات غير صحيح.');
      const duration = lectures * P.lectureMinutes;
      const start = toDate(date, time).getTime();
      const end = start + duration * 60000;
      const clash = everyBooking().some((b) => b.type === 'parking' && b.status === 'confirmed' && Number(b.ref) === n &&
        toDate(b.date, b.time).getTime() < end && bookingEnd(b) > start);
      need(!clash, 'الموقف محجوز في هذا الوقت. اختر وقتاً أو موقفاً آخر.', 409);
      const cost = parkingCost(lectures, P.flex.includes(n));
      need(cost <= s.balance, 'رصيدك الجامعي لا يكفي لهذه المدة.');
      const title = `موقف #${pad(n)} — قطاع ${sector.id}`;
      if (cost) addTxn(s, `حجز ${title}`, -cost, 'parking');
      return {
        id: nextId('BK'), type: 'parking', ref: String(n), key: `parking:${n}:${date}:${time}`,
        title, sub: s.model ? `${s.model} • ${s.plate}` : s.plate, plate: s.plate,
        date, time, duration, location: `قطاع ${sector.id} — ${sector.name}`, cost, status: 'confirmed'
      };
    },

    cancel(s, body) {
      const b = myBooking(s, body.id);
      need(isUpcoming(b) && !b.endsAt, 'لا يمكن إلغاء هذا الحجز.');
      need(!openEntry(b.id), 'مركبتك داخل الحرم بهذا الحجز. سجّل الخروج عند البوابة أولاً.');
      need(!db.gateLog.some((g) => g.bookingId === b.id), 'استُخدم هذا الحجز عند البوابة، فلا يمكن إلغاؤه واسترداد مبلغه.');
      b.status = 'cancelled';
      if (b.cost) addTxn(s, `استرداد — ${b.title}`, b.cost, 'refund');
      if (b.shared) addTxn(s, `استرجاع مكافأة التبادل الذكي — ${b.title}`, -P.flexReward, 'flex');
      return b;
    },

    'share-spot'(s, body) {
      const b = myBooking(s, body.id);
      need(b.type === 'parking' && isUpcoming(b) && !b.shared, 'لا يمكن عرض هذا الموقف للتبادل.');
      b.shared = true;
      addTxn(s, `مكافأة التبادل الذكي — ${b.title}`, P.flexReward, 'flex');
      return b;
    },

    'end-session'(s, body) {
      const b = myBooking(s, body.id);
      need(b.type === 'room' && b.endsAt && b.endsAt > Date.now(), 'لا توجد جلسة جارية.');
      b.endsAt = Date.now();
      return b;
    },

    'pay-tuition'(s, body) {
      const amount = round2(Number(body.amount));
      const max = Math.min(s.balance, s.tuition.total - s.tuition.paid);
      need(amount > 0, 'أدخل مبلغاً أكبر من صفر.');
      need(amount <= max, 'المبلغ يتجاوز الحد الأقصى المتاح.');
      s.tuition.paid = round2(s.tuition.paid + amount);
      return addTxn(s, 'سداد رسوم دراسية من رصيد التدريس', -amount, 'tuition');
    },

    'update-profile'(s, body) {
      const name = cleanName(body.name);
      const plate = normalizePlate(body.plate);
      need(name.length >= 3, 'اكتب اسمك الكامل.');
      need(plate, 'رقم اللوحة غير صحيح. اكتب ثلاثة أحرف وحتى أربعة أرقام، مثل: ب ط ك 1234.');
      need(!Object.values(db.students).some((x) => x !== s && x.plate === plate), 'هذه اللوحة مسجّلة لحساب آخر.', 409);
      s.name = name;
      s.short = name.split(' ')[0];
      s.plate = plate;
      s.model = text(body.model, 40);
      // Upcoming passes follow the new vehicle; a car already inside keeps the plate it entered with.
      for (const b of s.bookings) {
        if (b.type !== 'parking' || !isUpcoming(b) || openEntry(b.id)) continue;
        b.plate = plate;
        b.sub = s.model ? `${s.model} • ${plate}` : plate;
      }
      return null;
    },

    // Demo helper: restore this student's starting data.
    reset(s) {
      need(!s.bookings.some((b) => openEntry(b.id)), 'مركبتك داخل الحرم. سجّل الخروج عند البوابة أولاً.');
      seedStudent(s);
      return null;
    }
  };

  const BOOKING_ACTIONS = ['book-tutoring', 'book-office', 'book-room', 'book-parking'];

  /* --------------------------------------------------------------------- gate */

  // One extra lecture price per started lecture period after the paid time ends.
  function overtime(end, at) {
    const periods = at > end ? Math.ceil((at - end) / LECTURE_MS) : 0;
    return { periods, cost: round2(periods * P.lecturePrice) };
  }

  function findParking(id) {
    for (const s of Object.values(db.students)) {
      const b = s.bookings.find((x) => x.id === id && x.type === 'parking');
      if (b) return { s, b };
    }
    throw new Fail(404, 'لا يوجد حجز موقف بهذا الرقم.');
  }

  function lookupCode(code) {
    const raw = text(code, 200);
    if (/^BK-\d+$/i.test(raw)) return findParking(raw.toUpperCase());
    const [prefix, id, sig] = raw.split('|');
    need(prefix === 'FBSU-P2' && id && sig, 'هذا ليس باركود تصريح موقف صادراً من النظام.');
    need(sig === sign(id), 'باركود غير صحيح أو مزوّر.');
    return findParking(id);
  }

  function gateInfo({ s, b }) {
    const now = Date.now();
    const entry = openEntry(b.id);
    let status;
    if (entry) status = { kind: 'inside', inAt: entry.inAt, ot: overtime(entry.paidUntil, now) };
    else if (b.status === 'cancelled') status = { kind: 'cancelled' };
    else if (now >= bookingEnd(b)) status = { kind: 'expired' };
    // Entry opens shortly before the booked start, so time before it cannot be parked for free.
    else if (now < toDate(b.date, b.time).getTime() - EARLY_ENTRY_MS) {
      status = { kind: 'early', opensAt: toDate(b.date, b.time).getTime() - EARLY_ENTRY_MS };
    }
    else status = { kind: 'ok' };
    return {
      pass: { id: b.id, spot: Number(b.ref), date: b.date, time: b.time, duration: b.duration,
        sid: s.sid, name: s.name, plate: b.plate || s.plate },
      status
    };
  }

  const gateLog = () => [...db.gateLog].sort((a, b) => b.inAt - a.inAt).slice(0, 500);

  /* ----------------------------------------------------------- auth & routing */

  // Sessions are stored in the database (so reopening the page keeps the user signed in),
  // keyed by a hash of the token.
  const tokenKey = (token) => digest(`session:${token}`);
  const bearer = (req) => (req.headers.authorization || '').replace(/^Bearer /, '');
  const failures = new Map(); // ip → { n, until }

  function throttle(ip) {
    const f = failures.get(ip);
    if (f && f.until > Date.now()) throw new Fail(429, 'محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.');
  }

  function noteFailure(ip) {
    const f = failures.get(ip) || { n: 0, until: 0 };
    f.n += 1;
    if (f.n >= 8) { f.n = 0; f.until = Date.now() + 60000; }
    failures.set(ip, f);
  }

  function loginFailed(ip) {
    noteFailure(ip);
    throw new Fail(401, 'بيانات الدخول غير صحيحة.');
  }

  function openSession(role, id) {
    const now = Date.now();
    for (const [key, session] of Object.entries(db.sessions)) if (session.exp < now) delete db.sessions[key];
    const token = randomHex(32);
    db.sessions[tokenKey(token)] = { role, id, exp: now + SESSION_MS };
    saveDb();
    return token;
  }

  function auth(req, roles) {
    const key = tokenKey(bearer(req));
    const session = has(db.sessions, key) ? db.sessions[key] : null;
    if (!session || session.exp < Date.now()) {
      if (session) { delete db.sessions[key]; saveDb(); }
      throw new Fail(401, 'انتهت الجلسة.');
    }
    need(roles.includes(session.role), 'غير مصرح.', 403);
    return session;
  }

  const dropSessions = (username, exceptKey) => {
    for (const [key, session] of Object.entries(db.sessions)) {
      if (session.id === username && key !== exceptKey) delete db.sessions[key];
    }
  };

  // The wallet account behind a student or admin session.
  const student = (req) => {
    const session = auth(req, ['student', 'admin']);
    need(has(db.students, session.id), 'انتهت الجلسة.', 401);
    return db.students[session.id];
  };

  // Whoever is working the gate: a guard, or the admin.
  const guardOf = (req) => {
    const session = auth(req, ['guard', 'admin']);
    const who = session.role === 'admin'
      ? (has(db.students, session.id) ? db.students[session.id] : null)
      : db.guards.find((g) => g.username === session.id);
    need(who, 'انتهت الجلسة.', 401);
    return who;
  };

  // Everything the signed-in account is allowed to see, in one answer.
  function sessionView(role, username) {
    const wallet = role !== 'guard';
    const who = wallet
      ? (has(db.students, username) ? db.students[username] : null)
      : db.guards.find((g) => g.username === username);
    need(who, 'انتهت الجلسة.', 401);
    return {
      role, username, name: who.name, config: { demo: DEMO },
      ...(wallet ? stateFor(who) : {}),
      ...(role !== 'student' ? { gateLog: gateLog() } : {}),
      ...(role === 'admin' ? { users: userList() } : {})
    };
  }

  const ROUTES = {
    // One sign-in for every role. Same answer for an unknown user and a wrong password.
    'POST /api/login'(req, body, ip) {
      throttle(ip);
      const username = text(body.username, 20).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const s = has(db.students, username) ? db.students[username] : null;
      const guard = s ? null : db.guards.find((g) => g.username === username);
      const record = s ? s.auth : guard;
      if (!record) hashPassword(password, 'unknown-user'); // spend the same time as a real check
      if (!record || !checkPassword(password, record)) loginFailed(ip);
      failures.delete(ip); // a correct sign-in starts the wrong-password count again
      const role = s ? roleOf(s) : 'guard';
      return { token: openSession(role, username), ...sessionView(role, username) };
    },

    'POST /api/logout'(req) {
      const key = tokenKey(bearer(req));
      if (has(db.sessions, key)) { delete db.sessions[key]; saveDb(); }
      return {};
    },

    'GET /api/me'(req) {
      const session = auth(req, ROLES);
      return sessionView(session.role, session.id);
    },

    'POST /api/password'(req, body, ip) {
      throttle(ip);
      const s = student(req);
      const next = typeof body.next === 'string' ? body.next : '';
      need(next.length >= 6 && next.length <= 100, 'كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف.');
      if (!checkPassword(typeof body.current === 'string' ? body.current : '', s.auth)) {
        noteFailure(ip);
        throw new Fail(400, 'كلمة المرور الحالية غير صحيحة.');
      }
      s.auth = hashPassword(next);
      dropSessions(s.sid, tokenKey(bearer(req))); // signed out everywhere else
      saveDb();
      return {};
    },

    /* Admin: manage users */

    'POST /api/admin/users'(req, body) {
      auth(req, ['admin']);
      createUser(body);
      saveDb();
      return { users: userList() };
    },

    // Sets a new password for someone who forgot theirs, and signs them out.
    'POST /api/admin/users/password'(req, body) {
      auth(req, ['admin']);
      const username = text(body.username, 20).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      need(password.length >= 6 && password.length <= 100, 'كلمة المرور يجب ألا تقل عن 6 أحرف.');
      const s = has(db.students, username) ? db.students[username] : null;
      const guard = s ? null : db.guards.find((g) => g.username === username);
      need(s || guard, 'المستخدم غير موجود.', 404);
      if (s) s.auth = hashPassword(password);
      else Object.assign(guard, hashPassword(password));
      dropSessions(username, tokenKey(bearer(req)));
      saveDb();
      return {};
    },

    'POST /api/admin/users/delete'(req, body) {
      const session = auth(req, ['admin']);
      const username = text(body.username, 20).toLowerCase();
      need(username !== session.id, 'لا يمكنك حذف حسابك وأنت داخل به.');
      if (has(db.students, username)) {
        need(!db.students[username].bookings.some((b) => openEntry(b.id)), 'مركبة هذا المستخدم داخل الحرم. سجّل خروجها أولاً.');
        delete db.students[username];
      } else {
        need(db.guards.some((g) => g.username === username), 'المستخدم غير موجود.', 404);
        db.guards = db.guards.filter((g) => g.username !== username);
      }
      dropSessions(username);
      saveDb();
      return { users: userList() };
    },
    'POST /api/action'(req, body) {
      const s = student(req);
      const run = Object.prototype.hasOwnProperty.call(ACTIONS, body.type) && ACTIONS[body.type];
      need(run, 'إجراء غير معروف.');
      let result = run(s, body);
      if (BOOKING_ACTIONS.includes(body.type)) { s.bookings.push(result); }
      saveDb();
      if (result && result.type) result = withPass(result);
      return { result, ...stateFor(s) };
    },

    'POST /api/gate/lookup'(req, body) { guardOf(req); return gateInfo(lookupCode(body.code)); },

    'POST /api/gate/in'(req, body) {
      const guard = guardOf(req);
      const found = findParking(text(body.bookingId, 20));
      const info = gateInfo(found);
      need(info.status.kind === 'ok', 'لا يُسمح بالدخول بهذا التصريح.', 409);
      db.gateLog.push({
        id: nextId('GT'), bookingId: found.b.id, spot: info.pass.spot, sid: found.s.sid, name: found.s.name,
        plate: info.pass.plate, paidUntil: bookingEnd(found.b), inAt: Date.now(), outAt: null,
        guardIn: guard.name, guardOut: null, extra: 0
      });
      saveDb();
      return { info: gateInfo(found), gateLog: gateLog() };
    },

    'POST /api/gate/out'(req, body) {
      const guard = guardOf(req);
      const found = findParking(text(body.bookingId, 20));
      const entry = openEntry(found.b.id);
      need(entry, 'لا يوجد دخول مسجّل لهذا الحجز.', 409);
      const now = Date.now();
      const ot = overtime(entry.paidUntil, now);
      entry.outAt = now;
      entry.guardOut = guard.name;
      entry.extra = ot.cost;
      if (ot.cost) addTxn(found.s, `رسوم تجاوز مدة الموقف (${ot.periods} فترة) — ${found.b.title}`, -ot.cost, 'parking');
      saveDb();
      return { ot, gateLog: gateLog() };
    }
  };

  // The app calls this exactly as it would call an HTTP API: (method, path, body, session token)
  // → { status, data }. Answers are copies, so the app never holds live database objects.
  window.LOCAL_SERVER = function (method, url, body, token) {
    try {
      openDb();
      const key = `${method} ${url}`;
      need(has(ROUTES, key), 'غير موجود.', 404);
      const req = { headers: { authorization: token ? `Bearer ${token}` : '' } };
      const input = body && typeof body === 'object' ? JSON.parse(JSON.stringify(body)) : {};
      return { status: 200, data: JSON.parse(JSON.stringify(ROUTES[key](req, input, 'local'))) };
    } catch (e) {
      if (!(e instanceof Fail)) console.error(e);
      return e instanceof Fail
        ? { status: e.status, data: { error: e.message } }
        : { status: 500, data: { error: 'حدث خطأ غير متوقع.' } };
    }
  };
  window.LOCAL_SERVER.DB_KEY = DB_KEY;
  // The same rules the logic applies, for the screens to quote from instead of re-implementing them.
  window.LOCAL_SERVER.rules = { parkingCost, parkingHours, parkingGrace, nextSlotDate, bookingEnd };

})();
