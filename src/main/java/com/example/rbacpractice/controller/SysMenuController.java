package com.example.rbacpractice.controller;

import com.example.rbacpractice.common.ApiResponse;
import com.example.rbacpractice.dto.MenuSaveRequest;
import com.example.rbacpractice.entity.SysMenu;
import com.example.rbacpractice.security.SecurityUtils;
import com.example.rbacpractice.service.SysMenuService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/menus")
@RequiredArgsConstructor
public class SysMenuController {

    private final SysMenuService menuService;

    @GetMapping
    @PreAuthorize("hasAuthority('system:menu:list')")
    public ApiResponse<List<SysMenu>> list() {
        return ApiResponse.ok(menuService.listAll());
    }

    @GetMapping("/tree")
    @PreAuthorize("hasAuthority('system:menu:list')")
    public ApiResponse<List<SysMenu>> tree() {
        return ApiResponse.ok(menuService.tree());
    }

    @GetMapping("/current")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<List<SysMenu>> currentUserMenus() {
        return ApiResponse.ok(menuService.currentUserMenus(SecurityUtils.currentUsername()));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('system:menu:add')")
    public ApiResponse<Long> create(@Valid @RequestBody MenuSaveRequest request) {
        return ApiResponse.ok(menuService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('system:menu:edit')")
    public ApiResponse<Void> update(@PathVariable Long id, @Valid @RequestBody MenuSaveRequest request) {
        menuService.update(id, request);
        return ApiResponse.ok();
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('system:menu:delete')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        menuService.delete(id);
        return ApiResponse.ok();
    }
}
