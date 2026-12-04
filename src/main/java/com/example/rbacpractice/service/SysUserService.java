package com.example.rbacpractice.service;

import com.example.rbacpractice.common.PageResult;
import com.example.rbacpractice.dto.PasswordUpdateRequest;
import com.example.rbacpractice.dto.UserQueryRequest;
import com.example.rbacpractice.dto.UserSaveRequest;
import com.example.rbacpractice.entity.SysUser;

import java.util.List;

public interface SysUserService {

    PageResult<SysUser> page(UserQueryRequest request);

    SysUser detail(Long id);

    Long create(UserSaveRequest request);

    void update(Long id, UserSaveRequest request);

    void delete(Long id);

    void assignRoles(Long id, List<Long> roleIds);

    void updatePassword(String username, PasswordUpdateRequest request);
}
