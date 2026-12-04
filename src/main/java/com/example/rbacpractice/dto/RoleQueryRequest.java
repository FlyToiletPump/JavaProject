package com.example.rbacpractice.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

@Data
@EqualsAndHashCode(callSuper = true)
public class RoleQueryRequest extends PageRequest {

    private String roleCode;

    private String roleName;

    private Integer status;
}
