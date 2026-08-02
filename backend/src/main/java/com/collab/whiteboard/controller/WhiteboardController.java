package com.collab.whiteboard.controller;

import com.collab.whiteboard.dto.WhiteboardDtos.*;
import com.collab.whiteboard.security.CurrentUser;
import com.collab.whiteboard.service.WhiteboardService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class WhiteboardController {

    private final WhiteboardService whiteboardService;

    public WhiteboardController(WhiteboardService whiteboardService) {
        this.whiteboardService = whiteboardService;
    }

    // ----- Whiteboards nested under a space -----

    @GetMapping("/spaces/{spaceId}/whiteboards")
    public ResponseEntity<List<WhiteboardView>> list(@PathVariable Long spaceId) {
        return ResponseEntity.ok(whiteboardService.listInSpace(CurrentUser.id(), spaceId));
    }

    @PostMapping("/spaces/{spaceId}/whiteboards")
    public ResponseEntity<WhiteboardView> create(@PathVariable Long spaceId,
                                                 @Valid @RequestBody CreateWhiteboardRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(whiteboardService.create(CurrentUser.id(), spaceId, req));
    }

    // ----- Single whiteboard -----

    @GetMapping("/whiteboards/{whiteboardId}")
    public ResponseEntity<WhiteboardView> get(@PathVariable Long whiteboardId) {
        return ResponseEntity.ok(whiteboardService.get(CurrentUser.id(), whiteboardId));
    }

    @PutMapping("/whiteboards/{whiteboardId}")
    public ResponseEntity<WhiteboardView> update(@PathVariable Long whiteboardId,
                                                 @Valid @RequestBody UpdateWhiteboardRequest req) {
        return ResponseEntity.ok(whiteboardService.update(CurrentUser.id(), whiteboardId, req));
    }

    @DeleteMapping("/whiteboards/{whiteboardId}")
    public ResponseEntity<Void> delete(@PathVariable Long whiteboardId) {
        whiteboardService.delete(CurrentUser.id(), whiteboardId);
        return ResponseEntity.noContent().build();
    }

    // ----- Canvas objects -----

    @GetMapping("/whiteboards/{whiteboardId}/objects")
    public ResponseEntity<List<CanvasObjectView>> listObjects(@PathVariable Long whiteboardId) {
        return ResponseEntity.ok(whiteboardService.listObjects(CurrentUser.id(), whiteboardId));
    }

    @PutMapping("/whiteboards/{whiteboardId}/objects/{objectUid}")
    public ResponseEntity<CanvasObjectView> upsertObject(@PathVariable Long whiteboardId,
                                                         @PathVariable String objectUid,
                                                         @Valid @RequestBody CanvasObjectRequest req) {
        // Path uid is authoritative.
        CanvasObjectRequest normalized = new CanvasObjectRequest(objectUid, req.type(),
                req.layerIndex(), req.locked(), req.hidden(), req.data());
        return ResponseEntity.ok(whiteboardService.upsertObject(CurrentUser.id(), whiteboardId, normalized));
    }

    @DeleteMapping("/whiteboards/{whiteboardId}/objects/{objectUid}")
    public ResponseEntity<Void> deleteObject(@PathVariable Long whiteboardId,
                                             @PathVariable String objectUid) {
        whiteboardService.deleteObject(CurrentUser.id(), whiteboardId, objectUid);
        return ResponseEntity.noContent().build();
    }

    // ----- Mindmap nodes -----

    @GetMapping("/whiteboards/{whiteboardId}/nodes")
    public ResponseEntity<List<MindmapNodeView>> listNodes(@PathVariable Long whiteboardId) {
        return ResponseEntity.ok(whiteboardService.listNodes(CurrentUser.id(), whiteboardId));
    }

    @PutMapping("/whiteboards/{whiteboardId}/nodes/{nodeUid}")
    public ResponseEntity<MindmapNodeView> upsertNode(@PathVariable Long whiteboardId,
                                                      @PathVariable String nodeUid,
                                                      @Valid @RequestBody MindmapNodeRequest req) {
        MindmapNodeRequest normalized = new MindmapNodeRequest(nodeUid, req.parentUid(), req.text(),
                req.collapsed(), req.layout(), req.style(), req.orderIndex());
        return ResponseEntity.ok(whiteboardService.upsertNode(CurrentUser.id(), whiteboardId, normalized));
    }

    @DeleteMapping("/whiteboards/{whiteboardId}/nodes/{nodeUid}")
    public ResponseEntity<Void> deleteNode(@PathVariable Long whiteboardId,
                                           @PathVariable String nodeUid) {
        whiteboardService.deleteNode(CurrentUser.id(), whiteboardId, nodeUid);
        return ResponseEntity.noContent().build();
    }

    // ----- Operation logs / history -----

    @GetMapping("/whiteboards/{whiteboardId}/operations")
    public ResponseEntity<List<OperationLogView>> listOperations(@PathVariable Long whiteboardId) {
        return ResponseEntity.ok(whiteboardService.listLogs(CurrentUser.id(), whiteboardId));
    }
}
