package com.example.rbacpractice.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.rbacpractice.common.BusinessException;
import com.example.rbacpractice.common.PageResult;
import com.example.rbacpractice.dto.PasswordUpdateRequest;
import com.example.rbacpractice.dto.UserQueryRequest;
import com.example.rbacpractice.dto.UserSaveRequest;
import com.example.rbacpractice.entity.SysRole;
import com.example.rbacpractice.entity.SysUser;
import com.example.rbacpractice.entity.SysUserRole;
import com.example.rbacpractice.mapper.SysRoleMapper;
import com.example.rbacpractice.mapper.SysUserMapper;
import com.example.rbacpractice.mapper.SysUserRoleMapper;
import com.example.rbacpractice.service.SysUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeanUtils;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SysUserServiceImpl implements SysUserService {

    private final SysUserMapper userMapper;
    private final SysRoleMapper roleMapper;
    private final SysUserRoleMapper userRoleMapper;
    private final PasswordEncoder passwordEncoder;

    @Override
    public PageResult<SysUser> page(UserQueryRequest request) {
        LambdaQueryWrapper<SysUser> wrapper = new LambdaQueryWrapper<SysUser>()
                .like(StringUtils.hasText(request.getUsername()), SysUser::getUsername, request.getUsername())
                .eq(request.getStatus() != null, SysUser::getStatus, request.getStatus())
                .orderByDesc(SysUser::getCreateTime);

        IPage<SysUser> page = userMapper.selectPage(new Page<>(request.getPageNum(), request.getPageSize()), wrapper);
        return PageResult.of(page, this::fillRoles);
    }

    @Override
    public SysUser detail(Long id) {
        SysUser user = userMapper.selectById(id);
        if (user == null) {
            throw new BusinessException(404, "用户不存在");
        }
        return fillRoles(user);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Long create(UserSaveRequest request) {
        long count = countByUsername(request.getUsername(), null);
        if (count > 0) {
            throw new BusinessException("用户名已存在");
        }

        SysUser user = new SysUser();
        BeanUtils.copyProperties(request, user);
        user.setPassword(passwordEncoder.encode(
                StringUtils.hasText(request.getPassword()) ? request.getPassword() : "123456"));
        if (user.getStatus() == null) {
            user.setStatus(1);
        }
        userMapper.insert(user);

        assignRoles(user.getId(), request.getRoleIds());
        return user.getId();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void update(Long id, UserSaveRequest request) {
        SysUser user = userMapper.selectById(id);
        if (user == null) {
            throw new BusinessException(404, "用户不存在");
        }

        long count = countByUsername(request.getUsername(), id);
        if (count > 0) {
            throw new BusinessException("用户名已存在");
        }

        user.setNickname(request.getNickname());
        user.setEmail(request.getEmail());
        user.setPhone(request.getPhone());
        user.setStatus(request.getStatus() == null ? 1 : request.getStatus());
        if (StringUtils.hasText(request.getPassword())) {
            user.setPassword(passwordEncoder.encode(request.getPassword()));
        }
        userMapper.updateById(user);

        if (request.getRoleIds() != null) {
            assignRoles(id, request.getRoleIds());
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        if (userMapper.selectById(id) == null) {
            throw new BusinessException(404, "用户不存在");
        }
        userMapper.deleteById(id);
        userRoleMapper.delete(new LambdaQueryWrapper<SysUserRole>().eq(SysUserRole::getUserId, id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void assignRoles(Long id, List<Long> roleIds) {
        if (userMapper.selectById(id) == null) {
            throw new BusinessException(404, "用户不存在");
        }

        List<Long> distinctRoleIds = roleIds == null
                ? List.of()
                : roleIds.stream().filter(Objects::nonNull).distinct().collect(Collectors.toList());
        if (!distinctRoleIds.isEmpty() && roleMapper.selectBatchIds(distinctRoleIds).size() != distinctRoleIds.size()) {
            throw new BusinessException("存在无效的角色ID");
        }

        userRoleMapper.delete(new LambdaQueryWrapper<SysUserRole>().eq(SysUserRole::getUserId, id));
        for (Long roleId : distinctRoleIds) {
            SysUserRole userRole = new SysUserRole();
            userRole.setUserId(id);
            userRole.setRoleId(roleId);
            userRoleMapper.insert(userRole);
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void updatePassword(String username, PasswordUpdateRequest request) {
        SysUser user = userMapper.selectByUsername(username);
        if (user == null) {
            throw new BusinessException(401, "请先登录");
        }
        if (!passwordEncoder.matches(request.getOldPassword(), user.getPassword())) {
            throw new BusinessException("原密码错误");
        }
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userMapper.updateById(user);
    }

    private long countByUsername(String username, Long excludeId) {
        return userMapper.selectCount(new LambdaQueryWrapper<SysUser>()
                .eq(SysUser::getUsername, username)
                .ne(excludeId != null, SysUser::getId, excludeId));
    }

    private SysUser fillRoles(SysUser user) {
        List<SysRole> roles = userMapper.selectRolesByUserId(user.getId());
        user.setRoles(roles);
        return user;
    }
}
