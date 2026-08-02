package com.whiteboard.dto;

import com.whiteboard.model.CanvasObject;

import java.util.List;

/**
 * 画布对象 upsert 结果。
 * changedFields：本次被服务端接受并写入的字段；
 * droppedFields：因版本冲突被拒绝的字段（对应字段已有更新的修改，后写获胜）。
 */
public record UpsertResult(CanvasObject object, List<String> changedFields, List<String> droppedFields) {
}
