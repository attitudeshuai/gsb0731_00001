package com.whiteboard.controller;

import com.whiteboard.dto.SpaceDtos;
import com.whiteboard.security.CurrentUser;
import com.whiteboard.service.SpaceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/spaces")
public class SpaceController {

    private final SpaceService spaceService;

    public SpaceController(SpaceService spaceService) {
        this.spaceService = spaceService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SpaceDtos.SpaceDto create(Authentication auth,
                                     @Valid @RequestBody SpaceDtos.CreateSpaceRequest req) {
        return spaceService.createSpace(current(auth).getId(), req);
    }

    @GetMapping
    public List<SpaceDtos.SpaceDto> list(Authentication auth,
                                         @RequestParam(required = false) String q) {
        return spaceService.listSpaces(current(auth).getId(), q);
    }

    @GetMapping("/{id}")
    public SpaceDtos.SpaceDetailDto get(Authentication auth, @PathVariable Long id) {
        return spaceService.getSpace(current(auth).getId(), id);
    }

    @PutMapping("/{id}")
    public SpaceDtos.SpaceDto update(Authentication auth, @PathVariable Long id,
                                     @Valid @RequestBody SpaceDtos.UpdateSpaceRequest req) {
        return spaceService.updateSpace(current(auth).getId(), id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Authentication auth, @PathVariable Long id) {
        spaceService.deleteSpace(current(auth).getId(), id);
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    public SpaceDtos.MemberDto invite(Authentication auth, @PathVariable Long id,
                                      @Valid @RequestBody SpaceDtos.InviteMemberRequest req) {
        return spaceService.inviteMember(current(auth).getId(), id, req);
    }

    @DeleteMapping("/{id}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(Authentication auth, @PathVariable Long id, @PathVariable Long userId) {
        spaceService.removeMember(current(auth).getId(), id, userId);
    }

    private CurrentUser current(Authentication auth) {
        return (CurrentUser) auth.getPrincipal();
    }
}
