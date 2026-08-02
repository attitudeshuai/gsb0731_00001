package com.whiteboard.controller;

import com.whiteboard.dto.OperationLogDto;
import com.whiteboard.service.OperationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/whiteboards/{id}/operations")
public class OperationController {

    private final OperationService operationService;

    public OperationController(OperationService operationService) {
        this.operationService = operationService;
    }

    @GetMapping
    public ResponseEntity<List<OperationLogDto>> list(@PathVariable Long id,
                                                      @RequestParam(required = false, defaultValue = "100") Integer limit) {
        return ResponseEntity.ok(operationService.list(id, limit));
    }
}
