package com.whiteboard.dto;

import com.whiteboard.entity.SpaceMember;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AddMemberRequest {

    @NotBlank
    private String username;

    @NotNull
    private SpaceMember.Role role;
}
