package com.collab.whiteboard.controller;

import com.collab.whiteboard.dto.SpaceDtos.*;
import com.collab.whiteboard.security.CurrentUser;
import com.collab.whiteboard.service.SpaceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/spaces")
public class SpaceController {

    private final SpaceService spaceService;

    public SpaceController(SpaceService spaceService) {
        this.spaceService = spaceService;
    }

    @GetMapping
    public ResponseEntity<List<SpaceView>> list(@RequestParam(value = "search", required = false) String search) {
        return ResponseEntity.ok(spaceService.listForUser(CurrentUser.id(), search));
    }

    @PostMapping
    public ResponseEntity<SpaceView> create(@Valid @RequestBody CreateSpaceRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(spaceService.create(CurrentUser.id(), req));
    }

    @GetMapping("/{spaceId}")
    public ResponseEntity<SpaceView> get(@PathVariable Long spaceId) {
        return ResponseEntity.ok(spaceService.get(CurrentUser.id(), spaceId));
    }

    @PutMapping("/{spaceId}")
    public ResponseEntity<SpaceView> update(@PathVariable Long spaceId,
                                            @Valid @RequestBody UpdateSpaceRequest req) {
        return ResponseEntity.ok(spaceService.update(CurrentUser.id(), spaceId, req));
    }

    @DeleteMapping("/{spaceId}")
    public ResponseEntity<Void> delete(@PathVariable Long spaceId) {
        spaceService.delete(CurrentUser.id(), spaceId);
        return ResponseEntity.noContent().build();
    }

    // ----- Members -----

    @GetMapping("/{spaceId}/members")
    public ResponseEntity<List<MemberView>> listMembers(@PathVariable Long spaceId) {
        return ResponseEntity.ok(spaceService.listMembers(CurrentUser.id(), spaceId));
    }

    @PostMapping("/{spaceId}/members")
    public ResponseEntity<MemberView> invite(@PathVariable Long spaceId,
                                             @Valid @RequestBody InviteMemberRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(spaceService.invite(CurrentUser.id(), spaceId, req));
    }

    @PutMapping("/{spaceId}/members/{userId}")
    public ResponseEntity<Void> updateMember(@PathVariable Long spaceId,
                                             @PathVariable Long userId,
                                             @Valid @RequestBody UpdateMemberRequest req) {
        spaceService.updateMemberRole(CurrentUser.id(), spaceId, userId, req);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{spaceId}/members/{userId}")
    public ResponseEntity<Void> removeMember(@PathVariable Long spaceId, @PathVariable Long userId) {
        spaceService.removeMember(CurrentUser.id(), spaceId, userId);
        return ResponseEntity.noContent().build();
    }
}
