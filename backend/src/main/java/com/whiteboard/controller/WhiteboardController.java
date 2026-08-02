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
@RequestMapping("/api/spaces/{spaceId}/whiteboards")
public class WhiteboardController {

    private final WhiteboardService whiteboardService;

    public WhiteboardController(WhiteboardService whiteboardService) {
        this.whiteboardService = whiteboardService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WhiteboardDtos.BoardDto create(Authentication auth,
                                          @PathVariable Long spaceId,
                                          @Valid @RequestBody WhiteboardDtos.CreateBoardRequest req) {
        return whiteboardService.createBoard(current(auth).getId(), spaceId, req);
    }

    @GetMapping
    public List<WhiteboardDtos.BoardDto> list(Authentication auth, @PathVariable Long spaceId) {
        return whiteboardService.listBoards(current(auth).getId(), spaceId);
    }

    @GetMapping("/{boardId}")
    public WhiteboardDtos.BoardDto get(Authentication auth, @PathVariable Long spaceId,
                                       @PathVariable Long boardId) {
        return whiteboardService.getBoard(current(auth).getId(), boardId);
    }

    @PutMapping("/{boardId}")
    public WhiteboardDtos.BoardDto update(Authentication auth, @PathVariable Long spaceId,
                                          @PathVariable Long boardId,
                                          @RequestBody WhiteboardDtos.UpdateBoardRequest req) {
        return whiteboardService.updateBoard(current(auth).getId(), boardId, req);
    }

    @DeleteMapping("/{boardId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Authentication auth, @PathVariable Long spaceId, @PathVariable Long boardId) {
        whiteboardService.deleteBoard(current(auth).getId(), boardId);
    }

    private CurrentUser current(Authentication auth) {
        return (CurrentUser) auth.getPrincipal();
    }
}
