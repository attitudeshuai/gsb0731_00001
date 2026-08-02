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
public class WhiteboardResponse {

    private Long id;
    private Long spaceId;
    private String title;
    private String content;
    private Long createdBy;
    private Instant createdAt;
    private Instant updatedAt;
}
