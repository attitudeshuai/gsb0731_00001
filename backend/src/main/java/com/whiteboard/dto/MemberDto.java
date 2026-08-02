package com.whiteboard.dto;

import java.time.Instant;

public record MemberDto(Long userId, String username, String email, String role, Instant joinedAt) {
}
