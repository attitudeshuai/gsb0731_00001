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
public class UserPresence {

    private Long whiteboardId;
    private Long userId;
    private String username;
    private String displayName;
    private String color;
    private Instant joinedAt;
}
