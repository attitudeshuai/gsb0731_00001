package com.whiteboard.dto;

import com.whiteboard.entity.CanvasObject;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CanvasObjectResponse {

    private Long id;
    private Long whiteboardId;
    private CanvasObject.ObjectType objectType;
    private String objectData;
    private Integer zIndex;
    private Boolean locked;
    private Boolean visible;
    private Long createdBy;
    private Instant createdAt;
    private Instant updatedAt;
}
