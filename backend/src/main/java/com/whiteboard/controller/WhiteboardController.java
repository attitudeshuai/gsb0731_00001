package com.whiteboard.controller;

import com.whiteboard.dto.WhiteboardDto;
import com.whiteboard.dto.WhiteboardRequest;
import com.whiteboard.service.WhiteboardService;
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

import java.util.List;

@RestController
@RequestMapping("/api")
public class WhiteboardController {

    private final WhiteboardService whiteboardService;

    public WhiteboardController(WhiteboardService whiteboardService) {
        this.whiteboardService = whiteboardService;
    }

    @GetMapping("/spaces/{spaceId}/whiteboards")
    public ResponseEntity<List<WhiteboardDto>> list(@PathVariable Long spaceId) {
        return ResponseEntity.ok(whiteboardService.list(spaceId));
    }

    @PostMapping("/spaces/{spaceId}/whiteboards")
    public ResponseEntity<WhiteboardDto> create(@PathVariable Long spaceId,
                                                @Valid @RequestBody WhiteboardRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(whiteboardService.create(spaceId, request));
    }

    @GetMapping("/whiteboards/{id}")
    public ResponseEntity<WhiteboardDto> detail(@PathVariable Long id) {
        return ResponseEntity.ok(whiteboardService.detail(id));
    }

    @PutMapping("/whiteboards/{id}")
    public ResponseEntity<WhiteboardDto> rename(@PathVariable Long id,
                                                @Valid @RequestBody WhiteboardRequest request) {
        return ResponseEntity.ok(whiteboardService.rename(id, request));
    }

    @DeleteMapping("/whiteboards/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        whiteboardService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
