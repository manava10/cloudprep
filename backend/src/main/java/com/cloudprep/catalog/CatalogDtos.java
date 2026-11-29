package com.cloudprep.catalog;

import com.cloudprep.attempt.AttemptDtos.AttemptSummary;
import com.cloudprep.exam.Certification;
import com.cloudprep.exam.ExamDomain;

import java.time.Instant;
import java.util.List;

public final class CatalogDtos {

    private CatalogDtos() {
    }

    public record DomainDto(Long id, String name, int weightPercent) {
        public static DomainDto from(ExamDomain d) {
            return new DomainDto(d.getId(), d.getName(), d.getWeightPercent());
        }
    }

    public record CertificationCard(Long id, String code, String name, String level, String description,
                                    int durationMinutes, int questionsPerTest, int passingScore, long testCount,
                                    List<DomainDto> domains) {
        public static CertificationCard from(Certification c, long testCount) {
            return new CertificationCard(c.getId(), c.getCode(), c.getName(), c.getLevel(), c.getDescription(),
                    c.getDurationMinutes(), c.getQuestionsPerTest(), c.getPassingScore(), testCount,
                    c.getDomains().stream().map(DomainDto::from).toList());
        }
    }

    public record TestCard(Long id, String title, String description, long questionCount, int attemptCount,
                           Double bestScorePercent, Integer bestScaledScore, Boolean bestPassed, Instant lastAttemptAt,
                           Long inProgressExamAttemptId, Long inProgressPracticeAttemptId) {
    }

    public record CertificationDetail(CertificationCard certification, List<TestCard> tests) {
    }

    /** How a student does in one exam domain, summed over all their submitted attempts. */
    public record DomainStrength(String certificationCode, String domain, int answered, int correct, double percent) {
    }

    public record Dashboard(int totalAttempts, int completedAttempts, int passedAttempts, Double averageScorePercent,
                            Double bestScorePercent, List<AttemptSummary> recentAttempts,
                            List<CertificationCard> certifications, List<DomainStrength> domainStrengths) {
    }
}
