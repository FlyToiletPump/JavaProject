package com.example.rbacpractice.service;

import com.example.rbacpractice.common.PageResult;
import com.example.rbacpractice.dto.RoleQueryRequest;
import com.example.rbacpractice.dto.RoleSaveRequest;
import com.example.rbacpractice.entity.SysRole;

import java.util.List;

public interface SysRoleService {

    PageResult<SysRole> page(RoleQueryRequest request);

    SysRole detail(Long id);

    Long create(RoleSaveRequest request);

    void update(Long id, RoleSaveRequest request);

    void delete(Long id);

    void assignMenus(Long id, List<Long> menuIds);
}
