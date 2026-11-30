package com.cloudprep.admin;

import com.cloudprep.admin.AdminDtos.*;
import com.cloudprep.attempt.AttemptAnswerRepository;
import com.cloudprep.attempt.AttemptRepository;
import com.cloudprep.common.ApiException;
import com.cloudprep.exam.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/** Admin management of certifications, their mock tests and questions. */
@Service
@Transactional
public class AdminCatalogService {

    private final CertificationRepository certifications;
    private final MockTestRepository mockTests;
    private final QuestionRepository questions;
    private final AttemptRepository attempts;
    private final AttemptAnswerRepository attemptAnswers;

    public AdminCatalogService(CertificationRepository certifications, MockTestRepository mockTests,
                               QuestionRepository questions, AttemptRepository attempts,
                               AttemptAnswerRepository attemptAnswers) {
        this.certifications = certifications;
        this.mockTests = mockTests;
        this.questions = questions;
        this.attempts = attempts;
        this.attemptAnswers = attemptAnswers;
    }

    // =========================================================== certifications

    @Transactional(readOnly = true)
    public List<AdminCertification> listCertifications() {
        return certifications.findAllByOrderByIdAsc().stream().map(this::toAdmin).toList();
    }

    @Transactional(readOnly = true)
    public AdminCertification getCertification(Long id) {
        return toAdmin(findCert(id));
    }

    public AdminCertification createCertification(CertificationRequest req) {
        String code = req.code().trim().toUpperCase();
        if (certifications.existsByCodeIgnoreCase(code)) {
            throw ApiException.conflict("CODE_TAKEN", "A certification with code " + code + " already exists");
        }
        Certification c = new Certification();
        apply(c, req, code);
        certifications.save(c);
        return toAdmin(c);
    }

    public AdminCertification updateCertification(Long id, CertificationRequest req) {
        Certification c = findCert(id);
        String code = req.code().trim().toUpperCase();
        if (!c.getCode().equalsIgnoreCase(code) && certifications.existsByCodeIgnoreCase(code)) {
            throw ApiException.conflict("CODE_TAKEN", "A certification with code " + code + " already exists");
        }
        apply(c, req, code);
        certifications.saveAndFlush(c); // assign ids to newly added domains
        return toAdmin(c);
    }

    public void deleteCertification(Long id) {
        Certification c = findCert(id);
        for (MockTest t : mockTests.findByCertificationIdOrderByIdAsc(id)) {
            deleteTestInternal(t);
        }
        certifications.delete(c);
    }

    private void apply(Certification c, CertificationRequest req, String code) {
        c.setCode(code);
        c.setName(req.name().trim());
        c.setLevel(req.level() == null || req.level().isBlank() ? "FOUNDATIONAL" : req.level().trim().toUpperCase());
        c.setDescription(req.description());
        c.setDurationMinutes(req.durationMinutes());
        c.setQuestionsPerTest(req.questionsPerTest());
        c.setPassingScore(req.passingScore());
        c.setActive(req.active() == null || req.active());

        List<DomainRequest> wanted = req.domains() == null ? List.of() : req.domains();
        Set<String> names = new HashSet<>();
        for (DomainRequest d : wanted) {
            if (!names.add(d.name().trim().toLowerCase())) {
                throw ApiException.badRequest("Domain names must be unique: " + d.name());
            }
        }

        Map<Long, ExamDomain> existing = new HashMap<>();
        c.getDomains().forEach(d -> existing.put(d.getId(), d));
        int index = 0;
        for (DomainRequest dr : wanted) {
            ExamDomain d = dr.id() == null ? null : existing.remove(dr.id());
            if (d == null) {
                c.addDomain(new ExamDomain(dr.name().trim(), dr.weightPercent(), index));
            } else {
                d.setName(dr.name().trim());
                d.setWeightPercent(dr.weightPercent());
                d.setOrderIndex(index);
            }
            index++;
        }
        // Domains that were removed: detach their questions, then delete them.
        for (ExamDomain removed : existing.values()) {
            questions.clearDomain(removed.getId());
            c.getDomains().remove(removed);
        }
    }

    // =========================================================== mock tests

    @Transactional(readOnly = true)
    public List<AdminMockTest> listTests(Long certId) {
        findCert(certId);
        return mockTests.findByCertificationIdOrderByIdAsc(certId).stream().map(this::toAdmin).toList();
    }

    @Transactional(readOnly = true)
    public AdminMockTestDetail getTest(Long testId) {
        MockTest t = findTest(testId);
        List<AdminQuestion> qs = questions.findByMockTestIdOrderByOrderIndexAscIdAsc(testId).stream()
                .map(AdminCatalogService::toAdminQuestion).toList();
        List<AdminDomain> domains = t.getCertification().getDomains().stream()
                .map(d -> new AdminDomain(d.getId(), d.getName(), d.getWeightPercent(),
                        questions.countByMockTestIdAndDomainId(testId, d.getId())))
                .toList();
        return new AdminMockTestDetail(toAdmin(t), domains, qs);
    }

    public AdminMockTest createTest(Long certId, MockTestRequest req) {
        Certification c = findCert(certId);
        MockTest t = new MockTest();
        t.setCertification(c);
        t.setTitle(req.title().trim());
        t.setDescription(req.description());
        t.setPublished(Boolean.TRUE.equals(req.published()));
        mockTests.save(t);
        return toAdmin(t);
    }

    public AdminMockTest updateTest(Long testId, MockTestRequest req) {
        MockTest t = findTest(testId);
        t.setTitle(req.title().trim());
        t.setDescription(req.description());
        if (req.published() != null) {
            if (req.published() && questions.countByMockTestId(testId) == 0) {
                throw ApiException.badRequest("Add at least one question before publishing");
            }
            t.setPublished(req.published());
        }
        return toAdmin(t);
    }

    /** Copies a test with all its questions (handy for making "Practice Exam 2" from 1). */
    public AdminMockTest duplicateTest(Long testId) {
        MockTest src = findTest(testId);
        MockTest copy = new MockTest();
        copy.setCertification(src.getCertification());
        copy.setTitle(src.getTitle() + " (copy)");
        copy.setDescription(src.getDescription());
        copy.setPublished(false);
        for (Question q : questions.findByMockTestIdOrderByOrderIndexAscIdAsc(testId)) {
            Question nq = new Question();
            nq.setText(q.getText());
            nq.setExplanation(q.getExplanation());
            nq.setDifficulty(q.getDifficulty());
            nq.setServiceList(q.serviceList());
            nq.setReferenceUrl(q.getReferenceUrl());
            nq.setImageUrl(q.getImageUrl());
            nq.setType(q.getType());
            nq.setDomain(q.getDomain());
            nq.setOrderIndex(q.getOrderIndex());
            for (AnswerOption o : q.getOptions()) {
                AnswerOption no = new AnswerOption(o.getText(), o.isCorrect(), o.getOrderIndex());
                no.setExplanation(o.getExplanation());
                nq.addOption(no);
            }
            copy.addQuestion(nq);
        }
        mockTests.save(copy);
        return toAdmin(copy);
    }

    public void deleteTest(Long testId) {
        deleteTestInternal(findTest(testId));
    }

    private void deleteTestInternal(MockTest t) {
        attempts.deleteAll(attempts.findByMockTestId(t.getId()));
        attempts.flush();
        mockTests.delete(t);
        mockTests.flush();
    }

    // =========================================================== questions

    public AdminQuestion createQuestion(Long testId, QuestionRequest req) {
        MockTest t = findTest(testId);
        Question q = new Question();
        q.setOrderIndex(questions.findMaxOrderIndex(testId) + 1);
        applyQuestion(q, t.getCertification(), req);
        t.addQuestion(q);
        questions.save(q);
        return toAdminQuestion(q);
    }

    public AdminQuestion updateQuestion(Long questionId, QuestionRequest req) {
        Question q = questions.findById(questionId).orElseThrow(() -> ApiException.notFound("Question"));
        applyQuestion(q, q.getMockTest().getCertification(), req);
        questions.saveAndFlush(q); // assign ids to newly added options
        return toAdminQuestion(q);
    }

    public void deleteQuestion(Long questionId) {
        Question q = questions.findById(questionId).orElseThrow(() -> ApiException.notFound("Question"));
        MockTest t = q.getMockTest();
        deleteQuestionInternal(q);
        if (t.isPublished() && questions.countByMockTestId(t.getId()) == 0) {
            t.setPublished(false);
        }
    }

    public ImportResult importQuestions(Long testId, ImportRequest req) {
        MockTest t = findTest(testId);
        Certification c = t.getCertification();
        Map<String, ExamDomain> byName = new HashMap<>();
        c.getDomains().forEach(d -> byName.put(d.getName().trim().toLowerCase(), d));

        // Validate everything first so a bad file imports nothing.
        List<Question> built = new ArrayList<>();
        for (int i = 0; i < req.questions().size(); i++) {
            ImportQuestion iq = req.questions().get(i);
            String where = "Question " + (i + 1) + ": ";
            if (iq.options() == null) {
                throw ApiException.badRequest(where + "options are missing");
            }
            ExamDomain domain = null;
            if (iq.domain() != null && !iq.domain().isBlank()) {
                domain = byName.get(iq.domain().trim().toLowerCase());
                if (domain == null) {
                    throw ApiException.badRequest(where + "unknown domain '" + iq.domain() + "'. Valid domains: "
                            + String.join(", ", c.getDomains().stream().map(ExamDomain::getName).toList()));
                }
            }
            QuestionType type;
            try {
                type = QuestionRules.resolveAndValidate(iq.type(), iq.text(),
                        iq.options().stream().map(ImportOption::text).toList(),
                        iq.options().stream().map(ImportOption::correct).toList());
            } catch (ApiException e) {
                throw ApiException.badRequest(where + e.getMessage());
            }
            Question q = new Question();
            q.setText(iq.text().trim());
            q.setExplanation(iq.explanation());
            q.setType(type);
            q.setDomain(domain);
            try {
                q.setDifficulty(QuestionRules.parseDifficulty(iq.difficulty()));
                q.setServiceList(QuestionRules.cleanServices(iq.services()));
                q.setReferenceUrl(QuestionRules.checkUrl(iq.referenceUrl(), "Reference link"));
                q.setImageUrl(QuestionRules.checkUrl(iq.imageUrl(), "Image link"));
            } catch (ApiException e) {
                throw ApiException.badRequest(where + e.getMessage());
            }
            int o = 0;
            for (ImportOption io : iq.options()) {
                AnswerOption opt = new AnswerOption(io.text().trim(), io.correct(), o++);
                opt.setExplanation(io.explanation());
                q.addOption(opt);
            }
            built.add(q);
        }

        if (req.replaceExisting()) {
            for (Question old : questions.findByMockTestIdOrderByOrderIndexAscIdAsc(testId)) {
                deleteQuestionInternal(old);
            }
            questions.flush();
        }
        int order = questions.findMaxOrderIndex(testId);
        for (Question q : built) {
            q.setOrderIndex(++order);
            t.addQuestion(q);
            questions.save(q);
        }
        return new ImportResult(built.size(), questions.countByMockTestId(testId));
    }

    private void deleteQuestionInternal(Question q) {
        // Remove students' answers to this question first (keeps the foreign keys happy).
        attemptAnswers.deleteAll(attemptAnswers.findByQuestionId(q.getId()));
        attemptAnswers.flush();
        questions.delete(q);
    }

    private void applyQuestion(Question q, Certification cert, QuestionRequest req) {
        QuestionType type = QuestionRules.resolveAndValidate(req.type(), req.text(),
                req.options().stream().map(OptionRequest::text).toList(),
                req.options().stream().map(OptionRequest::correct).toList());

        ExamDomain domain = null;
        if (req.domainId() != null) {
            domain = cert.getDomains().stream().filter(d -> d.getId().equals(req.domainId())).findFirst()
                    .orElseThrow(() -> ApiException.badRequest("Domain does not belong to this certification"));
        }
        q.setText(req.text().trim());
        q.setExplanation(req.explanation() == null ? null : req.explanation().trim());
        q.setType(type);
        q.setDomain(domain);
        q.setDifficulty(req.difficulty());
        q.setServiceList(QuestionRules.cleanServices(req.services()));
        q.setReferenceUrl(QuestionRules.checkUrl(req.referenceUrl(), "Reference link"));
        q.setImageUrl(QuestionRules.checkUrl(req.imageUrl(), "Image link"));

        // Update options in place (keeps ids stable so past attempts still show what was picked).
        Map<Long, AnswerOption> existing = new HashMap<>();
        q.getOptions().forEach(o -> existing.put(o.getId(), o));
        List<AnswerOption> keep = new ArrayList<>();
        int index = 0;
        for (OptionRequest or : req.options()) {
            AnswerOption opt = or.id() == null ? null : existing.remove(or.id());
            if (opt == null) {
                opt = new AnswerOption(or.text().trim(), or.correct(), index);
                q.addOption(opt);
            } else {
                opt.setText(or.text().trim());
                opt.setCorrect(or.correct());
                opt.setOrderIndex(index);
            }
            opt.setExplanation(or.explanation());
            keep.add(opt);
            index++;
        }
        q.getOptions().removeIf(o -> !keep.contains(o));
    }

    // =========================================================== mapping & lookup

    private Certification findCert(Long id) {
        return certifications.findById(id).orElseThrow(() -> ApiException.notFound("Certification"));
    }

    private MockTest findTest(Long id) {
        return mockTests.findById(id).orElseThrow(() -> ApiException.notFound("Mock test"));
    }

    private AdminCertification toAdmin(Certification c) {
        List<AdminDomain> domains = c.getDomains().stream()
                .map(d -> new AdminDomain(d.getId(), d.getName(), d.getWeightPercent(),
                        d.getId() == null ? 0 : questions.countByDomainId(d.getId())))
                .toList();
        Long id = c.getId();
        return new AdminCertification(id, c.getCode(), c.getName(), c.getLevel(), c.getDescription(),
                c.getDurationMinutes(), c.getQuestionsPerTest(), c.getPassingScore(), c.isActive(), domains,
                id == null ? 0 : mockTests.countByCertificationId(id),
                id == null ? 0 : questions.countByMockTestCertificationId(id),
                id == null ? 0 : attempts.countByCertificationId(id),
                c.getCreatedAt());
    }

    private AdminMockTest toAdmin(MockTest t) {
        Certification c = t.getCertification();
        Long id = t.getId();
        return new AdminMockTest(id, c.getId(), c.getCode(), c.getName(), t.getTitle(), t.getDescription(),
                t.isPublished(),
                id == null ? 0 : questions.countByMockTestId(id),
                c.getQuestionsPerTest(),
                id == null ? 0 : attempts.countByMockTestId(id),
                t.getCreatedAt(), t.getUpdatedAt());
    }

    static AdminQuestion toAdminQuestion(Question q) {
        return new AdminQuestion(q.getId(), q.getOrderIndex(),
                q.getDomain() == null ? null : q.getDomain().getId(),
                q.getDomain() == null ? null : q.getDomain().getName(),
                q.getType(), q.getText(), q.getExplanation(), q.getDifficulty(), q.serviceList(),
                q.getReferenceUrl(), q.getImageUrl(),
                q.getOptions().stream()
                        .map(o -> new AdminOption(o.getId(), o.getText(), o.isCorrect(), o.getExplanation())).toList());
    }
}
