package com.example.demo.service;

import com.example.demo.model.User;
import com.example.demo.repository.UserRepository;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class UserService {
    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }


    public User addUser(User user) {
        if (user.getUniversityId() == null || user.getUniversityId().isBlank()) {
            throw new RuntimeException("يجب إدخال الرقم الجامعي.");
        }
        String uniId = user.getUniversityId().trim();
        if (userRepository.existsByUniversityId(uniId)) {
            throw new RuntimeException("هذا الرقم الجامعي مسجّل مسبقاً.");
        }
        user.setUniversityId(uniId);
        if (user.getName() == null || user.getName().isBlank()) {
            throw new RuntimeException("يجب إدخال الاسم.");
        }
        user.setName(user.getName().trim());

        // اذا ما ارسل كلمة سر تصير كلمة السر الرقم الوطني (افتراضيه لاول دخول)
        // واذا ارسلها لازم تكون 8 خانات او اكثر
        if (user.getPassword() == null || user.getPassword().isBlank()) {

            if (user.getNationalId() == null || user.getNationalId().isBlank()) {
                throw new RuntimeException("يجب إدخال الرقم الوطني.");
            }
            user.setPassword(user.getNationalId());
        } else {
            if (user.getPassword().length() < 8) {
                throw new RuntimeException("يجب أن تكون كلمة السر 8 خانات أو أكثر.");
            }
        }

        // اللوحه اختياريه، لكن اذا انكتبت ما تتكرر بين حسابين
        if (user.getPlate() != null && !user.getPlate().isBlank() && userRepository.existsByPlate(user.getPlate().trim())) {
            throw new RuntimeException("هذه اللوحة مسجّلة لحساب آخر.");
        }

        // نجزئ كلمة السر قبل الحفظ، والتجزئه ما ترجع للاصل، فلو انسرقت القاعده ما يعرفون كلمات السر
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        user.setActive(true);
        return userRepository.save(user);
    }

    // القائمه ما يطلع فيها المحذوفين
    public List<User> getAllUsers() {
        return userRepository.findAll().stream()
                .filter(u -> !Boolean.FALSE.equals(u.getActive()))
                .toList();
    }

    public User getUser(Long userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || Boolean.FALSE.equals(user.getActive())) {
            throw new RuntimeException("المستخدم غير موجود.");
        }
        return user;
    }


    public User login(String universityId, String password) {
        Optional<User> optionalUser = userRepository.findByUniversityId(universityId);
        if (optionalUser.isEmpty()) {
            // نفس الرساله سواء الرقم الجامعي غلط او كلمة السر غلط، عشان ما يعرف المهاجم اي الارقام موجوده في النظام
            throw new RuntimeException("الرقم الجامعي او كلمة المرور غير صحيحة");
        }
        User user = optionalUser.get();
        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new RuntimeException("الرقم الجامعي او كلمة المرور غير صحيحة");
        }
        // الحساب المحذوف ياخذ نفس الرساله بعد، عشان ما يعرف احد ان الحساب كان موجود
        if (Boolean.FALSE.equals(user.getActive())) {
            throw new RuntimeException("الرقم الجامعي او كلمة المرور غير صحيحة");
        }
        return user;
    }

    // المستخدم يغير كلمة سره بنفسه: لازم يدخل القديمه صح عشان لو احد لقى جهازه مفتوح ما يقدر يغيرها
    public void changePassword(Long userId, String currentPassword, String newPassword) {
        User user = getUser(userId);
        if (currentPassword == null || !passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new RuntimeException("كلمة المرور الحالية غير صحيحة.");
        }
        if (newPassword == null || newPassword.length() < 8) {
            throw new RuntimeException("يجب أن تكون كلمة السر 8 خانات أو أكثر.");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    // المدير يحط كلمة سر جديده لمن نسي كلمته، ما يحتاج القديمه لانها مشفره وحتى المدير ما يعرفها
    public void resetPassword(Long userId, String newPassword) {
        User user = getUser(userId);
        if (newPassword == null || newPassword.length() < 8) {
            throw new RuntimeException("يجب أن تكون كلمة السر 8 خانات أو أكثر.");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    public User updateProfile(Long userId, String name, String plate, String carModel) {
        User user = getUser(userId);
        if (name == null || name.trim().length() < 3) {
            throw new RuntimeException("اكتب اسمك الكامل.");
        }
        if (plate != null && !plate.isBlank() && userRepository.existsByPlateAndUserIdNot(plate.trim(), userId)) {
            throw new RuntimeException("هذه اللوحة مسجّلة لحساب آخر.");
        }
        user.setName(name.trim());
        user.setPlate(plate == null ? null : plate.trim());
        user.setCarModel(carModel == null ? null : carModel.trim());
        return userRepository.save(user);
    }

    // حذف منطقي: الحساب يتعطل وما يقدر يدخل، لكن محفظته وعملياته وحجوزاته تبقى في القاعده كسجل
    public void deactivateUser(Long userId) {
        User user = getUser(userId);
        user.setActive(false);
        userRepository.save(user);
    }

}
