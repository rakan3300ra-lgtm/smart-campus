package com.example.demo.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long userId;

    private String name;

    @Column(unique = true)
    private String email;

    @Column(unique = true)
    private String nationalId;

    @Column(unique = true)
    private String universityId;

    // كلمة السر تنقبل في الطلب بس ما تطلع في اي رد، وما استخدمنا JsonIgnore لانها تمنعها حتى في الطلب
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private String password;

    @Enumerated(EnumType.STRING)
    private Role role;

    // بيانات السياره، الحارس يشوف اللوحه عند البوابه
    private String plate;
    private String carModel;

    // الحذف منطقي: ما نمسح المستخدم من القاعده عشان تبقى عملياته الماليه وحجوزاته، بس نخليه false
    // المستخدمين القدامى قيمتهم null وننحسبهم فعالين، عشان كذا نفحص بـ Boolean.FALSE.equals
    private Boolean active = true;


    public User(Role role, String password, String universityId, String nationalId, String email, String name) {
        this.role = role;
        this.password = password;
        this.universityId = universityId;
        this.nationalId = nationalId;
        this.email = email;
        this.name = name;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getNationalId() {
        return nationalId;
    }

    public void setNationalId(String nationalId) {
        this.nationalId = nationalId;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public String getUniversityId() {
        return universityId;
    }

    public void setUniversityId(String universityId) {
        this.universityId = universityId;
    }

    public String getPlate() {
        return plate;
    }

    public void setPlate(String plate) {
        this.plate = plate;
    }

    public String getCarModel() {
        return carModel;
    }

    public void setCarModel(String carModel) {
        this.carModel = carModel;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }

    public User() {
    }
}
