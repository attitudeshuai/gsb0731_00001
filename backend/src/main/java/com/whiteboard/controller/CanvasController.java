package com.whiteboard.controller;

import com.whiteboard.dto.WhiteboardDtos;
import com.whiteboard.security.CurrentUser;
import com.whiteboard.service.WhiteboardService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/whiteboards/{boardId}")
public class CanvasController {

    private final WhiteboardService whiteboardService;

    public CanvasController(WhiteboardService whiteboardService) {
        this.whiteboardService = whiteboardService;
    }

    @GetMapping("/canvas")
    public WhiteboardDtos.CanvasSnapshotDto snapshot(Authentication auth, @PathVariable Long boardId) {
        return whiteboardService.getSnapshot(current(auth).getId(), boardId);
    }

    @PutMapping("/objects/{objectId}")
    public WhiteboardDtos.CanvasObjectDto upsert(Authentication auth,
                                                 @PathVariable Long boardId,
                                                 @PathVariable String objectId,
                                                 @Valid @RequestBody WhiteboardDtos.UpsertObjectRequest req) {
        return whiteboardService.upsertObject(current(auth).getId(), boardId, req);
    }

    @DeleteMapping("/objects/{objectId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Authentication auth, @PathVariable Long boardId, @PathVariable String objectId) {
        whiteboardService.deleteObject(current(auth).getId(), boardId, objectId);
    }

    @PutMapping("/mindmap/{nodeId}")
    public WhiteboardDtos.MindmapNodeDto upsertNode(Authentication auth,
                                                    @PathVariable Long boardId,
                                                    @PathVariable String nodeId,
                                                    @Valid @RequestBody WhiteboardDtos.UpsertNodeRequest req) {
        return whiteboardService.upsertNode(current(auth).getId(), boardId, req);
    }

    @DeleteMapping("/mindmap/{nodeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteNode(Authentication auth, @PathVariable Long boardId, @PathVariable String nodeId) {
        whiteboardService.deleteNode(current(auth).getId(), boardId, nodeId);
    }

    @GetMapping("/history")
    public List<Object> history(Authentication auth, @PathVariable Long boardId,
                                @RequestParam(defaultValue = "50") int limit) {
        return whiteboardService.getHistory(current(auth).getId(), boardId, limit);
    }

    private CurrentUser current(Authentication auth) {
        return (CurrentUser) auth.getPrincipal();
    }
}
