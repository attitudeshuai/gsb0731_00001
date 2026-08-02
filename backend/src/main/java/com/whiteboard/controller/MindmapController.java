package com.whiteboard.controller;

import com.whiteboard.entity.MindmapNode;
import com.whiteboard.service.MindmapService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping
@RequiredArgsConstructor
public class MindmapController {

    private final MindmapService mindmapService;

    @GetMapping("/whiteboards/{whiteboardId}/mindmap/nodes")
    public ResponseEntity<List<MindmapNode>> getNodes(@PathVariable Long whiteboardId) {
        return ResponseEntity.ok(mindmapService.getNodesByWhiteboard(whiteboardId));
    }

    @GetMapping("/whiteboards/{whiteboardId}/mindmap/tree")
    public ResponseEntity<List<Map<String, Object>>> getTree(@PathVariable Long whiteboardId) {
        return ResponseEntity.ok(mindmapService.getTreeStructure(whiteboardId));
    }

    @PostMapping("/whiteboards/{whiteboardId}/mindmap/nodes")
    public ResponseEntity<MindmapNode> createNode(
            @PathVariable Long whiteboardId,
            @RequestBody MindmapNode node) {
        node.setId(null);
        node.setWhiteboardId(whiteboardId);
        MindmapNode created = mindmapService.createNode(node);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/mindmap/nodes/{id}")
    public ResponseEntity<MindmapNode> updateNode(
            @PathVariable Long id,
            @RequestBody MindmapNode node) {
        return ResponseEntity.ok(mindmapService.updateNode(id, node));
    }

    @DeleteMapping("/mindmap/nodes/{id}")
    public ResponseEntity<Void> deleteNode(@PathVariable Long id) {
        mindmapService.deleteNode(id);
        return ResponseEntity.noContent().build();
    }
}
