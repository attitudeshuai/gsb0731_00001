package com.whiteboard.service;

import com.whiteboard.config.JwtService;
import com.whiteboard.dto.AuthResponse;
import com.whiteboard.dto.LoginRequest;
import com.whiteboard.dto.RegisterRequest;
import com.whiteboard.dto.UserDto;
import com.whiteboard.exception.ApiException;
import com.whiteboard.model.User;
import com.whiteboard.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AccessService accessService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtService jwtService, AccessService accessService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.accessService = accessService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.username())) {
            throw ApiException.conflict("用户名已存在");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw ApiException.conflict("邮箱已被注册");
        }
        User user = new User();
        user.setUsername(request.username());
        user.setEmail(request.email());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        userRepository.save(user);
        return buildAuth(user);
    }

    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByUsernameOrEmail(request.usernameOrEmail(), request.usernameOrEmail())
                .orElseThrow(() -> ApiException.unauthorized("用户名或密码错误"));
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("用户名或密码错误");
        }
        return buildAuth(user);
    }

    public UserDto me() {
        User user = accessService.currentUser();
        return new UserDto(user.getId(), user.getUsername(), user.getEmail());
    }

    private AuthResponse buildAuth(User user) {
        String token = jwtService.generateToken(user.getId(), user.getUsername());
        return new AuthResponse(token, new UserDto(user.getId(), user.getUsername(), user.getEmail()));
    }
}
