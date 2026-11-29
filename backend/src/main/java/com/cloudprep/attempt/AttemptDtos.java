package com.cloudprep.attempt;

import com.cloudprep.exam.QuestionType;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;
import java.util.Set;

public final class AttemptDtos {

    private AttemptDtos() {
    }

    public record StartAttemptRequest(@NotNull(message = "mockTestId is required") Long mockTestId,
                                      @NotNull(message = "mode is required") AttemptMode mode) {
    }

    /** Both fields optional: send only what changed. */
    public record SaveAnswerRequest(List<Long> selectedOptionIds, Boolean flagged) {
    }

    public record SavedAnswer(Long questionId, Set<Long> selectedOptionIds, boolean flagged) {
    }

    // ---------- while taking a test (no correct answers leaked) ----------

    public record SessionOption(Long id, String text) {
    }

    public record SessionQuestion(
            Long questionId,
            int position,
            String text,
            QuestionType type,
            /** How many options to pick ("Choose TWO"). */
            int selectCount,
            String domain,
            List<SessionOption> options,
            Set<Long> selectedOptionIds,
            boolean flagged,
            /** Practice mode only: filled after "Check answer". */
            boolean checked,
            Boolean correct,
            Set<Long> correctOptionIds,
            String explanation) {
    }

    public record AttemptSession(
            Long id,
            AttemptMode mode,
            AttemptStatus status,
            Long testId,
            String testTitle,
            String certificationCode,
            String certificationName,
            Instant startedAt,
            Instant deadline,
            Instant serverTime,
            Long remainingSeconds,
            int totalQuestions,
            List<SessionQuestion> questions) {
    }

    public record CheckResult(Long questionId, boolean correct, Set<Long> correctOptionIds, String explanation) {
    }

    // ---------- history & results ----------

    public record AttemptSummary(
            Long id,
            Long testId,
            String testTitle,
            Long certificationId,
            String certificationCode,
            String certificationName,
            AttemptMode mode,
            AttemptStatus status,
            Instant startedAt,
            /** Exam mode only: when the timer runs out. */
            Instant deadline,
            Instant submittedAt,
            int totalQuestions,
            Integer correctCount,
            Double scorePercent,
            Integer scaledScore,
            Boolean passed) {

        public static AttemptSummary from(Attempt a) {
            var test = a.getMockTest();
            var cert = test.getCertification();
            return new AttemptSummary(a.getId(), test.getId(), test.getTitle(), cert.getId(), cert.getCode(), cert.getName(),
                    a.getMode(), a.getStatus(), a.getStartedAt(), a.getDeadline(), a.getSubmittedAt(), a.getTotalQuestions(),
                    a.getCorrectCount(), a.getScorePercent(), a.getScaledScore(), a.getPassed());
        }
    }

    public record DomainScore(String domain, int total, int correct, double percent) {
    }

    public record ReviewOption(Long id, String text, boolean correct) {
    }

    public record ReviewQuestion(
            Long questionId,
            int position,
            String text,
            QuestionType type,
            String domain,
            List<ReviewOption> options,
            Set<Long> selectedOptionIds,
            boolean answered,
            boolean correct,
            boolean flagged,
            String explanation) {
    }

    public record AttemptResult(
            AttemptSummary summary,
            int passingScore,
            long timeTakenSeconds,
            boolean autoSubmitted,
            int incorrectCount,
            int unansweredCount,
            List<DomainScore> domainScores,
            List<ReviewQuestion> questions) {
    }
}
