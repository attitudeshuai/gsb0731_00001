package com.whiteboard.controller;

import com.whiteboard.dto.AddMemberRequest;
import com.whiteboard.dto.SpaceMemberResponse;
import com.whiteboard.dto.SpaceRequest;
import com.whiteboard.dto.SpaceResponse;
import com.whiteboard.security.SecurityUtils;
import com.whiteboard.service.SpaceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/spaces")
@RequiredArgsConstructor
public class SpaceController {

    private final SpaceService spaceService;
    private final SecurityUtils securityUtils;

    @GetMapping
    public ResponseEntity<List<SpaceResponse>> getMySpaces() {
        Long userId = securityUtils.getCurrentUserId();
        return ResponseEntity.ok(spaceService.getSpacesForUser(userId));
    }

    @PostMapping
    public ResponseEntity<SpaceResponse> createSpace(@Valid @RequestBody SpaceRequest request) {
        Long userId = securityUtils.getCurrentUserId();
        SpaceResponse response = spaceService.createSpace(request, userId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<SpaceResponse> getSpace(@PathVariable Long id) {
        return ResponseEntity.ok(spaceService.getSpaceResponseById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SpaceResponse> updateSpace(@PathVariable Long id,
                                                     @Valid @RequestBody SpaceRequest request) {
        Long userId = securityUtils.getCurrentUserId();
        return ResponseEntity.ok(spaceService.updateSpace(id, request, userId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSpace(@PathVariable Long id) {
        Long userId = securityUtils.getCurrentUserId();
        spaceService.deleteSpace(id, userId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/members")
    public ResponseEntity<List<SpaceMemberResponse>> getMembers(@PathVariable Long id) {
        return ResponseEntity.ok(spaceService.getSpaceMembers(id));
    }

    @PostMapping("/{id}/members")
    public ResponseEntity<SpaceMemberResponse> addMember(@PathVariable Long id,
                                                         @Valid @RequestBody AddMemberRequest request) {
        SpaceMemberResponse member = spaceService.addMember(id, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(member);
    }

    @DeleteMapping("/{id}/members/{userId}")
    public ResponseEntity<Void> removeMember(@PathVariable Long id,
                                             @PathVariable Long userId) {
        spaceService.removeMember(id, userId);
        return ResponseEntity.noContent().build();
    }
}
