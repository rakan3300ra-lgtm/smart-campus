package com.example.demo.service;

import com.example.demo.model.Tuition;
import com.example.demo.model.User;
import com.example.demo.repository.TuitionRepository;
import com.example.demo.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class TuitionService {
    private final TuitionRepository tuitionRepository;
    private final UserRepository userRepository;
    private final WalletService walletService;

    public TuitionService(TuitionRepository tuitionRepository, UserRepository userRepository, WalletService walletService) {
        this.tuitionRepository = tuitionRepository;
        this.userRepository = userRepository;
        this.walletService = walletService;
    }

    public Tuition addTuition(Tuition tuition) {

        if (tuition.getUser() == null) {
            throw new RuntimeException("يجب تحديد المستخدم");
        }

        User realUser = userRepository.findById(tuition.getUser().getUserId()).orElse(null);

        if (realUser == null) {

            throw new RuntimeException("المستخدم غير موجود.");
        }

        tuition.setUser(realUser);

        if (tuition.getTerm() == null || tuition.getTerm().isBlank()) {
            throw new RuntimeException("يرجى تحديد الفصل الدراسي");
        }

        if (tuition.getTotalAmount() == null || tuition.getTotalAmount() <= 0) {
            throw new RuntimeException("لا يوجد رسوم حاليا");
        }

        tuition.setPaidAmount(0.0);
        return tuitionRepository.save(tuition);
    }

    public List<Tuition> getUserTuitions(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new RuntimeException("المستخدم غير موجود.");
        }
        return tuitionRepository.findByUser_UserId(userId);
    }

    @Transactional
    public Tuition payTuition(Long tuitionId, Long userId, Double amount) {
        Optional<Tuition> optionalTuition = tuitionRepository.findById(tuitionId);
        if (optionalTuition.isEmpty()) {
            throw new RuntimeException("الرسوم غير موجود");
        }
        Tuition tuition = optionalTuition.get();
        if (!optionalTuition.get().getUser().getUserId().equals(userId)) {
            throw new RuntimeException("الترم لا يخص المستخدم");
        }
        if (amount == null || amount <= 0) {
            throw new RuntimeException("القيمه المدخله اقل من او تساوي صفر");
        }

        // المتبقي ما نحفظه في القاعده لانه نقدر نحسبه (الاجمالي - المسدد)، ولو حفظناه ممكن يتحدث المسدد وننسى المتبقي وتتناقض البيانات
        double remaining = tuition.getTotalAmount() - tuition.getPaidAmount();
        if (amount > remaining) {
            throw new RuntimeException("القيمه المدخله اكبر من الفاتوره");
        }
        boolean isPaid = walletService.payTuition(userId, amount);
        if (!isPaid) {
            throw new RuntimeException("رصيدك الجامعي لا يكفي");
        }
        tuition.setPaidAmount(tuition.getPaidAmount() + amount);
        return tuitionRepository.save(tuition);

    }

}
