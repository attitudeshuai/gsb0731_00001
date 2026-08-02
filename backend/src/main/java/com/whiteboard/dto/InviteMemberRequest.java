package com.whiteboard.dto;

import jakarta.validation.constraints.NotBlank;

public record InviteMemberRequest(@NotBlank(message = "用户名不能为空") String username) {
}
