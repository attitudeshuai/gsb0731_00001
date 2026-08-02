package com.whiteboard.service;

import com.whiteboard.dto.AuthDtos;
import com.whiteboard.entity.User;
import com.whiteboard.exception.IllegalArgumentException;
import com.whiteboard.exception.ResourceNotFoundException;
import com.whiteboard.repository.UserRepository;
import com.whiteboard.security.JwtTokenProvider;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Random;

@Service
public class AuthService {

    private static final List<String> COLORS = List.of(
            "#4f46e5", "#0891b2", "#db2777", "#16a34a",
            "#ea580c", "#7c3aed", "#0d9488", "#dc2626");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final Random random = new Random();

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider tokenProvider) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenProvider = tokenProvider;
    }

    @Transactional
    public AuthDtos.AuthResponse register(AuthDtos.RegisterRequest req) {
        if (userRepository.existsByUsername(req.username())) {
            throw new IllegalArgumentException("Username already exists");
        }
        if (userRepository.existsByEmail(req.email())) {
            throw new IllegalArgumentException("Email already registered");
        }
        User user = User.builder()
                .username(req.username())
                .email(req.email())
                .passwordHash(passwordEncoder.encode(req.password()))
                .displayName(req.displayName() != null && !req.displayName().isBlank()
                        ? req.displayName() : req.username())
                .avatarColor(COLORS.get(random.nextInt(COLORS.size())))
                .build();
        user = userRepository.save(user);
        String token = tokenProvider.generateToken(user.getId(), user.getUsername());
        return toResponse(user, token);
    }

    @Transactional(readOnly = true)
    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest req) {
        User user = userRepository.findByUsername(req.username())
                .orElseThrow(() -> new ResourceNotFoundException("Invalid credentials"));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ResourceNotFoundException("Invalid credentials");
        }
        String token = tokenProvider.generateToken(user.getId(), user.getUsername());
        return toResponse(user, token);
    }

    public User getById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    public User findByUsernameOrEmail(String value) {
        return userRepository.findByUsername(value)
                .or(() -> userRepository.findByEmail(value))
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private AuthDtos.AuthResponse toResponse(User user, String token) {
        return new AuthDtos.AuthResponse(
                token, user.getId(), user.getUsername(),
                user.getDisplayName(), user.getAvatarColor());
    }
}
