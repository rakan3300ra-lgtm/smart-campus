package com.example.demo.config;

import com.example.demo.model.*;
import com.example.demo.repository.*;
import com.example.demo.service.TuitionService;
import com.example.demo.service.UserService;
import com.example.demo.service.WalletService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.stream.Collectors;

// هذا الملف يشتغل مره وحده كل ما يشتغل السيرفر، ويضيف البيانات التجريبيه الي تحتاجها الواجهه
// (الحسابات، المدرسين، الدكاتره، القاعات، المواقف) بنفس الاسماء الموجوده في data.js عشان الواجهه تلقاها
// قبل ما يضيف اي شي يتاكد انه مو موجود، فلو شغلنا السيرفر عشر مرات ما يتكرر شي
@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final UserService userService;
    private final WalletService walletService;
    private final TuitionService tuitionService;
    private final FacilityRepository facilityRepository;
    private final ParkingLotRepository parkingLotRepository;
    private final ParkingSpaceRepository parkingSpaceRepository;
    private final TutorRepository tutorRepository;
    private final FacultyMemberRepository facultyMemberRepository;

    public DataSeeder(UserRepository userRepository, UserService userService, WalletService walletService,
                      TuitionService tuitionService, FacilityRepository facilityRepository,
                      ParkingLotRepository parkingLotRepository, ParkingSpaceRepository parkingSpaceRepository,
                      TutorRepository tutorRepository, FacultyMemberRepository facultyMemberRepository) {
        this.userRepository = userRepository;
        this.userService = userService;
        this.walletService = walletService;
        this.tuitionService = tuitionService;
        this.facilityRepository = facilityRepository;
        this.parkingLotRepository = parkingLotRepository;
        this.parkingSpaceRepository = parkingSpaceRepository;
        this.tutorRepository = tutorRepository;
        this.facultyMemberRepository = facultyMemberRepository;
    }

    @Override
    public void run(String... args) {
        // الحسابات الثلاثه الي في accounts.txt، اسم المستخدم في الواجهه هو الرقم الجامعي عندنا
        User admin = addUser("admin", "مدير النظام", "Admin@1448", Role.Admin, 720.0);
        User student = addUser("student", "إياد الحربي", "Student@1448", Role.Student, 720.0);
        addUser("guard", "سالم العنزي", "Guard@1448", Role.SECURITY_GUARD, null);   // الحارس ما له محفظه

        // لوحة الطالب التجريبي (نفس الي في data.js)، تنضاف حتى لو الحساب موجود من قبل وما عنده لوحه
        if (student.getPlate() == null || student.getPlate().isBlank()) {
            student.setPlate("ب ط ك 1234");
            student.setCarModel("تويوتا كامري 2023");
            userRepository.save(student);
        }

        addTuition(admin);
        addTuition(student);

        // المدرسين طلاب، ولازم يكون لهم محفظه (رصيدها صفر) عشان تنضاف لهم ارباح الحصص
        addTutor("rakan", "راكان المطيري", "CS 102", "البرمجة وتطوير الويب", 4.90,
                "شرح مفاهيم Object-Oriented Programming والتعامل مع الخوارزميات وتطبيق عملي لمشاريع الفصل.",
                "معمل البرمجيات C-104");
        addTutor("abdulaziz", "عبد العزيز السالم", "SWE 201", "هندسة البرمجيات", 4.86,
                "مراجعة مخططات UML وتحليل المتطلبات، مع حل واجبات Classwork ونماذج اختبارات سابقة.",
                "قاعة العمل الجماعي Pod B-04");
        addTutor("sara", "سارة العتيبي", "PHYS 101", "الفيزياء العامة", 4.92,
                "تبسيط قوانين الحركة والكهرباء مع تدريب مكثف على مسائل الميدتيرم خطوة بخطوة.",
                "معمل حاسب 2 - كلية الهندسة");
        addTutor("noura", "نورة البلوي", "ENG 101", "اللغة الإنجليزية الأكاديمية", 4.95,
                "تدريب على الكتابة الأكاديمية والعروض التقديمية ومراجعة قواعد اللغة لطلاب السنة التحضيرية.",
                "مركز مصادر التعلم - قاعة 3");

        // الساعات المكتبيه: الواجهه تدور عليهم بالاسم، فلازم الاسم يطابق data.js حرف بحرف
        addFaculty("raghad", "د. رغد النفيعي", "رئيسة قسم كلية الحاسبات وتقنية المعلومات", "مبنى كلية الحاسب - مكتب C-105");
        addFaculty("mezher", "د. محمد مزهر", "عميد كلية الحاسب الآلي وتقنية المعلومات", "مبنى الإدارة - جناح العميد C-201");
        addFaculty("advising", "مكتب الإرشاد الأكاديمي", "وحدة الإرشاد - عمادة شؤون الطلاب", "مبنى شؤون الطلاب - مكتب A-012");
        addFaculty("registrar", "عمادة القبول والتسجيل", "الشؤون المالية والتسجيل", "مبنى الإدارة - الدور الأرضي G-04");

        addFacility("معمل الابتكار والبرمجة LAB-01", "LAB", 6, "كلية الحاسبات وتقنية المعلومات");
        addFacility("قاعة العمل الجماعي Pod B-04", "POD", 5, "كلية الحاسبات وتقنية المعلومات");
        addFacility("معمل حاسب 2 - كلية الهندسة", "LAB", 8, "كلية الهندسة");
        addFacility("قاعة الاستذكار Pod B-02", "POD", 4, "كلية الحاسبات وتقنية المعلومات");

        // 30 موقف بنفس تقسيم الواجهه، وكود الموقف P-01 الى P-30 والواجهه تاخذ الرقم منه
        addLotWithSpaces("قطاع A — الحاسب والهندسة", "STUDENT", 1, 10);
        addLotWithSpaces("قطاع B — إدارة الأعمال والطلاب", "STUDENT", 11, 18);
        addLotWithSpaces("قطاع C — كادر التدريس", "FACULTY", 19, 24);
        addLotWithSpaces("قطاع D — شحن كهربائي EV", "STUDENT", 25, 30);
    }

    // يضيف المستخدم عن طريق UserService عشان تتشفر كلمة السر بنفس الطريقه، واذا balance مو null يسوي له محفظه
    private User addUser(String universityId, String name, String password, Role role, Double balance) {
        User existing = userRepository.findByUniversityId(universityId).orElse(null);
        if (existing != null) {
            return existing;
        }
        User user = new User();
        user.setUniversityId(universityId);
        user.setName(name);
        user.setPassword(password);
        user.setRole(role);
        User saved = userService.addUser(user);

        if (balance != null) {
            walletService.createWallet(saved.getUserId());
            if (balance > 0) {
                walletService.addBalance(saved.getUserId(), balance);
            }
        }
        return saved;
    }

    private void addTuition(User user) {
        if (tuitionService.getUserTuitions(user.getUserId()).isEmpty()) {
            tuitionService.addTuition(new Tuition(0.0, 5000.0, "الفصل الدراسي الأول 1448 هـ", user));
        }
    }

    private void addTutor(String universityId, String name, String courseCode, String courseName,
                          Double gpa, String description, String location) {
        boolean exists = tutorRepository.findAll().stream()
                .anyMatch(t -> courseCode.equals(t.getCourseCode()));
        if (exists) {
            return;
        }
        User user = addUser(universityId, name, "Tutor@1448", Role.Student, 0.0);

        Tutor tutor = new Tutor();
        tutor.setUser(user);
        tutor.setCourseCode(courseCode);
        tutor.setCourseName(courseName);
        tutor.setGpa(gpa);
        tutor.setDescription(description);
        tutor.setLocation(location);
        tutor.setStatus(true);
        tutorRepository.save(tutor);
    }

    private void addFaculty(String universityId, String name, String title, String location) {
        boolean exists = facultyMemberRepository.findAll().stream()
                .anyMatch(f -> f.getUser() != null && universityId.equals(f.getUser().getUniversityId()));
        if (exists) {
            return;
        }
        User user = addUser(universityId, name, "Faculty@1448", Role.Instructor, null);

        FacultyMember member = new FacultyMember();
        member.setUser(user);
        member.setTitle(title);
        member.setLocation(location);
        member.setStatus(true);
        facultyMemberRepository.save(member);
    }

    private void addFacility(String name, String type, Integer capacity, String location) {
        boolean exists = facilityRepository.findAll().stream()
                .anyMatch(f -> name.equals(f.getName()));
        if (!exists) {
            facilityRepository.save(new Facility(capacity, type, true, location, name));
        }
    }

    private void addLotWithSpaces(String lotName, String type, int from, int to) {
        ParkingLot lot = parkingLotRepository.findAll().stream()
                .filter(l -> lotName.equals(l.getName()))
                .findFirst()
                .orElse(null);
        if (lot == null) {
            lot = parkingLotRepository.save(new ParkingLot(lotName, type, to - from + 1));
        }

        Set<String> codes = parkingSpaceRepository.findAll().stream()
                .map(ParkingSpace::getSpaceCode)
                .collect(Collectors.toSet());
        for (int n = from; n <= to; n++) {
            String code = String.format("P-%02d", n);
            if (!codes.contains(code)) {
                parkingSpaceRepository.save(new ParkingSpace(code, lot));
            }
        }
    }
}
