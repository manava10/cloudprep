package com.cloudprep.exam;

import jakarta.persistence.*;

/** A content domain of a certification's exam guide, e.g. "Security and Compliance" (30%). */
@Entity
@Table(name = "exam_domains")
public class ExamDomain {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "certification_id", nullable = false)
    private Certification certification;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(name = "weight_percent", nullable = false)
    private int weightPercent;

    @Column(name = "order_index", nullable = false)
    private int orderIndex;

    protected ExamDomain() {
    }

    public ExamDomain(String name, int weightPercent, int orderIndex) {
        this.name = name;
        this.weightPercent = weightPercent;
        this.orderIndex = orderIndex;
    }

    public Long getId() {
        return id;
    }

    public Certification getCertification() {
        return certification;
    }

    void setCertification(Certification certification) {
        this.certification = certification;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public int getWeightPercent() {
        return weightPercent;
    }

    public void setWeightPercent(int weightPercent) {
        this.weightPercent = weightPercent;
    }

    public int getOrderIndex() {
        return orderIndex;
    }

    public void setOrderIndex(int orderIndex) {
        this.orderIndex = orderIndex;
    }
}
