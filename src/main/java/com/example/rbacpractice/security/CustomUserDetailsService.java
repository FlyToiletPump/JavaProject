package com.example.rbacpractice.security;

import com.example.rbacpractice.entity.SysRole;
import com.example.rbacpractice.entity.SysUser;
import com.example.rbacpractice.mapper.SysUserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final SysUserMapper userMapper;

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        SysUser user = userMapper.selectByUsername(username);
        if (user == null) {
            throw new UsernameNotFoundException("用户不存在或已禁用");
        }

        Set<String> authorityNames = new LinkedHashSet<>();
        for (SysRole role : userMapper.selectRolesByUserId(user.getId())) {
            authorityNames.add("ROLE_" + role.getRoleCode());
        }
        authorityNames.addAll(userMapper.selectPermissionsByUserId(user.getId()));

        List<SimpleGrantedAuthority> authorities = authorityNames.stream()
                .map(SimpleGrantedAuthority::new)
                .collect(Collectors.toList());

        return User.withUsername(user.getUsername())
                .password(user.getPassword())
                .disabled(!Integer.valueOf(1).equals(user.getStatus()))
                .authorities(authorities)
                .build();
    }
}
