package com.whiteboard.dto;

import com.fasterxml.jackson.databind.JsonNode;

/** WebSocket 操作消息：{opType, data} */
public record WsOpMessage(String opType, JsonNode data) {
}
