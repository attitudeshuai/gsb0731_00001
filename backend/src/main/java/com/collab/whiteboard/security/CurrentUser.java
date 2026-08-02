package com.collab.whiteboard.security;

import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Helper to read the current authenticated user id from the SecurityContext.
 */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static Long id() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser au) {
            return au.getId();
        }
        return null;
    }
}
