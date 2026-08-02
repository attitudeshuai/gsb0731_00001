package com.whiteboard.controller;

import com.whiteboard.dto.CanvasObjectRequest;
import com.whiteboard.dto.CanvasObjectResponse;
import com.whiteboard.security.SecurityUtils;
import com.whiteboard.service.CanvasObjectService;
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
public class CanvasObjectController {

    private final CanvasObjectService canvasObjectService;
    private final SecurityUtils securityUtils;

    @GetMapping("/whiteboards/{whiteboardId}/objects")
    public ResponseEntity<List<CanvasObjectResponse>> getObjects(@PathVariable Long whiteboardId) {
        return ResponseEntity.ok(canvasObjectService.getObjectsByWhiteboard(whiteboardId));
    }

    @PostMapping("/whiteboards/{whiteboardId}/objects")
    public ResponseEntity<CanvasObjectResponse> createObject(
            @PathVariable Long whiteboardId,
            @Valid @RequestBody CanvasObjectRequest request) {
        Long userId = securityUtils.getCurrentUserId();
        CanvasObjectResponse response = canvasObjectService.saveObject(whiteboardId, request, userId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/objects/{id}")
    public ResponseEntity<CanvasObjectResponse> updateObject(
            @PathVariable Long id,
            @RequestBody CanvasObjectRequest request) {
        return ResponseEntity.ok(canvasObjectService.updateObject(id, request));
    }

    @DeleteMapping("/objects/{id}")
    public ResponseEntity<Void> deleteObject(@PathVariable Long id) {
        canvasObjectService.deleteObject(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/whiteboards/{whiteboardId}/objects/reorder")
    public ResponseEntity<List<CanvasObjectResponse>> reorderObjects(
            @PathVariable Long whiteboardId,
            @RequestBody Map<Long, Integer> orderMap) {
        return ResponseEntity.ok(canvasObjectService.reorderObjects(whiteboardId, orderMap));
    }
}
