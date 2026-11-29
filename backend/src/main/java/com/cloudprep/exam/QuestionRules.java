package com.cloudprep.exam;

import com.cloudprep.common.ApiException;

import java.util.List;

/** Validation rules shared by the admin editor, JSON import and the seeder. */
public final class QuestionRules {

    public static final int MIN_OPTIONS = 2;
    public static final int MAX_OPTIONS = 8;

    private QuestionRules() {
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
