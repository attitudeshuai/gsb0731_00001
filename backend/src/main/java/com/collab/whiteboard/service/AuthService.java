package com.collab.whiteboard.service;

import com.collab.whiteboard.dto.AuthDtos.*;
import com.collab.whiteboard.entity.User;
import com.collab.whiteboard.repository.UserRepository;
import com.collab.whiteboard.security.JwtService;
import com.collab.whiteboard.web.ApiException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AuthService {

    private static final String[] PALETTE = {
            "#4C6EF5", "#F03E3E", "#12B886", "#F59F00", "#7048E8",
            "#1098AD", "#E64980", "#37B24D", "#F76707", "#4263EB"
    };

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByUsername(req.username())) {
            throw ApiException.conflict("Username already taken");
        }
        if (userRepository.existsByEmail(req.email())) {
            throw ApiException.conflict("Email already registered");
        }
        User u = new User();
        u.setUsername(req.username());
        u.setEmail(req.email());
        u.setPasswordHash(passwordEncoder.encode(req.password()));
        u.setDisplayName(req.displayName() == null || req.displayName().isBlank()
                ? req.username() : req.displayName());
        u.setAvatarColor(PALETTE[Math.abs(req.username().hashCode()) % PALETTE.length]);
        userRepository.save(u);

        String token = jwtService.generateToken(u.getId(), u.getUsername());
        return new AuthResponse(token, toView(u));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        User u = userRepository.findByUsername(req.username())
                .orElseThrow(() -> ApiException.unauthorized("Invalid credentials"));
        if (!passwordEncoder.matches(req.password(), u.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid credentials");
        }
        String token = jwtService.generateToken(u.getId(), u.getUsername());
        return new AuthResponse(token, toView(u));
    }

    @Transactional(readOnly = true)
    public UserView me(Long userId) {
        User u = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User not found"));
        return toView(u);
    }

    @Transactional(readOnly = true)
    public List<UserView> search(String query) {
        if (query == null || query.isBlank()) {
            return List.of();
        }
        return userRepository
                .findByUsernameContainingIgnoreCaseOrDisplayNameContainingIgnoreCase(query, query)
                .stream().map(AuthService::toView).toList();
    }

    public static UserView toView(User u) {
        return new UserView(u.getId(), u.getUsername(), u.getEmail(),
                u.getDisplayName(), u.getAvatarColor(), u.getCreatedAt());
    }
}
