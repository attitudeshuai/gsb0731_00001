package com.whiteboard.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whiteboard.dto.CanvasObjectDto;
import com.whiteboard.dto.CanvasObjectRequest;
import com.whiteboard.exception.ApiException;
import com.whiteboard.service.CanvasObjectService;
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
@RequestMapping("/api/whiteboards/{id}/objects")
public class CanvasObjectController {

    private final CanvasObjectService canvasObjectService;
    private final ObjectMapper objectMapper;

    public CanvasObjectController(CanvasObjectService canvasObjectService, ObjectMapper objectMapper) {
        this.canvasObjectService = canvasObjectService;
        this.objectMapper = objectMapper;
    }

    @GetMapping
    public ResponseEntity<List<CanvasObjectDto>> list(@PathVariable Long id) {
        return ResponseEntity.ok(canvasObjectService.list(id));
    }

    /** 请求体支持单个对象或数组，按 objectUid upsert */
    @PostMapping
    public ResponseEntity<List<CanvasObjectDto>> upsert(@PathVariable Long id,
                                                        @RequestBody JsonNode body) {
        List<CanvasObjectDto> result = new ArrayList<>();
        if (body != null && body.isArray()) {
            for (JsonNode item : body) {
                result.add(canvasObjectService.upsert(id, toRequest(item)));
            }
        } else if (body != null && body.isObject()) {
            result.add(canvasObjectService.upsert(id, toRequest(body)));
        } else {
            throw ApiException.badRequest("请求体必须为对象或对象数组");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PutMapping("/{objectUid}")
    public ResponseEntity<CanvasObjectDto> update(@PathVariable Long id,
                                                  @PathVariable String objectUid,
                                                  @Valid @RequestBody CanvasObjectRequest request) {
        return ResponseEntity.ok(canvasObjectService.update(id, objectUid, request));
    }

    @DeleteMapping("/{objectUid}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @PathVariable String objectUid) {
        canvasObjectService.delete(id, objectUid);
        return ResponseEntity.noContent().build();
    }

    private CanvasObjectRequest toRequest(JsonNode node) {
        try {
            return objectMapper.treeToValue(node, CanvasObjectRequest.class);
        } catch (Exception e) {
            throw ApiException.badRequest("画布对象格式错误");
        }
    }
}
