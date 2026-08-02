package com.whiteboard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SpaceMemberResponse {

    private Long id;
    private Long spaceId;
    private Long userId;
    private String username;
    private String email;
    private String displayName;
    private String role;
    private Instant joinedAt;
}
