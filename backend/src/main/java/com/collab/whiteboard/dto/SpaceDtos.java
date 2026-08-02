package com.collab.whiteboard.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/**
 * Space and membership payloads.
 */
public class SpaceDtos {

    public record CreateSpaceRequest(
            @NotBlank @Size(max = 128) String name,
            @Size(max = 512) String description
    ) {}

    public record UpdateSpaceRequest(
            @NotBlank @Size(max = 128) String name,
            @Size(max = 512) String description
    ) {}

    public record SpaceView(
            Long id,
            String name,
            String description,
            Long ownerId,
            String role,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record InviteMemberRequest(
            @NotNull Long userId,
            @NotBlank String role // EDITOR / VIEWER
    ) {}

    public record UpdateMemberRequest(
            @NotBlank String role
    ) {}

    public record MemberView(
            Long id,
            Long userId,
            String username,
            String displayName,
            String avatarColor,
            String role,
            Instant joinedAt
    ) {}
}
