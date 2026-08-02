package com.whiteboard.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OperationMessage {

    private Long whiteboardId;
    private Long userId;
    private String username;
    private String type;
    private String objectId;
    private JsonNode object;
    private Long version;
    private Instant timestamp;
}
