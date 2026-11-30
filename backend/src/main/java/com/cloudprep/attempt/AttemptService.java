package com.cloudprep.attempt;

import com.cloudprep.attempt.AttemptDtos.*;
import com.cloudprep.common.ApiException;
import com.cloudprep.exam.*;
import com.cloudprep.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
public class AttemptService {

    /** Extra time accepted after the deadline to absorb network latency. */
    static final Duration GRACE = Duration.ofSeconds(30);

    private final AttemptRepository attempts;
    private final MockTestRepository mockTests;
    private final QuestionRepository questions;
    private final UserRepository users;
    private final AttemptAnswerRepository attemptAnswers;

    public AttemptService(AttemptRepository attempts, MockTestRepository mockTests, QuestionRepository questions,
                          UserRepository users, AttemptAnswerRepository attemptAnswers) {
        this.attempts = attempts;
        this.mockTests = mockTests;
        this.questions = questions;
        this.users = users;
        this.attemptAnswers = attemptAnswers;
    }

    // ------------------------------------------------------------------ taking a test

    /** Starts a new attempt, or resumes the unfinished one for the same test and mode. */
    @Transactional
    public AttemptSession start(Long userId, StartAttemptRequest req) {
        MockTest test = mockTests.findById(req.mockTestId())
                .filter(t -> t.isPublished() && t.getCertification().isActive())
                .orElseThrow(() -> ApiException.notFound("Mock test"));

        Optional<Attempt> unfinished = attempts.findFirstByUserIdAndMockTestIdAndModeAndStatusOrderByStartedAtDesc(
                userId, test.getId(), req.mode(), AttemptStatus.IN_PROGRESS);
        if (unfinished.isPresent()) {
            Attempt a = unfinished.get();
            if (!isExpired(a)) {
                return toSession(a);
            }
            finish(a, true);
        }

        List<Question> list = new ArrayList<>(questions.findByMockTestIdOrderByOrderIndexAscIdAsc(test.getId()));
        if (list.isEmpty()) {
            throw ApiException.badRequest("This test has no questions yet.");
        }
        Collections.shuffle(list);

        Attempt attempt = new Attempt();
        attempt.setUser(users.getReferenceById(userId));
        attempt.setMockTest(test);
        attempt.setMode(req.mode());
        attempt.setTotalQuestions(list.size());
        if (req.mode() == AttemptMode.EXAM) {
            attempt.setDeadline(attempt.getStartedAt().plus(Duration.ofMinutes(test.getCertification().getDurationMinutes())));
        }
        for (int i = 0; i < list.size(); i++) {
            Question q = list.get(i);
            AttemptAnswer ans = new AttemptAnswer(q, i + 1);
            List<Long> ids = new ArrayList<>(q.getOptions().stream().map(AnswerOption::getId).toList());
            Collections.shuffle(ids);
            ans.setOptionOrder(joinIds(ids));
            attempt.addAnswer(ans);
        }
        attempts.save(attempt);
        return toSession(attempt);
    }

    @Transactional
    public AttemptSession getSession(Long userId, Long attemptId) {
        Attempt a = owned(userId, attemptId);
        if (a.isInProgress() && isExpired(a)) {
            finish(a, true);
        }
        return toSession(a);
    }

    // noRollbackFor: when time is up we auto-submit AND report TIME_UP; the submit must still be saved.
    @Transactional(noRollbackFor = ApiException.class)
    public SavedAnswer saveAnswer(Long userId, Long attemptId, Long questionId, SaveAnswerRequest req) {
        AttemptAnswer answer = answerInProgress(userId, attemptId, questionId);
        Attempt a = answer.getAttempt();

        if (req.selectedOptionIds() != null) {
            if (a.getMode() == AttemptMode.PRACTICE && answer.isChecked()) {
                throw ApiException.conflict("ANSWER_LOCKED", "You already checked this answer.");
            }
            Question q = answer.getQuestion();
            Set<Long> valid = new HashSet<>();
            q.getOptions().forEach(o -> valid.add(o.getId()));
            Set<Long> selected = new LinkedHashSet<>(req.selectedOptionIds());
            if (!valid.containsAll(selected)) {
                throw ApiException.badRequest("Invalid option for this question");
            }
            if (q.getType() == QuestionType.SINGLE && selected.size() > 1) {
                throw ApiException.badRequest("Select only one option");
            }
            if (q.getType() == QuestionType.MULTIPLE && selected.size() > q.correctCount()) {
                throw ApiException.badRequest("Select at most " + q.correctCount() + " options");
            }
            answer.setSelectedOptionIds(selected);
            answer.setAnsweredAt(Instant.now());
        }
        if (req.flagged() != null) {
            answer.setFlagged(req.flagged());
        }
        if (req.timeSpentSeconds() != null && req.timeSpentSeconds() > 0) {
            // Clamp so a tab left open overnight can't distort the stats.
            answer.addTimeSpent(Math.min(req.timeSpentSeconds(), 3600));
        }
        return new SavedAnswer(questionId, new LinkedHashSet<>(answer.getSelectedOptionIds()), answer.isFlagged());
    }

    /** Practice mode: grade one question now and reveal the answer + explanation. */
    @Transactional(noRollbackFor = ApiException.class)
    public CheckResult check(Long userId, Long attemptId, Long questionId) {
        AttemptAnswer answer = answerInProgress(userId, attemptId, questionId);
        Attempt a = answer.getAttempt();
        if (a.getMode() != AttemptMode.PRACTICE) {
            throw ApiException.badRequest("Answers can only be checked in practice mode");
        }
        if (!answer.isAnswered()) {
            throw ApiException.badRequest("Select an answer first");
        }
        Question q = answer.getQuestion();
        boolean correct = grade(answer);
        answer.setChecked(true);
        answer.setCorrect(correct);
        List<OptionNote> notes = orderedOptions(answer).stream()
                .map(o -> new OptionNote(o.getId(), o.getExplanation())).toList();
        return new CheckResult(questionId, correct, q.correctOptionIds(), q.getExplanation(), notes, q.getReferenceUrl(),
                q.serviceList());
    }

    @Transactional
    public AttemptResult submit(Long userId, Long attemptId) {
        Attempt a = owned(userId, attemptId);
        if (a.isInProgress()) {
            finish(a, isExpired(a));
        }
        return toResult(a);
    }

    // ------------------------------------------------------------------ results & history

    @Transactional
    public AttemptResult result(Long userId, Long attemptId) {
        Attempt a = owned(userId, attemptId);
        if (a.isInProgress()) {
            if (!isExpired(a)) {
                throw ApiException.conflict("NOT_SUBMITTED", "This attempt is still in progress.");
            }
            finish(a, true);
        }
        return toResult(a);
    }

    @Transactional(readOnly = true)
    public List<AttemptSummary> history(Long userId) {
        return attempts.findByUserIdOrderByStartedAtDesc(userId).stream().map(AttemptSummary::from).toList();
    }

    /** Lets a student throw away an unfinished attempt. */
    @Transactional
    public void abandon(Long userId, Long attemptId) {
        Attempt a = owned(userId, attemptId);
        if (!a.isInProgress()) {
            throw ApiException.badRequest("Only unfinished attempts can be discarded");
        }
        attempts.delete(a);
    }

    // ------------------------------------------------------------------ internals

    private Attempt owned(Long userId, Long attemptId) {
        return attempts.findWithAnswers(attemptId)
                .filter(a -> a.getUser().getId().equals(userId))
                .orElseThrow(() -> ApiException.notFound("Attempt"));
    }

    /** Loads one answer of an unfinished attempt owned by the user (1 query instead of loading all 65). */
    private AttemptAnswer answerInProgress(Long userId, Long attemptId, Long questionId) {
        AttemptAnswer answer = attemptAnswers.findInAttempt(attemptId, questionId)
                .filter(x -> x.getAttempt().getUser().getId().equals(userId))
                .orElseThrow(() -> ApiException.notFound("Question in this attempt"));
        Attempt a = answer.getAttempt();
        if (!a.isInProgress()) {
            throw ApiException.conflict("ALREADY_SUBMITTED", "This attempt has already been submitted.");
        }
        if (isExpired(a)) {
            finish(a, true); // committed thanks to noRollbackFor on the callers
            throw new ApiException(HttpStatus.CONFLICT, "TIME_UP", "Time is up. Your test has been submitted.");
        }
        return answer;
    }

    private boolean isExpired(Attempt a) {
        return a.getDeadline() != null && Instant.now().isAfter(a.getDeadline().plus(GRACE));
    }

    static boolean grade(AttemptAnswer answer) {
        Set<Long> correct = answer.getQuestion().correctOptionIds();
        return !answer.getSelectedOptionIds().isEmpty() && answer.getSelectedOptionIds().equals(correct);
    }

    /** AWS reports a scaled score of 100-1000. This is a linear estimate from the percentage. */
    static int scaledScore(int correct, int total) {
        if (total == 0) return 100;
        return (int) Math.round(100 + 900.0 * correct / total);
    }

    private void finish(Attempt a, boolean auto) {
        int correct = 0;
        for (AttemptAnswer ans : a.getAnswers()) {
            boolean ok = grade(ans);
            ans.setCorrect(ok);
            if (ok) correct++;
        }
        int total = a.getAnswers().size();
        a.setTotalQuestions(total);
        a.setCorrectCount(correct);
        a.setScorePercent(total == 0 ? 0.0 : Math.round(1000.0 * correct / total) / 10.0);
        int scaled = scaledScore(correct, total);
        a.setScaledScore(scaled);
        a.setPassed(scaled >= a.getMockTest().getCertification().getPassingScore());
        a.setStatus(AttemptStatus.SUBMITTED);
        a.setAutoSubmitted(auto);
        Instant now = Instant.now();
        a.setSubmittedAt(auto && a.getDeadline() != null && now.isAfter(a.getDeadline()) ? a.getDeadline() : now);
    }

    private AttemptSession toSession(Attempt a) {
        MockTest test = a.getMockTest();
        Certification cert = test.getCertification();
        boolean practice = a.getMode() == AttemptMode.PRACTICE;
        Instant now = Instant.now();
        Long remaining = a.getDeadline() == null ? null : Math.max(0, Duration.between(now, a.getDeadline()).getSeconds());

        List<SessionQuestion> qs = a.getAnswers().stream().map(ans -> {
            Question q = ans.getQuestion();
            boolean reveal = practice && ans.isChecked();
            return new SessionQuestion(
                    q.getId(), ans.getPosition(), q.getText(), q.getType(), q.correctCount(),
                    domainName(q),
                    orderedOptions(ans).stream()
                            .map(o -> new SessionOption(o.getId(), o.getText(), reveal ? o.getExplanation() : null)).toList(),
                    new LinkedHashSet<>(ans.getSelectedOptionIds()),
                    ans.isFlagged(),
                    ans.isChecked(),
                    reveal ? ans.getCorrect() : null,
                    reveal ? q.correctOptionIds() : null,
                    reveal ? q.getExplanation() : null,
                    practice ? q.getDifficulty() : null,
                    reveal ? q.serviceList() : List.of(), // service names would give the answer away
                    q.getImageUrl(),
                    reveal ? q.getReferenceUrl() : null,
                    ans.getTimeSpentSeconds());
        }).toList();

        return new AttemptSession(a.getId(), a.getMode(), a.getStatus(), test.getId(), test.getTitle(),
                cert.getCode(), cert.getName(), a.getStartedAt(), a.getDeadline(), now, remaining,
                a.getTotalQuestions(), qs);
    }

    private AttemptResult toResult(Attempt a) {
        Map<String, int[]> byDomain = new LinkedHashMap<>();
        // Keep the exam-guide order of domains.
        a.getMockTest().getCertification().getDomains().forEach(d -> byDomain.put(d.getName(), new int[2]));

        Map<Difficulty, int[]> byDifficulty = new EnumMap<>(Difficulty.class);
        long timeSum = 0;
        int timed = 0;
        int unanswered = 0;
        List<ReviewQuestion> review = new ArrayList<>();
        for (AttemptAnswer ans : a.getAnswers()) {
            Question q = ans.getQuestion();
            boolean correct = Boolean.TRUE.equals(ans.getCorrect());
            if (!ans.isAnswered()) unanswered++;
            int[] counts = byDomain.computeIfAbsent(domainName(q), k -> new int[2]);
            counts[0]++;
            if (correct) counts[1]++;
            if (q.getDifficulty() != null) {
                int[] d = byDifficulty.computeIfAbsent(q.getDifficulty(), k -> new int[2]);
                d[0]++;
                if (correct) d[1]++;
            }
            if (ans.getTimeSpentSeconds() > 0) {
                timeSum += ans.getTimeSpentSeconds();
                timed++;
            }
            review.add(new ReviewQuestion(q.getId(), ans.getPosition(), q.getText(), q.getType(), domainName(q),
                    orderedOptions(ans).stream()
                            .map(o -> new ReviewOption(o.getId(), o.getText(), o.isCorrect(), o.getExplanation())).toList(),
                    new LinkedHashSet<>(ans.getSelectedOptionIds()), ans.isAnswered(), correct, ans.isFlagged(),
                    q.getExplanation(), q.getDifficulty(), q.serviceList(), q.getImageUrl(), q.getReferenceUrl(),
                    ans.getTimeSpentSeconds()));
        }

        List<DomainScore> domainScores = new ArrayList<>();
        byDomain.forEach((name, c) -> {
            if (c[0] > 0) {
                domainScores.add(new DomainScore(name, c[0], c[1], Math.round(1000.0 * c[1] / c[0]) / 10.0));
            }
        });

        List<DifficultyScore> difficultyScores = new ArrayList<>();
        byDifficulty.forEach((d, c) ->
                difficultyScores.add(new DifficultyScore(d, c[0], c[1], Math.round(1000.0 * c[1] / c[0]) / 10.0)));

        int correctCount = a.getCorrectCount() == null ? 0 : a.getCorrectCount();
        long taken = a.getSubmittedAt() == null ? 0 : Duration.between(a.getStartedAt(), a.getSubmittedAt()).getSeconds();
        return new AttemptResult(AttemptSummary.from(a), a.getMockTest().getCertification().getPassingScore(),
                Math.max(0, taken), a.isAutoSubmitted(), a.getTotalQuestions() - correctCount - unanswered, unanswered,
                domainScores, difficultyScores, timed == 0 ? 0 : Math.round((double) timeSum / timed), review);
    }

    /** Options in the order this attempt shows them (shuffled at start; original order for older attempts). */
    private static List<AnswerOption> orderedOptions(AttemptAnswer ans) {
        List<AnswerOption> options = ans.getQuestion().getOptions();
        String order = ans.getOptionOrder();
        if (order == null || order.isBlank()) return options;
        Map<Long, Integer> rank = new HashMap<>();
        String[] parts = order.split(",");
        for (int i = 0; i < parts.length; i++) {
            try {
                rank.put(Long.parseLong(parts[i].trim()), i);
            } catch (NumberFormatException ignored) {
                // corrupt entry: fall back to original position below
            }
        }
        List<AnswerOption> sorted = new ArrayList<>(options);
        // Options added after the attempt started go last, in their original order.
        sorted.sort(Comparator.comparingInt(o -> rank.getOrDefault(o.getId(), Integer.MAX_VALUE)));
        return sorted;
    }

    private static String joinIds(List<Long> ids) {
        StringBuilder sb = new StringBuilder();
        for (Long id : ids) {
            if (sb.length() > 0) sb.append(',');
            sb.append(id);
        }
        return sb.toString();
    }

    private static String domainName(Question q) {
        return q.getDomain() == null ? "General" : q.getDomain().getName();
    }
}
