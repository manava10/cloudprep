package com.cloudprep.config;

import com.cloudprep.exam.*;
import com.cloudprep.user.Role;
import com.cloudprep.user.User;
import com.cloudprep.user.UserRepository;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Runs on startup:
 * 1. creates the first admin account (from app.admin.*) if missing;
 * 2. loads every certification in classpath:seed/*.json whose code is not in the database yet.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository users;
    private final CertificationRepository certifications;
    private final MockTestRepository mockTests;
    private final QuestionRepository questions;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper mapper;

    @Value("${app.admin.name}")
    private String adminName;
    @Value("${app.admin.email}")
    private String adminEmail;
    @Value("${app.admin.password}")
    private String adminPassword;
    @Value("${app.seed.enabled}")
    private boolean seedEnabled;

    public DataSeeder(UserRepository users, CertificationRepository certifications, MockTestRepository mockTests,
                      QuestionRepository questions, PasswordEncoder passwordEncoder, ObjectMapper mapper) {
        this.users = users;
        this.certifications = certifications;
        this.mockTests = mockTests;
        this.questions = questions;
        this.passwordEncoder = passwordEncoder;
        this.mapper = mapper.copy().configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    // ----- JSON shape of a seed file -----
    record SeedOption(String text, boolean correct, String explanation) {
    }

    record SeedQuestion(String domain, QuestionType type, String text, String explanation, String difficulty,
                        List<String> services, String referenceUrl, String imageUrl, List<SeedOption> options) {
    }

    record SeedTest(String title, String description, Boolean published, List<SeedQuestion> questions) {
    }

    record SeedDomain(String name, int weightPercent) {
    }

    record SeedCertification(String code, String name, String level, String description, int durationMinutes,
                             int questionsPerTest, int passingScore, List<SeedDomain> domains, List<SeedTest> tests) {
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        seedAdmin();
        if (seedEnabled) {
            seedCertifications();
        }
    }

    private void seedAdmin() {
        String email = adminEmail.trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
            return;
        }
        User admin = new User();
        admin.setFullName(adminName);
        admin.setEmail(email);
        admin.setPasswordHash(passwordEncoder.encode(adminPassword));
        admin.setRole(Role.ADMIN);
        admin.setEmailVerified(true);
        users.save(admin);
        log.info("Created admin account {} (change the password after first login)", email);
    }

    private void seedCertifications() throws Exception {
        Resource[] files = new PathMatchingResourcePatternResolver().getResources("classpath:seed/*.json");
        for (Resource file : files) {
            SeedCertification seed;
            try (InputStream in = file.getInputStream()) {
                seed = mapper.readValue(in, SeedCertification.class);
            }
            var existing = certifications.findByCodeIgnoreCase(seed.code());
            if (existing.isPresent()) {
                backfill(existing.get(), seed);
            } else {
                importCertification(seed);
            }
        }
    }

    private void importCertification(SeedCertification seed) {
        Certification cert = new Certification();
        cert.setCode(seed.code());
        cert.setName(seed.name());
        cert.setLevel(seed.level() == null ? "FOUNDATIONAL" : seed.level());
        cert.setDescription(seed.description());
        cert.setDurationMinutes(seed.durationMinutes());
        cert.setQuestionsPerTest(seed.questionsPerTest());
        cert.setPassingScore(seed.passingScore());
        int i = 0;
        for (SeedDomain d : seed.domains()) {
            cert.addDomain(new ExamDomain(d.name(), d.weightPercent(), i++));
        }
        certifications.save(cert);

        Map<String, ExamDomain> byName = new HashMap<>();
        cert.getDomains().forEach(d -> byName.put(d.getName().toLowerCase(), d));

        int questionTotal = 0;
        for (SeedTest st : seed.tests()) {
            MockTest test = new MockTest();
            test.setCertification(cert);
            test.setTitle(st.title());
            test.setDescription(st.description());
            test.setPublished(st.published() == null || st.published());
            int order = 1;
            for (SeedQuestion sq : st.questions()) {
                List<String> texts = sq.options().stream().map(SeedOption::text).toList();
                List<Boolean> flags = sq.options().stream().map(SeedOption::correct).toList();
                QuestionType type = QuestionRules.resolveAndValidate(sq.type(), sq.text(), texts, flags);
                Question q = new Question();
                q.setText(sq.text().trim());
                q.setExplanation(sq.explanation());
                q.setType(type);
                q.setOrderIndex(order++);
                q.setDomain(sq.domain() == null ? null : byName.get(sq.domain().toLowerCase()));
                applyExtras(q, sq);
                int o = 0;
                for (SeedOption so : sq.options()) {
                    AnswerOption opt = new AnswerOption(so.text().trim(), so.correct(), o++);
                    opt.setExplanation(so.explanation());
                    q.addOption(opt);
                }
                test.addQuestion(q);
                questionTotal++;
            }
            mockTests.save(test);
        }
        log.info("Seeded certification {} with {} test(s) and {} questions", seed.code(), seed.tests().size(), questionTotal);
    }

    private static void applyExtras(Question q, SeedQuestion sq) {
        q.setDifficulty(QuestionRules.parseDifficulty(sq.difficulty()));
        q.setServiceList(QuestionRules.cleanServices(sq.services()));
        q.setReferenceUrl(QuestionRules.checkUrl(sq.referenceUrl(), "Reference link"));
        q.setImageUrl(QuestionRules.checkUrl(sq.imageUrl(), "Image link"));
    }

    /**
     * The certification was seeded by an older version: fill in difficulty, service tags, links and
     * per-option notes on matching questions. Only empty fields are filled, so admin edits are kept.
     * Questions are matched by test title + question text, options by text.
     */
    private void backfill(Certification cert, SeedCertification seed) {
        int updated = 0;
        for (MockTest test : mockTests.findByCertificationIdOrderByIdAsc(cert.getId())) {
            SeedTest st = seed.tests().stream().filter(t -> t.title().equalsIgnoreCase(test.getTitle())).findFirst().orElse(null);
            if (st == null) continue;
            Map<String, SeedQuestion> byText = new HashMap<>();
            st.questions().forEach(sq -> byText.put(norm(sq.text()), sq));
            for (Question q : questions.findByMockTestIdOrderByOrderIndexAscIdAsc(test.getId())) {
                SeedQuestion sq = byText.get(norm(q.getText()));
                if (sq == null) continue;
                boolean changed = false;
                if (q.getDifficulty() == null && sq.difficulty() != null) {
                    q.setDifficulty(QuestionRules.parseDifficulty(sq.difficulty()));
                    changed = true;
                }
                if (q.serviceList().isEmpty() && sq.services() != null && !sq.services().isEmpty()) {
                    q.setServiceList(QuestionRules.cleanServices(sq.services()));
                    changed = true;
                }
                if (q.getReferenceUrl() == null && sq.referenceUrl() != null) {
                    q.setReferenceUrl(QuestionRules.checkUrl(sq.referenceUrl(), "Reference link"));
                    changed = true;
                }
                if (q.getImageUrl() == null && sq.imageUrl() != null) {
                    q.setImageUrl(QuestionRules.checkUrl(sq.imageUrl(), "Image link"));
                    changed = true;
                }
                Map<String, SeedOption> opts = new HashMap<>();
                sq.options().forEach(so -> opts.put(norm(so.text()), so));
                for (AnswerOption o : q.getOptions()) {
                    SeedOption so = opts.get(norm(o.getText()));
                    if (o.getExplanation() == null && so != null && so.explanation() != null) {
                        o.setExplanation(so.explanation());
                        changed = true;
                    }
                }
                if (changed) updated++;
            }
        }
        if (updated > 0) {
            log.info("Added study details to {} existing {} question(s)", updated, cert.getCode());
        }
    }

    private static String norm(String s) {
        return s == null ? "" : s.trim().replaceAll("\\s+", " ").toLowerCase();
    }
}
