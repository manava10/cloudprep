package com.cloudprep.exam;

import jakarta.persistence.*;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Entity
@Table(name = "questions")
public class Question {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "mock_test_id", nullable = false)
    private MockTest mockTest;

    /** Exam-guide domain this question belongs to (used for the score breakdown). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "domain_id")
    private ExamDomain domain;

    @Column(name = "question_text", nullable = false, length = 4000)
    private String text;

    @Enumerated(EnumType.STRING)
    @Column(name = "question_type", nullable = false, length = 20)
    private QuestionType type = QuestionType.SINGLE;

    @Column(length = 4000)
    private String explanation;

    @Column(name = "order_index", nullable = false)
    private int orderIndex;

    /** Optional. Shown on results and in practice mode. */
    @Enumerated(EnumType.STRING)
    @Column(name = "difficulty", length = 10)
    private Difficulty difficulty;

    /** AWS services the question is about, comma-separated, e.g. "EC2,Spot Instances". */
    @Column(name = "services", length = 500)
    private String services;

    /** Link to the official AWS documentation for "Learn more". */
    @Column(name = "reference_url", length = 1000)
    private String referenceUrl;

    /** Optional diagram/screenshot shown under the question text. */
    @Column(name = "image_url", length = 1000)
    private String imageUrl;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC, id ASC")
    private List<AnswerOption> options = new ArrayList<>();

    public void addOption(AnswerOption option) {
        option.setQuestion(this);
        options.add(option);
    }

    public Set<Long> correctOptionIds() {
        return options.stream().filter(AnswerOption::isCorrect).map(AnswerOption::getId).collect(Collectors.toSet());
    }

    public int correctCount() {
        return (int) options.stream().filter(AnswerOption::isCorrect).count();
    }

    public List<String> serviceList() {
        if (services == null || services.isBlank()) return List.of();
        return Arrays.stream(services.split(",")).map(String::trim).filter(x -> !x.isEmpty()).toList();
    }

    public void setServiceList(List<String> list) {
        if (list == null) {
            this.services = null;
            return;
        }
        String joined = String.join(",", list.stream().map(String::trim).filter(x -> !x.isEmpty()).distinct().toList());
        this.services = joined.isEmpty() ? null : joined;
    }

    public Difficulty getDifficulty() {
        return difficulty;
    }

    public void setDifficulty(Difficulty difficulty) {
        this.difficulty = difficulty;
    }

    public String getServices() {
        return services;
    }

    public String getReferenceUrl() {
        return referenceUrl;
    }

    public void setReferenceUrl(String referenceUrl) {
        this.referenceUrl = blankToNull(referenceUrl);
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = blankToNull(imageUrl);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    public Long getId() {
        return id;
    }

    public MockTest getMockTest() {
        return mockTest;
    }

    void setMockTest(MockTest mockTest) {
        this.mockTest = mockTest;
    }

    public ExamDomain getDomain() {
        return domain;
    }

    public void setDomain(ExamDomain domain) {
        this.domain = domain;
    }

    public String getText() {
        return text;
    }

    public void setText(String text) {
        this.text = text;
    }

    public QuestionType getType() {
        return type;
    }

    public void setType(QuestionType type) {
        this.type = type;
    }

    public String getExplanation() {
        return explanation;
    }

    public void setExplanation(String explanation) {
        this.explanation = explanation;
    }

    public int getOrderIndex() {
        return orderIndex;
    }

    public void setOrderIndex(int orderIndex) {
        this.orderIndex = orderIndex;
    }

    public List<AnswerOption> getOptions() {
        return options;
    }
}
