package com.cloudprep;

import com.cloudprep.auth.TokenType;
import com.cloudprep.auth.VerificationTokenRepository;
import com.cloudprep.exam.Question;
import com.cloudprep.exam.QuestionRepository;
import com.cloudprep.user.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Register -> verify email -> login -> take the seeded CLF-C02 test with every answer correct -> 1000/1000.
 * Also checks that admin endpoints are protected.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FullFlowIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired VerificationTokenRepository tokens;
    @Autowired QuestionRepository questions;
    @Autowired TransactionTemplate tx;

    @Test
    void studentCanRegisterVerifyAndPassTheSeededTest() throws Exception {
        // register
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("fullName", "Asha Student", "email", "asha@example.com", "password", "secret123"))))
                .andExpect(status().isCreated());

        // login is blocked until the email is verified
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("email", "asha@example.com", "password", "secret123"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        // verify with the token that was "emailed"
        Long userId = users.findByEmailIgnoreCase("asha@example.com").orElseThrow().getId();
        String token = tokens.findFirstByUserIdAndTypeOrderByCreatedAtDesc(userId, TokenType.EMAIL_VERIFICATION)
                .orElseThrow().getToken();
        String jwt = read(mvc.perform(post("/api/auth/verify-email").contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("token", token))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString()).get("token").asText();

        // catalog has the seeded Cloud Practitioner certification
        JsonNode certs = read(mvc.perform(get("/api/certifications").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(certs.get(0).get("code").asText()).isEqualTo("CLF-C02");
        long certId = certs.get(0).get("id").asLong();

        JsonNode detail = read(mvc.perform(get("/api/certifications/" + certId).header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long testId = detail.get("tests").get(0).get("id").asLong();
        assertThat(detail.get("tests").get(0).get("questionCount").asInt()).isEqualTo(65);

        // start an exam-mode attempt
        JsonNode session = read(mvc.perform(post("/api/attempts").header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("mockTestId", testId, "mode", "EXAM"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.questions.length()").value(65))
                .andExpect(jsonPath("$.questions[0].correctOptionIds").doesNotExist())
                .andReturn().getResponse().getContentAsString());
        long attemptId = session.get("id").asLong();

        // answer every question correctly
        for (JsonNode q : session.get("questions")) {
            long qid = q.get("questionId").asLong();
            List<Long> correct = tx.execute(s -> {
                Question question = questions.findById(qid).orElseThrow();
                return question.getOptions().stream().filter(o -> o.isCorrect()).map(o -> o.getId()).toList();
            });
            mvc.perform(put("/api/attempts/" + attemptId + "/questions/" + qid)
                            .header("Authorization", "Bearer " + jwt).contentType(MediaType.APPLICATION_JSON)
                            .content(body(Map.of("selectedOptionIds", correct))))
                    .andExpect(status().isOk());
        }

        mvc.perform(post("/api/attempts/" + attemptId + "/submit").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.correctCount").value(65))
                .andExpect(jsonPath("$.summary.scaledScore").value(1000))
                .andExpect(jsonPath("$.summary.passed").value(true))
                .andExpect(jsonPath("$.domainScores.length()").value(4));

        // students can't reach admin endpoints
        mvc.perform(get("/api/admin/stats").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanLogInAndSeeStats() throws Exception {
        String jwt = read(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("email", "admin@cloudprep.dev", "password", "Admin@12345"))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString()).get("token").asText();

        mvc.perform(get("/api/admin/stats").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.certifications").value(1))
                .andExpect(jsonPath("$.questions").value(65));
    }

    @Test
    void anonymousRequestsAreRejected() throws Exception {
        mvc.perform(get("/api/dashboard")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/public/certifications")).andExpect(status().isOk());
    }

    private String body(Object o) throws Exception {
        return json.writeValueAsString(o);
    }

    private JsonNode read(String s) throws Exception {
        return json.readTree(s);
    }
}
