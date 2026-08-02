package com.whiteboard.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whiteboard.dto.MindmapNodeDto;
import com.whiteboard.dto.MindmapNodeRequest;
import com.whiteboard.exception.ApiException;
import com.whiteboard.service.MindmapService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/whiteboards/{id}/mindmap-nodes")
public class MindmapController {

    private final MindmapService mindmapService;
    private final ObjectMapper objectMapper;

    public MindmapController(MindmapService mindmapService, ObjectMapper objectMapper) {
        this.mindmapService = mindmapService;
        this.objectMapper = objectMapper;
    }

    @GetMapping
    public ResponseEntity<List<MindmapNodeDto>> list(@PathVariable Long id) {
        return ResponseEntity.ok(mindmapService.list(id));
    }

    /** 请求体支持单个节点或数组，按 nodeUid upsert */
    @PostMapping
    public ResponseEntity<List<MindmapNodeDto>> upsert(@PathVariable Long id,
                                                       @RequestBody JsonNode body) {
        List<MindmapNodeDto> result = new ArrayList<>();
        if (body != null && body.isArray()) {
            for (JsonNode item : body) {
                result.add(mindmapService.upsert(id, toRequest(item)));
            }
        } else if (body != null && body.isObject()) {
            result.add(mindmapService.upsert(id, toRequest(body)));
        } else {
            throw ApiException.badRequest("请求体必须为节点对象或节点数组");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PutMapping("/{nodeUid}")
    public ResponseEntity<MindmapNodeDto> update(@PathVariable Long id,
                                                 @PathVariable String nodeUid,
                                                 @Valid @RequestBody MindmapNodeRequest request) {
        return ResponseEntity.ok(mindmapService.update(id, nodeUid, request));
    }

    @DeleteMapping("/{nodeUid}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @PathVariable String nodeUid) {
        mindmapService.deleteWithDescendants(id, nodeUid);
        return ResponseEntity.noContent().build();
    }

    private MindmapNodeRequest toRequest(JsonNode node) {
        try {
            return objectMapper.treeToValue(node, MindmapNodeRequest.class);
        } catch (Exception e) {
            throw ApiException.badRequest("思维导图节点格式错误");
        }
    }
}
