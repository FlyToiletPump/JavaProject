package com.example.rbacpractice.vo;

import com.example.rbacpractice.entity.SysMenu;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProfileVO {

    private String username;

    private String nickname;

    private String email;

    private String phone;

    private List<String> roles;

    private List<String> permissions;

    private List<SysMenu> menus;
}
