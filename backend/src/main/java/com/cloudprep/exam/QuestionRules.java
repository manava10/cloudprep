package com.cloudprep.exam;

import com.cloudprep.common.ApiException;

import java.util.List;

/** Validation rules shared by the admin editor, JSON import and the seeder. */
public final class QuestionRules {

    public static final int MIN_OPTIONS = 2;
    public static final int MAX_OPTIONS = 8;

    private QuestionRules() {
    }

    /** Accepts null/blank (no link) or an absolute http(s) URL; anything else (javascript:, data:) is rejected. */
    public static String checkUrl(String url, String label) {
        if (url == null || url.isBlank()) return null;
        String u = url.trim();
        String lower = u.toLowerCase();
        if (!(lower.startsWith("https://") || lower.startsWith("http://")) || u.length() > 1000 || u.contains(" ")) {
            throw ApiException.badRequest(label + " must be a full http(s) link");
        }
        return u;
    }

    /** Parses EASY / medium / "Hard" etc. Null or blank means "not set". */
    public static Difficulty parseDifficulty(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return Difficulty.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("Difficulty must be EASY, MEDIUM or HARD (got '" + value + "')");
        }
    }

    /** Trims, drops blanks and duplicates, and caps tag length so the column can't overflow. */
    public static List<String> cleanServices(List<String> services) {
        if (services == null) return List.of();
        List<String> out = new java.util.ArrayList<>();
        for (String s : services) {
            if (s == null) continue;
            String t = s.trim().replace(",", " ");
            if (t.isEmpty()) continue;
            if (t.length() > 60) throw ApiException.badRequest("Service tag is too long: '" + t + "'");
            if (out.stream().noneMatch(x -> x.equalsIgnoreCase(t))) out.add(t);
        }
        if (out.size() > 8) throw ApiException.badRequest("Use at most 8 service tags per question");
        return out;
    }

    /**
     * Works out the question type from the number of correct options when {@code requested} is null,
     * and checks that the options are consistent with the type.
     */
    public static QuestionType resolveAndValidate(QuestionType requested, String text, List<String> optionTexts,
                                                  List<Boolean> correctFlags) {
        if (text == null || text.isBlank()) {
            throw ApiException.badRequest("Question text is required");
        }
        int n = optionTexts.size();
        if (n < MIN_OPTIONS || n > MAX_OPTIONS) {
            throw ApiException.badRequest("A question needs between " + MIN_OPTIONS + " and " + MAX_OPTIONS + " options");
        }
        for (String o : optionTexts) {
            if (o == null || o.isBlank()) {
                throw ApiException.badRequest("Option text cannot be empty");
            }
        }
        long correct = correctFlags.stream().filter(Boolean.TRUE::equals).count();
        if (correct == 0) {
            throw ApiException.badRequest("Mark at least one option as correct");
        }
        QuestionType type = requested != null ? requested : (correct > 1 ? QuestionType.MULTIPLE : QuestionType.SINGLE);
        if (type == QuestionType.SINGLE && correct != 1) {
            throw ApiException.badRequest("A single-answer question must have exactly one correct option");
        }
        if (type == QuestionType.MULTIPLE && correct < 2) {
            throw ApiException.badRequest("A multiple-response question must have at least two correct options");
        }
        if (type == QuestionType.MULTIPLE && correct >= n) {
            throw ApiException.badRequest("At least one option must be incorrect");
        }
        return type;
    }
}
