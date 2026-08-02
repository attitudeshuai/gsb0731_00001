package com.collab.whiteboard.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/**
 * Authentication & user-related payloads.
 */
public class AuthDtos {

    public record RegisterRequest(
            @NotBlank @Size(min = 3, max = 64) String username,
            @NotBlank @Email @Size(max = 128) String email,
            @NotBlank @Size(min = 6, max = 128) String password,
            @Size(max = 128) String displayName
    ) {}

    public record LoginRequest(
            @NotBlank String username,
            @NotBlank String password
    ) {}

    public record AuthResponse(
            String token,
            UserView user
    ) {}

    public record UserView(
            Long id,
            String username,
            String email,
            String displayName,
            String avatarColor,
            Instant createdAt
    ) {}
}
