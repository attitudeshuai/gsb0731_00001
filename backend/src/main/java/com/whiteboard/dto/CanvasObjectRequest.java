package com.whiteboard.dto;

import com.whiteboard.entity.CanvasObject;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CanvasObjectRequest {

    @NotNull
    private CanvasObject.ObjectType objectType;

    private String objectData;

    private Integer zIndex;
}
