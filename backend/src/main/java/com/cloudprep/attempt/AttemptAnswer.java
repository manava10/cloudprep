package com.cloudprep.attempt;

import com.cloudprep.exam.Question;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

/**
 * The student's answer to one question inside an attempt. A row is created for every question
 * when the attempt starts; {@code position} holds the (shuffled) order the student sees.
 */
@Entity
@Table(name = "attempt_answers", indexes = @Index(name = "idx_answer_attempt", columnList = "attempt_id"))
public class AttemptAnswer {

    /*
     * Sequence ids (handed out 50 at a time) let Hibernate batch the 65 INSERTs made when an attempt
     * starts into one round trip; IDENTITY columns force one INSERT per row. Starts at 1,000,000 so it
     * never collides with rows created before this change.
     */
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "attempt_answer_seq")
    @SequenceGenerator(name = "attempt_answer_seq", sequenceName = "attempt_answers_id_gen",
            allocationSize = 50, initialValue = 1_000_000)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false)
    private Attempt attempt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "display_order", nullable = false)
    private int position;

    /** Option ids picked by the student (stored as plain ids so editing options never breaks history). */
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "attempt_answer_selections", joinColumns = @JoinColumn(name = "attempt_answer_id"))
    @Column(name = "option_id", nullable = false)
    private Set<Long> selectedOptionIds = new HashSet<>();

    @Column(nullable = false)
    private boolean flagged = false;

    /** Practice mode: true once the student pressed "Check answer" (answer is then locked). */
    @Column(nullable = false)
    private boolean checked = false;

    /** Null until graded. */
    @Column(name = "is_correct")
    private Boolean correct;

    @Column(name = "answered_at")
    private Instant answeredAt;

    /** Seconds the student spent looking at this question (summed over visits). Null = 0. */
    @Column(name = "time_spent_seconds")
    private Integer timeSpentSeconds;

    /** The shuffled order of option ids for this attempt, e.g. "53,51,54,52". Null = original order. */
    @Column(name = "option_order", length = 200)
    private String optionOrder;

    protected AttemptAnswer() {
    }

    public AttemptAnswer(Question question, int position) {
        this.question = question;
        this.position = position;
    }

    public boolean isAnswered() {
        return !selectedOptionIds.isEmpty();
    }

    public Long getId() {
        return id;
    }

    public Attempt getAttempt() {
        return attempt;
    }

    void setAttempt(Attempt attempt) {
        this.attempt = attempt;
    }

    public Question getQuestion() {
        return question;
    }

    public int getPosition() {
        return position;
    }

    public Set<Long> getSelectedOptionIds() {
        return selectedOptionIds;
    }

    public void setSelectedOptionIds(Set<Long> ids) {
        this.selectedOptionIds.clear();
        if (ids != null) {
            this.selectedOptionIds.addAll(ids);
        }
    }

    public boolean isFlagged() {
        return flagged;
    }

    public void setFlagged(boolean flagged) {
        this.flagged = flagged;
    }

    public boolean isChecked() {
        return checked;
    }

    public void setChecked(boolean checked) {
        this.checked = checked;
    }

    public Boolean getCorrect() {
        return correct;
    }

    public void setCorrect(Boolean correct) {
        this.correct = correct;
    }

    public int getTimeSpentSeconds() {
        return timeSpentSeconds == null ? 0 : timeSpentSeconds;
    }

    public void addTimeSpent(int seconds) {
        this.timeSpentSeconds = getTimeSpentSeconds() + Math.max(0, seconds);
    }

    public String getOptionOrder() {
        return optionOrder;
    }

    public void setOptionOrder(String optionOrder) {
        this.optionOrder = optionOrder;
    }

    public Instant getAnsweredAt() {
        return answeredAt;
    }

    public void setAnsweredAt(Instant answeredAt) {
        this.answeredAt = answeredAt;
    }
}
