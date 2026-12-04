package com.example.rbacpractice.service;

import com.example.rbacpractice.dto.MenuSaveRequest;
import com.example.rbacpractice.entity.SysMenu;

import java.util.List;

public interface SysMenuService {

    List<SysMenu> listAll();

    List<SysMenu> tree();

    List<SysMenu> currentUserMenus(String username);

    Long create(MenuSaveRequest request);

    void update(Long id, MenuSaveRequest request);

    void delete(Long id);
}
