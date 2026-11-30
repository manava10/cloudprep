package com.cloudprep.admin;

import com.cloudprep.attempt.AttemptMode;
import com.cloudprep.exam.Difficulty;
import com.cloudprep.exam.QuestionType;
import com.cloudprep.user.Role;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.util.List;

public final class AdminDtos {

    private AdminDtos() {
    }

    // ---------- certifications ----------

    public record DomainRequest(Long id,
                                @NotBlank(message = "Domain name is required") @Size(max = 150) String name,
                                @Min(value = 0, message = "Weight must be 0-100") @Max(value = 100, message = "Weight must be 0-100") int weightPercent) {
    }

    public record CertificationRequest(
            @NotBlank(message = "Exam code is required") @Size(max = 30) String code,
            @NotBlank(message = "Name is required") @Size(max = 150) String name,
            @Size(max = 30) String level,
            @Size(max = 2000) String description,
            @Min(value = 1, message = "Duration must be at least 1 minute") @Max(600) int durationMinutes,
            @Min(value = 1, message = "Questions per test must be at least 1") @Max(500) int questionsPerTest,
            @Min(value = 100, message = "Passing score must be 100-1000") @Max(value = 1000, message = "Passing score must be 100-1000") int passingScore,
            Boolean active,
            @Valid List<DomainRequest> domains) {
    }

    public record AdminDomain(Long id, String name, int weightPercent, long questionCount) {
    }

    public record AdminCertification(Long id, String code, String name, String level, String description,
                                     int durationMinutes, int questionsPerTest, int passingScore, boolean active,
                                     List<AdminDomain> domains, long testCount, long questionCount, long attemptCount,
                                     Instant createdAt) {
    }

    // ---------- mock tests ----------

    public record MockTestRequest(@NotBlank(message = "Title is required") @Size(max = 150) String title,
                                  @Size(max = 2000) String description,
                                  Boolean published) {
    }

    public record AdminMockTest(Long id, Long certificationId, String certificationCode, String certificationName,
                                String title, String description, boolean published, long questionCount,
                                int targetQuestionCount, long attemptCount, Instant createdAt, Instant updatedAt) {
    }

    public record AdminMockTestDetail(AdminMockTest test, List<AdminDomain> domains, List<AdminQuestion> questions) {
    }

    // ---------- questions ----------

    public record OptionRequest(Long id,
                                @NotBlank(message = "Option text is required") @Size(max = 1000) String text,
                                boolean correct,
                                /** Why this option is right or wrong (optional). */
                                @Size(max = 1000) String explanation) {
    }

    public record QuestionRequest(Long domainId,
                                  QuestionType type,
                                  @NotBlank(message = "Question text is required") @Size(max = 4000) String text,
                                  @Size(max = 4000) String explanation,
                                  Difficulty difficulty,
                                  List<String> services,
                                  @Size(max = 1000) String referenceUrl,
                                  @Size(max = 1000) String imageUrl,
                                  @NotNull(message = "Options are required") @Size(min = 2, max = 8, message = "Add 2 to 8 options")
                                  @Valid List<OptionRequest> options) {
    }

    public record AdminOption(Long id, String text, boolean correct, String explanation) {
    }

    public record AdminQuestion(Long id, int orderIndex, Long domainId, String domainName, QuestionType type,
                                String text, String explanation, Difficulty difficulty, List<String> services,
                                String referenceUrl, String imageUrl, List<AdminOption> options) {
    }

    public record ImportOption(String text, boolean correct, String explanation) {
    }

    public record ImportQuestion(String domain, QuestionType type, String text, String explanation,
                                 /** EASY, MEDIUM or HARD (any case). */
                                 String difficulty,
                                 List<String> services,
                                 String referenceUrl,
                                 String imageUrl,
                                 List<ImportOption> options) {
    }

    public record ImportRequest(@NotEmpty(message = "Add at least one question") List<ImportQuestion> questions,
                                boolean replaceExisting) {
    }

    public record ImportResult(int imported, long totalQuestions) {
    }

    // ---------- users & stats ----------

    public record AdminUser(Long id, String fullName, String email, Role role, boolean emailVerified,
                            Instant createdAt, long attemptCount) {
    }

    public record RoleRequest(@NotNull(message = "Role is required") Role role) {
    }

    public record RecentAttempt(Long id, String userName, String userEmail, String testTitle, String certificationCode,
                                AttemptMode mode, Double scorePercent, Boolean passed, Instant submittedAt) {
    }

    public record AdminStats(long users, long verifiedUsers, long certifications, long mockTests, long questions,
                             long attempts, long submittedAttempts, Double averageScorePercent,
                             List<RecentAttempt> recentAttempts) {
    }
}
