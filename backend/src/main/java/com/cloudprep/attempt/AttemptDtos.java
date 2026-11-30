package com.cloudprep.attempt;

import com.cloudprep.exam.Difficulty;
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
    /** All fields optional. timeSpentSeconds is added to the question's total (time since the last save). */
    public record SaveAnswerRequest(List<Long> selectedOptionIds, Boolean flagged, Integer timeSpentSeconds) {
    }

    public record SavedAnswer(Long questionId, Set<Long> selectedOptionIds, boolean flagged) {
    }

    // ---------- while taking a test (no correct answers leaked) ----------

    /** explanation is only filled once the answer is revealed (practice mode, after "Check answer"). */
    public record SessionOption(Long id, String text, String explanation) {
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
            String explanation,
            /** Shown in practice mode; hidden in exam mode like the real exam. */
            Difficulty difficulty,
            List<String> services,
            String imageUrl,
            /** Practice mode, after "Check answer". */
            String referenceUrl,
            int timeSpentSeconds) {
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

    public record OptionNote(Long id, String explanation) {
    }

    public record CheckResult(Long questionId, boolean correct, Set<Long> correctOptionIds, String explanation,
                              List<OptionNote> optionExplanations, String referenceUrl,
                              List<String> services) {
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
            Boolean passed,
            /** Submitted attempts only. */
            Long timeTakenSeconds) {

        public static AttemptSummary from(Attempt a) {
            var test = a.getMockTest();
            var cert = test.getCertification();
            Long taken = a.getSubmittedAt() == null ? null
                    : Math.max(0, java.time.Duration.between(a.getStartedAt(), a.getSubmittedAt()).getSeconds());
            return new AttemptSummary(a.getId(), test.getId(), test.getTitle(), cert.getId(), cert.getCode(), cert.getName(),
                    a.getMode(), a.getStatus(), a.getStartedAt(), a.getDeadline(), a.getSubmittedAt(), a.getTotalQuestions(),
                    a.getCorrectCount(), a.getScorePercent(), a.getScaledScore(), a.getPassed(), taken);
        }
    }

    public record DomainScore(String domain, int total, int correct, double percent) {
    }

    public record DifficultyScore(Difficulty difficulty, int total, int correct, double percent) {
    }

    public record ReviewOption(Long id, String text, boolean correct, String explanation) {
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
            String explanation,
            Difficulty difficulty,
            List<String> services,
            String imageUrl,
            String referenceUrl,
            int timeSpentSeconds) {
    }

    public record AttemptResult(
            AttemptSummary summary,
            int passingScore,
            long timeTakenSeconds,
            boolean autoSubmitted,
            int incorrectCount,
            int unansweredCount,
            List<DomainScore> domainScores,
            List<DifficultyScore> difficultyScores,
            /** Based on time recorded per question (0 if none was recorded). */
            long averageSecondsPerQuestion,
            List<ReviewQuestion> questions) {
    }
}
