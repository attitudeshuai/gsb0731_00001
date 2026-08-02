package com.whiteboard.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;

import java.util.List;

/**
 * 画布对象写入请求。
 * baseVersion：客户端基于的对象版本（乐观并发控制），null 表示强制覆盖；
 * changedFields：本次修改的 payload 字段名列表，null/空表示按 payload 全量字段处理。
 */
public record CanvasObjectRequest(
        @NotBlank(message = "objectUid 不能为空") String objectUid,
        String type,
        JsonNode payload,
        Integer zIndex,
        Boolean locked,
        Boolean hidden,
        Long baseVersion,
        List<String> changedFields) {
}
