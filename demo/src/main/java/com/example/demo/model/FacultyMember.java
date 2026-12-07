package com.example.demo.model;

import jakarta.persistence.*;

@Entity
@Table(name = "faculty_members")
public class FacultyMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "faculty_member_id")
    private Long facultyMemberId;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    private String title;      // مثل "عميد الكلية" أو "رئيسة قسم علوم الحاسب"
    private String location;
    private Boolean status = true;

    public FacultyMember() {
    }

    public Long getFacultyMemberId() {
        return facultyMemberId;
    }

    public void setFacultyMemberId(Long facultyMemberId) {
        this.facultyMemberId = facultyMemberId;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public Boolean getStatus() {
        return status;
    }

    public void setStatus(Boolean status) {
        this.status = status;
    }
}