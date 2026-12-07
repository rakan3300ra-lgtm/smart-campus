// Service catalogue for the Student Service System: tutors, rooms, parking sectors and prices.
// Accounts, bookings and the wallet are handled by js/local-server.js.
// dow: 0 = الأحد ... 4 = الخميس (JS Date.getDay()).
window.SSS_DATA = {
  student: {
    name: 'إياد الحربي',
    short: 'إياد',
    id: '441002187',
    college: 'كلية الحاسبات وتقنية المعلومات',
    term: 'الفصل الدراسي الأول 1448 هـ',
    tutorCourse: 'MATH 101',
    tutorHours: 32
  },

  hourRate: 70,

  tutors: [
    {
      id: 'rakan', name: 'راكان المطيري', short: 'راكان', accent: 'gold',
      code: 'CS 102', course: 'البرمجة وتطوير الويب', gpa: '4.90',
      desc: 'شرح مفاهيم Object-Oriented Programming والتعامل مع الخوارزميات وتطبيق عملي لمشاريع الفصل.',
      location: 'معمل البرمجيات C-104',
      slots: [{ dow: 0, time: '13:00' }, { dow: 2, time: '12:00' }, { dow: 3, time: '13:00' }]
    },
    {
      id: 'abdulaziz', name: 'عبد العزيز السالم', short: 'عزيز', accent: 'teal',
      code: 'SWE 201', course: 'هندسة البرمجيات', gpa: '4.86',
      desc: 'مراجعة مخططات UML وتحليل المتطلبات، مع حل واجبات Classwork ونماذج اختبارات سابقة.',
      location: 'قاعة العمل الجماعي Pod B-04',
      slots: [{ dow: 1, time: '10:00' }, { dow: 3, time: '11:00' }]
    },
    {
      id: 'sara', name: 'سارة العتيبي', short: 'سارة', accent: 'blue',
      code: 'PHYS 101', course: 'الفيزياء العامة', gpa: '4.92',
      desc: 'تبسيط قوانين الحركة والكهرباء مع تدريب مكثف على مسائل الميدتيرم خطوة بخطوة.',
      location: 'معمل حاسب 2 - كلية الهندسة',
      slots: [{ dow: 0, time: '11:00' }, { dow: 2, time: '10:00' }, { dow: 4, time: '09:30' }]
    },
    {
      id: 'noura', name: 'نورة البلوي', short: 'نورة', accent: 'purple',
      code: 'ENG 101', course: 'اللغة الإنجليزية الأكاديمية', gpa: '4.95',
      desc: 'تدريب على الكتابة الأكاديمية والعروض التقديمية ومراجعة قواعد اللغة لطلاب السنة التحضيرية.',
      location: 'مركز مصادر التعلم - قاعة 3',
      slots: [{ dow: 1, time: '12:30' }, { dow: 4, time: '11:00' }]
    }
  ],

  faculty: [
    {
      id: 'raghad', name: 'د. رغد النفيعي', initials: 'ر.ن', accent: 'teal',
      role: 'رئيسة قسم كلية الحاسبات وتقنية المعلومات',
      desc: 'ساعات مكتبية مخصصة لمناقشة مشاريع التخرج، ومقرر التصميم المنطقي (Logic Design)، والإرشاد الأكاديمي.',
      location: 'مبنى كلية الحاسب - مكتب C-105',
      slots: [{ dow: 0, time: '10:00' }, { dow: 2, time: '11:00' }]
    },
    {
      id: 'mezher', name: 'د. محمد مزهر', initials: 'م.م', accent: 'gold',
      role: 'عميد كلية الحاسب الآلي وتقنية المعلومات',
      desc: 'لقاءات واستشارات عمادة الكلية لمناقشة مقترحات المشاريع البحثية والاعتماد الأكاديمي للطلاب.',
      location: 'مبنى الإدارة - جناح العميد C-201',
      slots: [{ dow: 1, time: '11:00' }, { dow: 3, time: '13:00' }]
    },
    {
      id: 'advising', name: 'مكتب الإرشاد الأكاديمي', initials: 'إ.أ', accent: 'blue',
      role: 'وحدة الإرشاد - عمادة شؤون الطلاب',
      desc: 'مراجعة الخطة الدراسية، الحذف والإضافة، ومتابعة المعدل التراكمي والإنذارات الأكاديمية.',
      location: 'مبنى شؤون الطلاب - مكتب A-012',
      slots: [{ dow: 0, time: '09:00' }, { dow: 2, time: '09:00' }, { dow: 4, time: '10:00' }]
    },
    {
      id: 'registrar', name: 'عمادة القبول والتسجيل', initials: 'ق.ت', accent: 'purple',
      role: 'الشؤون المالية والتسجيل',
      desc: 'استفسارات الرسوم الدراسية والأقساط، إفادات القيد، ومعادلة المقررات.',
      location: 'مبنى الإدارة - الدور الأرضي G-04',
      slots: [{ dow: 1, time: '09:30' }, { dow: 3, time: '10:30' }]
    }
  ],

  rooms: [
    {
      id: 'lab01', name: 'معمل الابتكار والبرمجة LAB-01', type: 'lab', capacity: 6,
      desc: 'معمل مجهّز بمحطات عمل للبرمجة وإنجاز واجبات المقررات العملية ضمن فترات محددة بدقة.',
      features: ['6 محطات عمل', 'شاشة عرض', 'قفل باب آلي']
    },
    {
      id: 'podb04', name: 'قاعة العمل الجماعي Pod B-04', type: 'pod', capacity: 5,
      desc: 'مجهزة بشاشات عرض ذكية، وسبورة بيضاء، واتصال شبكي فائق السرعة لدراسة ومراجعة المقررات.',
      features: ['شاشة ذكية', 'سبورة بيضاء', 'شبكة فائقة السرعة']
    },
    {
      id: 'lab02', name: 'معمل حاسب 2 - كلية الهندسة', type: 'lab', capacity: 8,
      desc: 'معمل حاسب عام لحل التكاليف الدراسية المشتركة والعمل على مشاريع الفصل.',
      features: ['8 محطات عمل', 'طابعة', 'برمجيات هندسية']
    },
    {
      id: 'podb02', name: 'قاعة الاستذكار Pod B-02', type: 'pod', capacity: 4,
      desc: 'قاعة هادئة مخصصة لحل الواجبات والمذاكرة الجماعية بين طلاب الكلية.',
      features: ['عزل صوتي', 'سبورة بيضاء', 'مقابس شحن']
    }
  ],

  // 30 bays: 1–10 sector A, 11–18 B, 19–24 C (faculty only), 25–30 D (EV charging).
  parking: {
    rate: 5.75,
    dailyCap: 15,
    // A booking is sold per lecture slot. Staying past the paid slots charges one more slot per started period.
    lectureMinutes: 90,
    lecturePrice: 8.63,
    flexReward: 17.25,
    vehicle: { model: 'تويوتا كامري 2023', plate: 'ب ط ك 1234' },
    sectors: [
      { id: 'A', name: 'الحاسب والهندسة', from: 1, to: 10 },
      { id: 'B', name: 'إدارة الأعمال والطلاب', from: 11, to: 18 },
      { id: 'C', name: 'كادر التدريس', from: 19, to: 24, facultyOnly: true },
      { id: 'D', name: 'شحن كهربائي EV', from: 25, to: 30 }
    ],
    occupied: [4, 6, 10, 12, 15, 27],
    flex: [8, 14],
    startHours: ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00']
  },

  roomSlots: ['09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30']
};
