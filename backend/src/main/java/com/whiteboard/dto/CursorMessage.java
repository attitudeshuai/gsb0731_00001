package com.whiteboard.dto;

/** WebSocket 光标消息：{x, y} */
public record CursorMessage(Double x, Double y) {
}
