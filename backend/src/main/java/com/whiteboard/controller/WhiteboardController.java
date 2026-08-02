package com.whiteboard.controller;

import com.whiteboard.dto.OperationLogResponse;
import com.whiteboard.dto.WhiteboardRequest;
import com.whiteboard.dto.WhiteboardResponse;
import com.whiteboard.security.SecurityUtils;
import com.whiteboard.service.OperationLogService;
import com.whiteboard.service.WhiteboardService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping
@RequiredArgsConstructor
public class WhiteboardController {

    private final WhiteboardService whiteboardService;
    private final OperationLogService operationLogService;
    private final SecurityUtils securityUtils;

    @GetMapping("/spaces/{spaceId}/whiteboards")
    public ResponseEntity<List<WhiteboardResponse>> getWhiteboardsBySpace(@PathVariable Long spaceId) {
        return ResponseEntity.ok(whiteboardService.getWhiteboardsBySpace(spaceId));
    }

    @PostMapping("/spaces/{spaceId}/whiteboards")
    public ResponseEntity<WhiteboardResponse> createWhiteboard(
            @PathVariable Long spaceId,
            @Valid @RequestBody WhiteboardRequest request) {
        Long userId = securityUtils.getCurrentUserId();
        WhiteboardResponse response = whiteboardService.createWhiteboard(spaceId, request, userId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/whiteboards/{id}")
    public ResponseEntity<WhiteboardResponse> getWhiteboard(@PathVariable Long id) {
        return ResponseEntity.ok(whiteboardService.getWhiteboardById(id));
    }

    @PutMapping("/whiteboards/{id}")
    public ResponseEntity<WhiteboardResponse> updateWhiteboard(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        Long userId = securityUtils.getCurrentUserId();
        if (body.containsKey("content")) {
            return ResponseEntity.ok(whiteboardService.updateWhiteboardContent(id, body.get("content"), userId));
        } else if (body.containsKey("title")) {
            WhiteboardRequest request = new WhiteboardRequest(body.get("title"));
            return ResponseEntity.ok(whiteboardService.updateWhiteboardTitle(id, request, userId));
        }
        return ResponseEntity.badRequest().build();
    }

    @DeleteMapping("/whiteboards/{id}")
    public ResponseEntity<Void> deleteWhiteboard(@PathVariable Long id) {
        whiteboardService.deleteWhiteboard(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/whiteboards/{id}/operations")
    public ResponseEntity<List<OperationLogResponse>> getOperationHistory(@PathVariable Long id) {
        return ResponseEntity.ok(operationLogService.getOperationHistoryWithUsername(id));
    }
}
