package com.whiteboard.dto;

import jakarta.validation.constraints.NotBlank;

public record WhiteboardRequest(@NotBlank(message = "标题不能为空") String title) {
}
