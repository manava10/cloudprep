package com.cloudprep.security;

import com.cloudprep.user.Role;

/**
 * The logged-in user, available in controllers via {@code @AuthenticationPrincipal AuthUser me}.
 */
public record AuthUser(Long id, String email, String fullName, Role role) {

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
