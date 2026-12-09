package com.example.demo.service;

import com.example.demo.model.*;
import com.example.demo.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class BookingService {

    @Autowired
    private BookingRepository bookingRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private FacilityRepository facilityRepository;
    @Autowired
    private ServiceRepository serviceRepository;
    @Autowired
    private ParkingSpaceRepository parkingSpaceRepository;
    @Autowired
    private WalletService walletService;
    @Autowired
    private TutorRepository tutorRepository;
    @Autowired
    private FacultyMemberRepository facultyMemberRepository;

    private static final double PARKING_RATE = 5.75;
    private static final double PARKING_DAILY_CAP = 15.0;
    private static final double TUTORING_RATE = 70.0;
    private static final double SWAP_REWARD = 17.25;

    public List<Booking> getBookings() {
        return bookingRepository.findAll();
    }

    public Booking getBookingById(Long id) {
        return bookingRepository.findById(id).orElse(null);
    }


    //تجعل الداله تنفذ لكن اذا رمى throw تلغى التغييرات كأن لم يحدث شيء
    @Transactional
    // دالة اضافة حجز, الحجز الذي يضاف هو اي شيء يحجز سوف يضاف تلقائيا الى جدول الحجوزات ويسجل الامر بمواصفاته
    public Booking addBooking(Booking booking) {

        if (booking.getUser() == null) {
            throw new RuntimeException("يجب تحديد المستخدم.");
        }
        // تاخذ userId وتبحث عن باقي المعلومات الي مرتبطه بهذا الرقم مثل الايميل والاسم والى اخره
        User realUser = userRepository.findById(booking.getUser().getUserId()).orElse(null);
        // اذا الرقم غير موجود ترمي المستخدم غير موجود
        if (realUser == null) {
            throw new RuntimeException("المستخدم غير موجود.");
        }
        // وظيفتها تستبدل المستخدم الناقص بالمستخدم الكامل بمعنى تكامل باقي المعلومات الي ما كملها الي دخل الuserId
        booking.setUser(realUser);

        if (booking.getFacility() != null) {
            Facility realFacility = facilityRepository.findById(booking.getFacility().getFacilityId()).orElse(null);

            if (realFacility == null) {
                throw new RuntimeException("القاعة غير موجودة.");
            }
            if (!realFacility.isStatus()) {
                throw new RuntimeException("القاعة غير متاحة حالياً.");
            }
            if (booking.getDate() == null || booking.getTimeSlot() == null || booking.getDurationInMinutes() == null) {
                throw new RuntimeException("يجب تحديد التاريخ ووقت البداية والمدة.");
            }
            if (booking.getDurationInMinutes() != 20 && booking.getDurationInMinutes() != 30) {
                throw new RuntimeException("مدة حجز القاعة 20 أو 30 دقيقة فقط.");
            }

            LocalTime newStart = LocalTime.parse(booking.getTimeSlot());
            LocalTime newEnd = newStart.plusMinutes(booking.getDurationInMinutes());

            List<Booking> existingBookings = bookingRepository.findByFacility_FacilityIdAndDateAndStatus(
                    realFacility.getFacilityId(), booking.getDate(), true);

            for (Booking oldBooking : existingBookings) {
                LocalTime oldStart = LocalTime.parse(oldBooking.getTimeSlot());
                LocalTime oldEnd = oldStart.plusMinutes(oldBooking.getDurationInMinutes());

                // هذا السطر يحدد اذا كان هناك تعارض في وقت الحجز او تداخل :الجديد يبدأ قبل نهاية القديم، وينتهي بعد بدايته
                if (newEnd.isAfter(oldStart) && newStart.isBefore(oldEnd)) {
                    throw new RuntimeException("القاعة محجوزة في هذا الوقت.");
                }
            }

            booking.setFacility(realFacility);
            booking.setCost(0.0);
        }
        if (booking.getTutor() != null) {
            Tutor realTutor = tutorRepository.findById(booking.getTutor().getTutorId()).orElse(null);

            if (realTutor == null) {
                throw new RuntimeException("المدرّس غير موجود.");
            }
            if (!realTutor.getStatus()) {
                throw new RuntimeException("المدرّس لا يستقبل حجوزات حالياً.");
            }
            if (realTutor.getUser().getUserId().equals(realUser.getUserId())) {
                throw new RuntimeException("لا يمكنك حجز حصة عند نفسك.");
            }
            if (booking.getDate() == null || booking.getTimeSlot() == null || booking.getDurationInMinutes() == null) {
                throw new RuntimeException("يجب تحديد التاريخ ووقت البداية والمدة.");
            }
            int minutes = booking.getDurationInMinutes();
            if (minutes != 60 && minutes != 120 && minutes != 180) {
                throw new RuntimeException("مدة الحصة ساعة أو ساعتان أو 3 ساعات فقط.");
            }

            //فحص التعارض
            LocalTime newStart = LocalTime.parse(booking.getTimeSlot());
            LocalTime newEnd = newStart.plusMinutes(minutes);
            List<Booking> tutorBookings = bookingRepository.findByTutor_TutorIdAndDateAndStatus(
                    realTutor.getTutorId(), booking.getDate(), true);
            for (Booking oldBooking : tutorBookings) {
                LocalTime oldStart = LocalTime.parse(oldBooking.getTimeSlot());
                LocalTime oldEnd = oldStart.plusMinutes(oldBooking.getDurationInMinutes());
                if (newEnd.isAfter(oldStart) && newStart.isBefore(oldEnd)) {
                    throw new RuntimeException("المدرّس لديه حصة في هذا الوقت.");
                }
            }

            // التكلفة يحسبها السيرفر
            double cost = (minutes / 60.0) * TUTORING_RATE;
            booking.setCost(cost);

            // نقل المال: من الطالب إلى المدرّس
            boolean isPaid = walletService.deductBalance(realUser.getUserId(), cost);
            if (!isPaid) {
                throw new RuntimeException("رصيدك الجامعي لا يكفي لإتمام هذا الحجز.");
            }
            boolean isCredited = walletService.creditTutorEarnings(realTutor.getUser().getUserId(), cost);
            if (!isCredited) {
                throw new RuntimeException("تعذّر تحويل المبلغ للمدرّس.");   // @Transactional تلغي الخصم أعلاه
            }

            booking.setTutor(realTutor);
        }

        if (booking.getFacultyMember() != null) {
            FacultyMember realMember = facultyMemberRepository.findById(booking.getFacultyMember().getFacultyMemberId()).orElse(null);

            if (realMember == null) {
                throw new RuntimeException("عضو هيئة التدريس غير موجود.");
            }
            if (!realMember.getStatus()) {
                throw new RuntimeException("عضو هيئة التدريس لا يستقبل مواعيد حالياً.");
            }
            if (realMember.getUser().getUserId().equals(realUser.getUserId())) {
                throw new RuntimeException("لا يمكنك حجز موعد مع نفسك.");
            }
            if (booking.getDate() == null || booking.getTimeSlot() == null || booking.getDurationInMinutes() == null) {
                throw new RuntimeException("يجب تحديد التاريخ ووقت البداية والمدة.");
            }
            if (booking.getDurationInMinutes() != 15 && booking.getDurationInMinutes() != 30) {
                throw new RuntimeException("مدة الموعد 15 أو 30 دقيقة فقط.");
            }
            if (booking.getNote() == null || booking.getNote().isBlank()) {
                throw new RuntimeException("اكتب موضوع اللقاء.");
            }

            //فحص التعارض
            LocalTime newStart = LocalTime.parse(booking.getTimeSlot());
            LocalTime newEnd = newStart.plusMinutes(booking.getDurationInMinutes());
            List<Booking> memberBookings = bookingRepository.findByFacultyMember_FacultyMemberIdAndDateAndStatus(
                    realMember.getFacultyMemberId(), booking.getDate(), true);
            for (Booking oldBooking : memberBookings) {
                LocalTime oldStart = LocalTime.parse(oldBooking.getTimeSlot());
                LocalTime oldEnd = oldStart.plusMinutes(oldBooking.getDurationInMinutes());
                if (newEnd.isAfter(oldStart) && newStart.isBefore(oldEnd)) {
                    throw new RuntimeException("عضو هيئة التدريس لديه موعد في هذا الوقت.");
                }
            }

            booking.setFacultyMember(realMember);
            booking.setCost(0.0);   // الساعات المكتبية مجانية
        }

        if (booking.getService() != null) {
            com.example.demo.model.Service realService = serviceRepository.findById(booking.getService().getServiceId()).orElse(null);
            booking.setService(realService);
        }

        if (booking.getParkingSpace() != null) {
            ParkingSpace realSpace = parkingSpaceRepository.findById(booking.getParkingSpace().getSpaceId()).orElse(null);

            if (realSpace == null) {
                throw new RuntimeException("الموقف غير موجود.");
            }

            // مواقف أعضاء هيئة التدريس
            if ("FACULTY".equals(realSpace.getParkingLot().getType())
                    && realUser.getRole() != Role.Instructor
                    && realUser.getRole() != Role.Admin) {
                throw new RuntimeException("هذا الموقف مخصص لأعضاء هيئة التدريس.");
            }

            if (booking.getDate() == null || booking.getDurationInMinutes() == null || booking.getDurationInMinutes() <= 0) {
                throw new RuntimeException("يجب تحديد تاريخ الحجز ومدته.");
            }
            if ("MAINTENANCE".equals(realSpace.getStatus())) {
                throw new RuntimeException("الموقف في وضع الصيانة.");
            }

            // هل الموقف متاح؟ أو معروض للتبادل؟
            List<Booking> spaceBookings = bookingRepository.findByParkingSpace_SpaceIdAndDateAndStatus(
                    realSpace.getSpaceId(), booking.getDate(), true);

            boolean isSwap = false;
            if (!spaceBookings.isEmpty()) {
                Booking ownerBooking = spaceBookings.get(0);
                // الموقف المحجوز ما ينحجز مره ثانيه الا في حاله وحده: عليه حجز واحد بس وصاحبه عارضه للتبادل
                // اذا عليه حجزين معناها احد حجزه بالتبادل قبل، فيرفض
                boolean canSwap = spaceBookings.size() == 1
                        && Boolean.TRUE.equals(ownerBooking.getShared());
                if (!canSwap) {
                    throw new RuntimeException("الموقف محجوز.");
                }
                if (ownerBooking.getUser().getUserId().equals(realUser.getUserId())) {
                    throw new RuntimeException("هذا موقفك المعروض للتبادل.");
                }
                isSwap = true;
            }

            // التكلفة: مواقف التبادل عليها خصم ساعة
            double cost = calculateParkingCost(booking.getDurationInMinutes());
            if (isSwap) {
                cost = Math.round(Math.max(0, cost - PARKING_RATE) * 100.0) / 100.0;
            }

            // التكلفة يحسبها السيرفر بنفسه ولا ياخذها من الطلب، عشان ما يقدر الطالب يرسل cost: 0 ويحجز ببلاش
            booking.setCost(cost);
            booking.setFromSwap(isSwap);
            booking.setShared(false);

            if (cost > 0) {
                boolean isPaid = walletService.deductBalance(realUser.getUserId(), cost);
                if (!isPaid) {
                    throw new RuntimeException("رصيدك الجامعي لا يكفي لإتمام هذا الحجز.");
                }
            }

            booking.setParkingSpace(realSpace);
            String generatedBarcode = UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            booking.setBarcode(generatedBarcode);
        }

        booking.setScannedBySecurity(false);

        if (booking.getStatus() == null) {
            booking.setStatus(true);
        }

        return bookingRepository.save(booking);
    }

    // تحسب سعر الموقف: 5.75 للساعة، والجزء من الساعة ينحسب بنسبته، واذا تعدى 15 ريال ياخذ 15 بس (السقف اليومي)
    public double calculateParkingCost(Integer durationInMinuites) {
        double hours = durationInMinuites / 60.0;
        double cost = hours * PARKING_RATE;
        if (cost > PARKING_DAILY_CAP) {
            return PARKING_DAILY_CAP;
        }
        return Math.round(cost * 100.0) / 100.0;
    }

    public List<Booking> getUserBookings(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new RuntimeException("غير موجود");
        } else {
            return bookingRepository.findByUser_UserId(userId);
        }
    }

    @Transactional
    public Booking cancelBooking(Long bookingId, Long userId) {
        Optional<Booking> optionalBooking = bookingRepository.findById(bookingId);
        if (optionalBooking.isEmpty()) {
            throw new RuntimeException("الحجز غير موجود");
        }
        Booking booking = optionalBooking.get();

        // يلغي الحجز صاحبه، او الدكتور اذا كان الموعد عنده في الساعات المكتبيه
        boolean isOwner = booking.getUser().getUserId().equals(userId);
        boolean isFacultyOfBooking = booking.getFacultyMember() != null
                && booking.getFacultyMember().getUser().getUserId().equals(userId);

        // نتاكد ان الحجز يخصه قبل اي فحص ثاني، عشان ما يعرف حالة حجوزات غيره من رسايل الخطأ
        if (!isOwner && !isFacultyOfBooking) {
            throw new RuntimeException("لا يمكنك الغاء حجز غيرك");
        }
        if (booking.isStatus().equals(false)) {
            throw new RuntimeException("الحجز ملغى");
        }
        if (booking.getDate() != null && booking.getDate().isBefore(LocalDate.now())) {
            throw new RuntimeException("لا يمكن إلغاء حجز منتهٍ.");
        }

        if (Boolean.TRUE.equals(booking.isScannedBySecurity())) {
            throw new RuntimeException("استُخدم هذا الحجز عند البوابة، فلا يمكن إلغاؤه واسترداد مبلغه.");
        }

        // الحجز المعروض للتبادل ما ينلغى، لانه لو انلغى ياخذ المكافأة ويسترد فلوسه بعد، ويربح ببلاش
        if (Boolean.TRUE.equals(booking.getShared())) {
            throw new RuntimeException("لا يمكن إلغاء حجز معروض للتبادل.");
        }

        // الاسترداد بس للحجوزات الي فيها دفع، القاعات والساعات المكتبيه مجانيه فما فيها شي يسترد
        if (booking.getCost() != null && booking.getCost() > 0) {
            // المبلغ يرجع لصاحب الحجز دايماً، مو للي ضغط الغاء
            Long ownerId = booking.getUser().getUserId();
            boolean isRefunded = walletService.refundBalance(ownerId, booking.getCost());
            if (!isRefunded) {
                throw new RuntimeException("تعذّر استرداد المبلغ.");
            }

            // اذا كانت حصة تدريس نسحب المبلغ من المدرس بعد، واذا رصيده ما يكفي ترمي throw وتنلغى كل التغييرات حتى استرداد الطالب
            if (booking.getTutor() != null) {
                boolean isReversed = walletService.reverseTutorEarnings(
                        booking.getTutor().getUser().getUserId(), booking.getCost());
                if (!isReversed) {
                    throw new RuntimeException("تعذّر إلغاء الحصة: رصيد المدرّس لا يكفي لإرجاع المبلغ. تواصل مع الإدارة.");
                }
            }

        }
        booking.setStatus(false);
        return bookingRepository.save(booking);
    }


    @Transactional
    public Booking shareBooking(Long bookingId, Long userId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new RuntimeException("الحجز غير موجود."));

        if (!booking.getUser().getUserId().equals(userId)) {
            throw new RuntimeException("لا يمكنك عرض حجز غيرك.");
        }
        if (booking.getParkingSpace() == null) {
            throw new RuntimeException("التبادل متاح لحجوزات المواقف فقط.");
        }
        if (!Boolean.TRUE.equals(booking.getStatus())) {
            throw new RuntimeException("الحجز ملغى.");
        }
        if (booking.getDate().isBefore(LocalDate.now())) {
            throw new RuntimeException("لا يمكن عرض حجز منتهٍ.");
        }
        if (Boolean.TRUE.equals(booking.getShared())) {
            throw new RuntimeException("الموقف معروض للتبادل مسبقاً.");
        }
        if (Boolean.TRUE.equals(booking.getFromSwap())) {
            throw new RuntimeException("لا يمكن إعادة عرض موقف حجزته بالتبادل.");
        }

        // المكافأة ما تكون اكثر من الي دفعه الطالب، عشان ما يحجز ساعه بـ 5.75 ويعرضها وياخذ 17.25
        double reward = Math.min(SWAP_REWARD, booking.getCost());
        if (reward > 0) {
            boolean isRewarded = walletService.rewardSmartSwap(userId, reward);
            if (!isRewarded) {
                throw new RuntimeException("تعذّر إضافة المكافأة.");
            }
        }

        booking.setShared(true);
        return bookingRepository.save(booking);
    }

}

