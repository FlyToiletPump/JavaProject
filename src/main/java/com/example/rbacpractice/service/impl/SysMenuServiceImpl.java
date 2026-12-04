package com.example.rbacpractice.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.example.rbacpractice.common.BusinessException;
import com.example.rbacpractice.dto.MenuSaveRequest;
import com.example.rbacpractice.entity.SysMenu;
import com.example.rbacpractice.entity.SysRoleMenu;
import com.example.rbacpractice.entity.SysUser;
import com.example.rbacpractice.mapper.SysMenuMapper;
import com.example.rbacpractice.mapper.SysRoleMenuMapper;
import com.example.rbacpractice.mapper.SysUserMapper;
import com.example.rbacpractice.service.SysMenuService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SysMenuServiceImpl implements SysMenuService {

    private final SysMenuMapper menuMapper;
    private final SysUserMapper userMapper;
    private final SysRoleMenuMapper roleMenuMapper;

    @Override
    public List<SysMenu> listAll() {
        return menuMapper.selectList(new LambdaQueryWrapper<SysMenu>()
                .orderByAsc(SysMenu::getParentId)
                .orderByAsc(SysMenu::getSort));
    }

    @Override
    public List<SysMenu> tree() {
        return buildTree(listAll());
    }

    @Override
    public List<SysMenu> currentUserMenus(String username) {
        SysUser user = userMapper.selectByUsername(username);
        if (user == null) {
            throw new BusinessException(401, "请先登录");
        }
        return buildTree(userMapper.selectMenusByUserId(user.getId()));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Long create(MenuSaveRequest request) {
        SysMenu menu = new SysMenu();
        BeanUtils.copyProperties(request, menu);
        menuMapper.insert(menu);
        return menu.getId();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void update(Long id, MenuSaveRequest request) {
        SysMenu menu = menuMapper.selectById(id);
        if (menu == null) {
            throw new BusinessException(404, "菜单不存在");
        }
        BeanUtils.copyProperties(request, menu);
        menu.setId(id);
        menuMapper.updateById(menu);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        if (menuMapper.selectById(id) == null) {
            throw new BusinessException(404, "菜单不存在");
        }
        Long children = menuMapper.selectCount(new LambdaQueryWrapper<SysMenu>().eq(SysMenu::getParentId, id));
        if (children != null && children > 0) {
            throw new BusinessException("请先删除子菜单");
        }
        menuMapper.deleteById(id);
        roleMenuMapper.delete(new LambdaQueryWrapper<SysRoleMenu>().eq(SysRoleMenu::getMenuId, id));
    }

    private List<SysMenu> buildTree(List<SysMenu> menus) {
        Map<Long, List<SysMenu>> childrenByParent = menus.stream()
                .collect(Collectors.groupingBy(menu -> menu.getParentId() == null ? 0L : menu.getParentId(),
                        LinkedHashMap::new, Collectors.toList()));
        childrenByParent.values().forEach(children ->
                children.sort(Comparator.comparingInt(menu -> menu.getSort() == null ? 0 : menu.getSort())));

        List<SysMenu> roots = childrenByParent.getOrDefault(0L, new ArrayList<>());
        roots.forEach(root -> fillChildren(root, childrenByParent));
        return roots;
    }

    private void fillChildren(SysMenu parent, Map<Long, List<SysMenu>> childrenByParent) {
        List<SysMenu> children = childrenByParent.get(parent.getId());
        if (children == null || children.isEmpty()) {
            return;
        }
        parent.setChildren(children);
        children.forEach(child -> fillChildren(child, childrenByParent));
    }
}
