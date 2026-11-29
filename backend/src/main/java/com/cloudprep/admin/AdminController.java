package com.cloudprep.admin;

import com.cloudprep.admin.AdminDtos.*;
import com.cloudprep.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Everything under /api/admin requires ROLE_ADMIN (see SecurityConfig). */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminCatalogService catalog;
    private final AdminUserService userService;

    public AdminController(AdminCatalogService catalog, AdminUserService userService) {
        this.catalog = catalog;
        this.userService = userService;
    }

    // ---------- dashboard ----------

    @GetMapping("/stats")
    public AdminStats stats() {
        return userService.stats();
    }

    // ---------- certifications ----------

    @GetMapping("/certifications")
    public List<AdminCertification> certifications() {
        return catalog.listCertifications();
    }

    @GetMapping("/certifications/{id}")
    public AdminCertification certification(@PathVariable Long id) {
        return catalog.getCertification(id);
    }

    @PostMapping("/certifications")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminCertification createCertification(@Valid @RequestBody CertificationRequest req) {
        return catalog.createCertification(req);
    }

    @PutMapping("/certifications/{id}")
    public AdminCertification updateCertification(@PathVariable Long id, @Valid @RequestBody CertificationRequest req) {
        return catalog.updateCertification(id, req);
    }

    @DeleteMapping("/certifications/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCertification(@PathVariable Long id) {
        catalog.deleteCertification(id);
    }

    // ---------- mock tests ----------

    @GetMapping("/certifications/{certId}/tests")
    public List<AdminMockTest> tests(@PathVariable Long certId) {
        return catalog.listTests(certId);
    }

    @PostMapping("/certifications/{certId}/tests")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminMockTest createTest(@PathVariable Long certId, @Valid @RequestBody MockTestRequest req) {
        return catalog.createTest(certId, req);
    }

    @GetMapping("/tests/{testId}")
    public AdminMockTestDetail test(@PathVariable Long testId) {
        return catalog.getTest(testId);
    }

    @PutMapping("/tests/{testId}")
    public AdminMockTest updateTest(@PathVariable Long testId, @Valid @RequestBody MockTestRequest req) {
        return catalog.updateTest(testId, req);
    }

    @PostMapping("/tests/{testId}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminMockTest duplicateTest(@PathVariable Long testId) {
        return catalog.duplicateTest(testId);
    }

    @DeleteMapping("/tests/{testId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTest(@PathVariable Long testId) {
        catalog.deleteTest(testId);
    }

    // ---------- questions ----------

    @PostMapping("/tests/{testId}/questions")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminQuestion createQuestion(@PathVariable Long testId, @Valid @RequestBody QuestionRequest req) {
        return catalog.createQuestion(testId, req);
    }

    @PostMapping("/tests/{testId}/questions/import")
    public ImportResult importQuestions(@PathVariable Long testId, @Valid @RequestBody ImportRequest req) {
        return catalog.importQuestions(testId, req);
    }

    @PutMapping("/questions/{questionId}")
    public AdminQuestion updateQuestion(@PathVariable Long questionId, @Valid @RequestBody QuestionRequest req) {
        return catalog.updateQuestion(questionId, req);
    }

    @DeleteMapping("/questions/{questionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteQuestion(@PathVariable Long questionId) {
        catalog.deleteQuestion(questionId);
    }

    // ---------- users ----------

    @GetMapping("/users")
    public List<AdminUser> users() {
        return userService.listUsers();
    }

    @PatchMapping("/users/{userId}/role")
    public AdminUser changeRole(@AuthenticationPrincipal AuthUser me, @PathVariable Long userId,
                                @Valid @RequestBody RoleRequest req) {
        return userService.changeRole(me.id(), userId, req.role());
    }
}
