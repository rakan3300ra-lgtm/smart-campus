package com.example.demo.model;

import jakarta.persistence.*;

@Entity
@Table(name = "tuitions")
public class Tuition {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long tuitionId;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    private String term;
    private Double totalAmount;
    private Double paidAmount = 0.0;

    public Tuition(Double paidAmount, Double totalAmount, String term, User user) {
        this.paidAmount = paidAmount;
        this.totalAmount = totalAmount;
        this.term = term;
        this.user = user;
    }


    public Long getTuitionId() {
        return tuitionId;
    }

    public void setTuitionId(Long tuitionId) {
        this.tuitionId = tuitionId;
    }

    public String getTerm() {
        return term;
    }

    public void setTerm(String term) {
        this.term = term;
    }

    public Double getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(Double totalAmount) {
        this.totalAmount = totalAmount;
    }

    public Double getPaidAmount() {
        return paidAmount;
    }

    public void setPaidAmount(Double paidAmount) {
        this.paidAmount = paidAmount;
    }


    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public Tuition() {
    }
}
