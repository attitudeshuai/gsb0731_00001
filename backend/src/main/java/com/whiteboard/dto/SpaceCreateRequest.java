package com.whiteboard.dto;

import jakarta.validation.constraints.NotBlank;

public record SpaceCreateRequest(@NotBlank(message = "空间名称不能为空") String name) {
}
