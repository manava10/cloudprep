package com.cloudprep.auth;

import com.cloudprep.auth.AuthDtos.*;
import com.cloudprep.common.ApiException;
import com.cloudprep.email.EmailService;
import com.cloudprep.security.JwtService;
import com.cloudprep.user.Role;
import com.cloudprep.user.User;
import com.cloudprep.user.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

@Service
public class AuthService {

    private static final Duration VERIFY_TTL = Duration.ofHours(24);
    private static final Duration RESET_TTL = Duration.ofHours(1);
    /** Minimum gap between two verification emails for the same account. */
    private static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);

    private final UserRepository users;
    private final VerificationTokenRepository tokens;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final String frontendUrl;
    private final SecureRandom random = new SecureRandom();

    public AuthService(UserRepository users, VerificationTokenRepository tokens, PasswordEncoder passwordEncoder,
                       JwtService jwtService, EmailService emailService,
                       @Value("${app.frontend-url}") String frontendUrl) {
        this.users = users;
        this.tokens = tokens;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        // If several origins are configured, links use the first one.
        this.frontendUrl = frontendUrl.split(",")[0].trim().replaceAll("/+$", "");
    }

    @Transactional
    public MessageResponse register(RegisterRequest req) {
        String email = normalize(req.email());
        User existing = users.findByEmailIgnoreCase(email).orElse(null);
        if (existing != null) {
            if (existing.isEmailVerified()) {
                throw ApiException.conflict("EMAIL_TAKEN", "An account with this email already exists. Please log in.");
            }
            // Unverified account: update details and send a fresh link instead of failing.
            existing.setFullName(req.fullName().trim());
            existing.setPasswordHash(passwordEncoder.encode(req.password()));
            issueVerification(existing);
            return new MessageResponse("We sent a new verification link to " + email + ".");
        }
        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(Role.USER);
        users.save(user);
        issueVerification(user);
        return new MessageResponse("Account created. Check " + email + " for a verification link.");
    }

    @Transactional
    public LoginResponse verifyEmail(String token) {
        VerificationToken vt = tokens.findByTokenAndType(token, TokenType.EMAIL_VERIFICATION)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TOKEN",
                        "This verification link is invalid. Request a new one."));
        User user = vt.getUser();
        if (vt.isUsed() || user.isEmailVerified()) {
            if (user.isEmailVerified()) {
                // Already verified (e.g. link clicked twice) - just log them in.
                return loginResponse(user);
            }
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TOKEN", "This verification link was already used.");
        }
        if (vt.isExpired()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOKEN_EXPIRED",
                    "This verification link has expired. Request a new one.");
        }
        vt.setUsedAt(Instant.now());
        user.setEmailVerified(true);
        return loginResponse(user);
    }

    @Transactional
    public MessageResponse resendVerification(String rawEmail) {
        String email = normalize(rawEmail);
        users.findByEmailIgnoreCase(email).ifPresent(user -> {
            if (user.isEmailVerified()) {
                throw ApiException.conflict("ALREADY_VERIFIED", "This email is already verified. Please log in.");
            }
            tokens.findFirstByUserIdAndTypeOrderByCreatedAtDesc(user.getId(), TokenType.EMAIL_VERIFICATION)
                    .filter(t -> t.getCreatedAt().plus(RESEND_COOLDOWN).isAfter(Instant.now()))
                    .ifPresent(t -> {
                        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_SOON",
                                "Please wait a minute before requesting another email.");
                    });
            issueVerification(user);
        });
        // Same answer whether or not the account exists, so emails can't be probed.
        return new MessageResponse("If an unverified account exists for " + email + ", a new link has been sent.");
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest req) {
        User user = users.findByEmailIgnoreCase(normalize(req.email()))
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS",
                        "Incorrect email or password."));
        if (!user.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                    "Please verify your email before logging in.");
        }
        return loginResponse(user);
    }

    @Transactional
    public MessageResponse forgotPassword(String rawEmail) {
        users.findByEmailIgnoreCase(normalize(rawEmail)).ifPresent(user -> {
            tokens.deleteUnusedByUserAndType(user.getId(), TokenType.PASSWORD_RESET);
            String token = newToken();
            tokens.save(new VerificationToken(token, user, TokenType.PASSWORD_RESET, Instant.now().plus(RESET_TTL)));
            emailService.sendPasswordResetEmail(user.getEmail(), user.getFullName(),
                    frontendUrl + "/reset-password?token=" + token);
        });
        return new MessageResponse("If an account exists for that email, a password reset link has been sent.");
    }

    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest req) {
        VerificationToken vt = tokens.findByTokenAndType(req.token(), TokenType.PASSWORD_RESET)
                .filter(t -> !t.isUsed() && !t.isExpired())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TOKEN",
                        "This reset link is invalid or has expired. Request a new one."));
        User user = vt.getUser();
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        // Clicking a link from the inbox also proves ownership of the email.
        user.setEmailVerified(true);
        vt.setUsedAt(Instant.now());
        return new MessageResponse("Your password has been reset. You can now log in.");
    }

    @Transactional(readOnly = true)
    public UserDto me(Long userId) {
        return UserDto.from(users.findById(userId).orElseThrow(() -> ApiException.notFound("User")));
    }

    @Transactional
    public UserDto updateProfile(Long userId, UpdateProfileRequest req) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        user.setFullName(req.fullName().trim());
        return UserDto.from(user);
    }

    @Transactional
    public MessageResponse changePassword(Long userId, ChangePasswordRequest req) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_CREDENTIALS", "Current password is incorrect.");
        }
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        return new MessageResponse("Password updated.");
    }

    private void issueVerification(User user) {
        tokens.deleteUnusedByUserAndType(user.getId(), TokenType.EMAIL_VERIFICATION);
        String token = newToken();
        tokens.save(new VerificationToken(token, user, TokenType.EMAIL_VERIFICATION, Instant.now().plus(VERIFY_TTL)));
        emailService.sendVerificationEmail(user.getEmail(), user.getFullName(),
                frontendUrl + "/verify-email?token=" + token);
    }

    private LoginResponse loginResponse(User user) {
        return new LoginResponse(jwtService.generateToken(user), jwtService.getExpirationSeconds(), UserDto.from(user));
    }

    private String newToken() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }
}
