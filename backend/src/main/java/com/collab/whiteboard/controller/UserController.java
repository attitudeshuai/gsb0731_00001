package com.collab.whiteboard.controller;

import com.collab.whiteboard.dto.AuthDtos.UserView;
import com.collab.whiteboard.security.CurrentUser;
import com.collab.whiteboard.service.AuthService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final AuthService authService;

    public UserController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/me")
    public ResponseEntity<UserView> me() {
        return ResponseEntity.ok(authService.me(CurrentUser.id()));
    }

    @GetMapping("/search")
    public ResponseEntity<List<UserView>> search(@RequestParam("q") String query) {
        return ResponseEntity.ok(authService.search(query));
    }
}
