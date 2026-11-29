package com.cloudprep.admin;

import com.cloudprep.admin.AdminDtos.*;
import com.cloudprep.attempt.Attempt;
import com.cloudprep.attempt.AttemptRepository;
import com.cloudprep.attempt.AttemptStatus;
import com.cloudprep.common.ApiException;
import com.cloudprep.exam.CertificationRepository;
import com.cloudprep.exam.MockTestRepository;
import com.cloudprep.exam.QuestionRepository;
import com.cloudprep.user.Role;
import com.cloudprep.user.User;
import com.cloudprep.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class AdminUserService {

    private final UserRepository users;
    private final AttemptRepository attempts;
    private final CertificationRepository certifications;
    private final MockTestRepository mockTests;
    private final QuestionRepository questions;

    public AdminUserService(UserRepository users, AttemptRepository attempts, CertificationRepository certifications,
                            MockTestRepository mockTests, QuestionRepository questions) {
        this.users = users;
        this.attempts = attempts;
        this.certifications = certifications;
        this.mockTests = mockTests;
        this.questions = questions;
    }

    @Transactional(readOnly = true)
    public List<AdminUser> listUsers() {
        return users.findAllByOrderByCreatedAtDesc().stream().map(this::toAdmin).toList();
    }

    public AdminUser changeRole(Long currentAdminId, Long userId, Role role) {
        if (currentAdminId.equals(userId)) {
            throw ApiException.badRequest("You can't change your own role");
        }
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (role == Role.ADMIN && !u.isEmailVerified()) {
            throw ApiException.badRequest("Only verified users can become admins");
        }
        u.setRole(role);
        return toAdmin(u);
    }

    @Transactional(readOnly = true)
    public AdminStats stats() {
        Double avg = attempts.averageScore();
        List<RecentAttempt> recent = attempts.findTop10ByStatusOrderBySubmittedAtDesc(AttemptStatus.SUBMITTED)
                .stream().map(AdminUserService::toRecent).toList();
        return new AdminStats(users.count(), users.countByEmailVerifiedTrue(), certifications.count(),
                mockTests.count(), questions.count(), attempts.count(), attempts.countByStatus(AttemptStatus.SUBMITTED),
                avg == null ? null : Math.round(avg * 10) / 10.0, recent);
    }

    private AdminUser toAdmin(User u) {
        return new AdminUser(u.getId(), u.getFullName(), u.getEmail(), u.getRole(), u.isEmailVerified(),
                u.getCreatedAt(), attempts.countByUserId(u.getId()));
    }

    private static RecentAttempt toRecent(Attempt a) {
        return new RecentAttempt(a.getId(), a.getUser().getFullName(), a.getUser().getEmail(),
                a.getMockTest().getTitle(), a.getMockTest().getCertification().getCode(), a.getMode(),
                a.getScorePercent(), a.getPassed(), a.getSubmittedAt());
    }
}
