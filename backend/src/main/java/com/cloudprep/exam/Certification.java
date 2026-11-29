package com.cloudprep.exam;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** An AWS certification, e.g. CLF-C02 Cloud Practitioner. Admins can create more. */
@Entity
@Table(name = "certifications")
public class Certification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Exam code, e.g. CLF-C02, SAA-C03, DVA-C02. */
    @Column(nullable = false, unique = true, length = 30)
    private String code;

    @Column(nullable = false, length = 150)
    private String name;

    /** FOUNDATIONAL, ASSOCIATE, PROFESSIONAL, SPECIALTY */
    @Column(name = "cert_level", nullable = false, length = 30)
    private String level = "FOUNDATIONAL";

    @Column(length = 2000)
    private String description;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes = 90;

    @Column(name = "questions_per_test", nullable = false)
    private int questionsPerTest = 65;

    /** Scaled passing score out of 1000 (AWS uses 100-1000). */
    @Column(name = "passing_score", nullable = false)
    private int passingScore = 700;

    @Column(nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "certification", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC, id ASC")
    private List<ExamDomain> domains = new ArrayList<>();

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public void addDomain(ExamDomain domain) {
        domain.setCertification(this);
        domains.add(domain);
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getLevel() {
        return level;
    }

    public void setLevel(String level) {
        this.level = level;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public int getDurationMinutes() {
        return durationMinutes;
    }

    public void setDurationMinutes(int durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    public int getQuestionsPerTest() {
        return questionsPerTest;
    }

    public void setQuestionsPerTest(int questionsPerTest) {
        this.questionsPerTest = questionsPerTest;
    }

    public int getPassingScore() {
        return passingScore;
    }

    public void setPassingScore(int passingScore) {
        this.passingScore = passingScore;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public List<ExamDomain> getDomains() {
        return domains;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
