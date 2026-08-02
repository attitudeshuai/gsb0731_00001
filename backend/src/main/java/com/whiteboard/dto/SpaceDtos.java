package com.whiteboard.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public class SpaceDtos {

    public record CreateSpaceRequest(
            @NotBlank @Size(max = 128) String name,
            @Size(max = 512) String description
    ) {}

    public record UpdateSpaceRequest(
            @Size(max = 128) String name,
            @Size(max = 512) String description
    ) {}

    public record InviteMemberRequest(
            @NotBlank String usernameOrEmail,
            String role
    ) {}

    public record SpaceDto(
            Long id,
            String name,
            String description,
            Long ownerId,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record MemberDto(
            Long id,
            Long userId,
            String username,
            String displayName,
            String avatarColor,
            String role,
            Instant joinedAt
    ) {}

    public record SpaceDetailDto(
            SpaceDto space,
            List<MemberDto> members
    ) {}
}
