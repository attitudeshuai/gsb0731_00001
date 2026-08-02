package com.whiteboard.controller;

import com.whiteboard.dto.InviteMemberRequest;
import com.whiteboard.dto.MemberDto;
import com.whiteboard.dto.SpaceCreateRequest;
import com.whiteboard.dto.SpaceDto;
import com.whiteboard.service.SpaceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/spaces")
public class SpaceController {

    private final SpaceService spaceService;

    public SpaceController(SpaceService spaceService) {
        this.spaceService = spaceService;
    }

    @GetMapping
    public ResponseEntity<List<SpaceDto>> list(@RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(spaceService.list(keyword));
    }

    @PostMapping
    public ResponseEntity<SpaceDto> create(@Valid @RequestBody SpaceCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(spaceService.create(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SpaceDto> detail(@PathVariable Long id) {
        return ResponseEntity.ok(spaceService.detail(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        spaceService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/members")
    public ResponseEntity<List<MemberDto>> members(@PathVariable Long id) {
        return ResponseEntity.ok(spaceService.members(id));
    }

    @PostMapping("/{id}/members")
    public ResponseEntity<MemberDto> invite(@PathVariable Long id,
                                            @Valid @RequestBody InviteMemberRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(spaceService.invite(id, request.username()));
    }

    @DeleteMapping("/{id}/members/{userId}")
    public ResponseEntity<Void> removeMember(@PathVariable Long id, @PathVariable Long userId) {
        spaceService.removeMember(id, userId);
        return ResponseEntity.noContent().build();
    }
}
