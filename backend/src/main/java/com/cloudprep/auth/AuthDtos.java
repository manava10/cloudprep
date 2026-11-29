package com.cloudprep.auth;

import com.cloudprep.user.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class AuthDtos {

    private AuthDtos() {
    }

    /** At least 8 characters with a letter and a number. */
    static final String PASSWORD_REGEX = "^(?=.*[A-Za-z])(?=.*\\d).{8,72}$";
    static final String PASSWORD_MSG = "Password must be 8-72 characters and contain a letter and a number";

    public record RegisterRequest(
            @NotBlank(message = "Name is required") @Size(max = 100) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") @Size(max = 160) String email,
            @NotBlank(message = "Password is required") @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MSG) String password) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") String email,
            @NotBlank(message = "Password is required") String password) {
    }

    public record TokenRequest(@NotBlank(message = "Token is required") String token) {
    }

    public record EmailRequest(@NotBlank(message = "Email is required") @Email(message = "Enter a valid email") String email) {
    }

    public record ResetPasswordRequest(
            @NotBlank(message = "Token is required") String token,
            @NotBlank(message = "Password is required") @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MSG) String newPassword) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Current password is required") String currentPassword,
            @NotBlank(message = "New password is required") @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MSG) String newPassword) {
    }

    public record UpdateProfileRequest(@NotBlank(message = "Name is required") @Size(max = 100) String fullName) {
    }

    public record UserDto(Long id, String fullName, String email, String role, boolean emailVerified, Instant createdAt) {
        public static UserDto from(User u) {
            return new UserDto(u.getId(), u.getFullName(), u.getEmail(), u.getRole().name(), u.isEmailVerified(), u.getCreatedAt());
        }
    }

    public record LoginResponse(String token, long expiresInSeconds, UserDto user) {
    }

    public record MessageResponse(String message) {
    }
}
