package com.example.rbacpractice.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.rbacpractice.common.BusinessException;
import com.example.rbacpractice.common.PageResult;
import com.example.rbacpractice.dto.RoleQueryRequest;
import com.example.rbacpractice.dto.RoleSaveRequest;
import com.example.rbacpractice.entity.SysMenu;
import com.example.rbacpractice.entity.SysRole;
import com.example.rbacpractice.entity.SysRoleMenu;
import com.example.rbacpractice.entity.SysUserRole;
import com.example.rbacpractice.mapper.SysMenuMapper;
import com.example.rbacpractice.mapper.SysRoleMapper;
import com.example.rbacpractice.mapper.SysRoleMenuMapper;
import com.example.rbacpractice.mapper.SysUserRoleMapper;
import com.example.rbacpractice.service.SysRoleService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SysRoleServiceImpl implements SysRoleService {

    private final SysRoleMapper roleMapper;
    private final SysMenuMapper menuMapper;
    private final SysRoleMenuMapper roleMenuMapper;
    private final SysUserRoleMapper userRoleMapper;

    @Override
    public PageResult<SysRole> page(RoleQueryRequest request) {
        LambdaQueryWrapper<SysRole> wrapper = new LambdaQueryWrapper<SysRole>()
                .like(StringUtils.hasText(request.getRoleCode()), SysRole::getRoleCode, request.getRoleCode())
                .like(StringUtils.hasText(request.getRoleName()), SysRole::getRoleName, request.getRoleName())
                .eq(request.getStatus() != null, SysRole::getStatus, request.getStatus())
                .orderByAsc(SysRole::getId);

        IPage<SysRole> page = roleMapper.selectPage(new Page<>(request.getPageNum(), request.getPageSize()), wrapper);
        return PageResult.of(page, this::fillMenuIds);
    }

    @Override
    public SysRole detail(Long id) {
        SysRole role = roleMapper.selectById(id);
        if (role == null) {
            throw new BusinessException(404, "角色不存在");
        }
        return fillMenuIds(role);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Long create(RoleSaveRequest request) {
        if (countByCode(request.getRoleCode(), null) > 0) {
            throw new BusinessException("角色编码已存在");
        }

        SysRole role = new SysRole();
        BeanUtils.copyProperties(request, role);
        if (role.getStatus() == null) {
            role.setStatus(1);
        }
        roleMapper.insert(role);

        assignMenus(role.getId(), request.getMenuIds());
        return role.getId();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void update(Long id, RoleSaveRequest request) {
        SysRole role = roleMapper.selectById(id);
        if (role == null) {
            throw new BusinessException(404, "角色不存在");
        }
        if (countByCode(request.getRoleCode(), id) > 0) {
            throw new BusinessException("角色编码已存在");
        }

        BeanUtils.copyProperties(request, role);
        role.setId(id);
        role.setStatus(request.getStatus() == null ? 1 : request.getStatus());
        roleMapper.updateById(role);

        if (request.getMenuIds() != null) {
            assignMenus(id, request.getMenuIds());
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        if (roleMapper.selectById(id) == null) {
            throw new BusinessException(404, "角色不存在");
        }
        roleMapper.deleteById(id);
        roleMenuMapper.delete(new LambdaQueryWrapper<SysRoleMenu>().eq(SysRoleMenu::getRoleId, id));
        userRoleMapper.delete(new LambdaQueryWrapper<SysUserRole>().eq(SysUserRole::getRoleId, id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void assignMenus(Long id, List<Long> menuIds) {
        if (roleMapper.selectById(id) == null) {
            throw new BusinessException(404, "角色不存在");
        }

        List<Long> distinctMenuIds = menuIds == null
                ? List.of()
                : menuIds.stream().filter(Objects::nonNull).distinct().collect(Collectors.toList());
        if (!distinctMenuIds.isEmpty() && menuMapper.selectBatchIds(distinctMenuIds).size() != distinctMenuIds.size()) {
            throw new BusinessException("存在无效的菜单ID");
        }

        roleMenuMapper.delete(new LambdaQueryWrapper<SysRoleMenu>().eq(SysRoleMenu::getRoleId, id));
        for (Long menuId : distinctMenuIds) {
            SysRoleMenu roleMenu = new SysRoleMenu();
            roleMenu.setRoleId(id);
            roleMenu.setMenuId(menuId);
            roleMenuMapper.insert(roleMenu);
        }
    }

    private long countByCode(String roleCode, Long excludeId) {
        return roleMapper.selectCount(new LambdaQueryWrapper<SysRole>()
                .eq(SysRole::getRoleCode, roleCode)
                .ne(excludeId != null, SysRole::getId, excludeId));
    }

    private SysRole fillMenuIds(SysRole role) {
        List<Long> menuIds = menuMapper.selectMenusByRoleId(role.getId()).stream()
                .map(SysMenu::getId)
                .collect(Collectors.toList());
        role.setMenuIds(menuIds);
        return role;
    }
}
