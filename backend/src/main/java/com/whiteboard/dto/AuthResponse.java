package com.whiteboard.dto;

public record AuthResponse(String token, UserDto user) {
}
