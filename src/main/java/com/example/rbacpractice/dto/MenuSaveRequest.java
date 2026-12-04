package com.example.rbacpractice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class MenuSaveRequest {

    private Long parentId = 0L;

    @NotBlank(message = "菜单名称不能为空")
    private String menuName;

    @NotBlank(message = "菜单类型不能为空")
    @Pattern(regexp = "[DMB]", message = "菜单类型只能是 D、M 或 B")
    private String menuType;

    private String permission;

    private String path;

    private String component;

    private String icon;

    private Integer sort = 0;

    private Integer visible = 1;

    private Integer status = 1;
}
