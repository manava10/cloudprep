package com.cloudprep.catalog;

import com.cloudprep.attempt.*;
import com.cloudprep.attempt.AttemptDtos.AttemptSummary;
import com.cloudprep.catalog.CatalogDtos.*;
import com.cloudprep.common.ApiException;
import com.cloudprep.exam.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
@Transactional(readOnly = true)
public class CatalogService {

    private final CertificationRepository certifications;
    private final MockTestRepository mockTests;
    private final QuestionRepository questions;
    private final AttemptRepository attempts;

    public CatalogService(CertificationRepository certifications, MockTestRepository mockTests,
                          QuestionRepository questions, AttemptRepository attempts) {
        this.certifications = certifications;
        this.mockTests = mockTests;
        this.questions = questions;
        this.attempts = attempts;
    }

    public List<CertificationCard> activeCertifications() {
        return certifications.findByActiveTrueOrderByIdAsc().stream()
                .map(c -> CertificationCard.from(c, mockTests.countByCertificationIdAndPublishedTrue(c.getId())))
                .toList();
    }

    public CertificationDetail certification(Long userId, Long certId) {
        Certification cert = certifications.findById(certId)
                .filter(Certification::isActive)
                .orElseThrow(() -> ApiException.notFound("Certification"));
        List<MockTest> tests = mockTests.findByCertificationIdAndPublishedTrueOrderByIdAsc(certId);

        List<TestCard> cards = new ArrayList<>();
        for (MockTest t : tests) {
            List<Attempt> mine = attempts.findByUserIdAndMockTestIdOrderByStartedAtDesc(userId, t.getId());
            Attempt best = mine.stream()
                    .filter(a -> a.getStatus() == AttemptStatus.SUBMITTED && a.getScorePercent() != null)
                    .max(Comparator.comparing(Attempt::getScorePercent))
                    .orElse(null);
            Long examInProgress = inProgressId(mine, AttemptMode.EXAM);
            Long practiceInProgress = inProgressId(mine, AttemptMode.PRACTICE);
            cards.add(new TestCard(t.getId(), t.getTitle(), t.getDescription(), questions.countByMockTestId(t.getId()),
                    mine.size(),
                    best == null ? null : best.getScorePercent(),
                    best == null ? null : best.getScaledScore(),
                    best == null ? null : best.getPassed(),
                    mine.isEmpty() ? null : mine.get(0).getStartedAt(),
                    examInProgress, practiceInProgress));
        }
        return new CertificationDetail(CertificationCard.from(cert, tests.size()), cards);
    }

    public Dashboard dashboard(Long userId) {
        List<Attempt> all = attempts.findByUserIdOrderByStartedAtDesc(userId);
        List<Attempt> done = all.stream().filter(a -> a.getStatus() == AttemptStatus.SUBMITTED).toList();
        Double avg = done.isEmpty() ? null
                : Math.round(done.stream().map(Attempt::getScorePercent).filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue).average().orElse(0) * 10) / 10.0;
        Double best = done.stream().map(Attempt::getScorePercent).filter(Objects::nonNull)
                .max(Double::compare).orElse(null);
        int passed = (int) done.stream().filter(a -> Boolean.TRUE.equals(a.getPassed())).count();
        List<AttemptSummary> recent = all.stream().limit(5).map(AttemptSummary::from).toList();
        return new Dashboard(all.size(), done.size(), passed, avg, best, recent, activeCertifications(),
                domainStrengths(done));
    }

    /** Per-domain accuracy across every submitted attempt, weakest first. */
    private static List<DomainStrength> domainStrengths(List<Attempt> submitted) {
        Map<String, String[]> labels = new LinkedHashMap<>();
        Map<String, int[]> counts = new LinkedHashMap<>();
        for (Attempt a : submitted) {
            String code = a.getMockTest().getCertification().getCode();
            for (AttemptAnswer ans : a.getAnswers()) {
                Question q = ans.getQuestion();
                String domain = q.getDomain() == null ? "General" : q.getDomain().getName();
                String key = code + "|" + domain;
                labels.putIfAbsent(key, new String[]{code, domain});
                int[] c = counts.computeIfAbsent(key, k -> new int[2]);
                c[0]++;
                if (Boolean.TRUE.equals(ans.getCorrect())) c[1]++;
            }
        }
        List<DomainStrength> out = new ArrayList<>();
        counts.forEach((key, c) -> out.add(new DomainStrength(labels.get(key)[0], labels.get(key)[1], c[0], c[1],
                Math.round(1000.0 * c[1] / c[0]) / 10.0)));
        out.sort(Comparator.comparingDouble(DomainStrength::percent));
        return out;
    }

    private static Long inProgressId(List<Attempt> mine, AttemptMode mode) {
        return mine.stream()
                .filter(a -> a.getStatus() == AttemptStatus.IN_PROGRESS && a.getMode() == mode)
                .map(Attempt::getId)
                .findFirst()
                .orElse(null);
    }
}
