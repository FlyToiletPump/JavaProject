package com.example.rbacpractice.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.example.rbacpractice.common.BusinessException;
import com.example.rbacpractice.dto.LoginRequest;
import com.example.rbacpractice.dto.RegisterRequest;
import com.example.rbacpractice.entity.SysRole;
import com.example.rbacpractice.entity.SysUser;
import com.example.rbacpractice.entity.SysUserRole;
import com.example.rbacpractice.mapper.SysRoleMapper;
import com.example.rbacpractice.mapper.SysUserMapper;
import com.example.rbacpractice.mapper.SysUserRoleMapper;
import com.example.rbacpractice.security.CustomUserDetailsService;
import com.example.rbacpractice.security.JwtTokenProvider;
import com.example.rbacpractice.service.AuthService;
import com.example.rbacpractice.vo.LoginVO;
import com.example.rbacpractice.vo.ProfileVO;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final CustomUserDetailsService userDetailsService;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final SysUserMapper userMapper;
    private final SysRoleMapper roleMapper;
    private final SysUserRoleMapper userRoleMapper;

    @Override
    public LoginVO login(LoginRequest request) {
        UserDetails userDetails;
        try {
            userDetails = userDetailsService.loadUserByUsername(request.getUsername());
        } catch (UsernameNotFoundException ex) {
            throw new BusinessException(401, "用户名或密码错误");
        }
        if (!passwordEncoder.matches(request.getPassword(), userDetails.getPassword())) {
            throw new BusinessException(401, "用户名或密码错误");
        }

        SysUser user = userMapper.selectByUsername(request.getUsername());
        List<String> roleCodes = userMapper.selectRolesByUserId(user.getId()).stream()
                .map(SysRole::getRoleCode)
                .collect(Collectors.toList());
        List<String> permissions = userMapper.selectPermissionsByUserId(user.getId());

        return LoginVO.builder()
                .token(tokenProvider.createToken(userDetails.getUsername()))
                .tokenType("Bearer")
                .username(user.getUsername())
                .nickname(user.getNickname())
                .roles(roleCodes)
                .permissions(permissions)
                .build();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void register(RegisterRequest request) {
        Long count = userMapper.selectCount(new LambdaQueryWrapper<SysUser>()
                .eq(SysUser::getUsername, request.getUsername()));
        if (count != null && count > 0) {
            throw new BusinessException("用户名已存在");
        }

        SysUser user = new SysUser();
        user.setUsername(request.getUsername());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setNickname(StringUtils.hasText(request.getNickname()) ? request.getNickname() : request.getUsername());
        user.setEmail(request.getEmail());
        user.setPhone(request.getPhone());
        user.setStatus(1);
        userMapper.insert(user);

        SysRole defaultRole = roleMapper.selectOne(new LambdaQueryWrapper<SysRole>()
                .eq(SysRole::getRoleCode, "USER"));
        if (defaultRole != null) {
            SysUserRole userRole = new SysUserRole();
            userRole.setUserId(user.getId());
            userRole.setRoleId(defaultRole.getId());
            userRoleMapper.insert(userRole);
        }
    }

    @Override
    public ProfileVO profile(String username) {
        SysUser user = userMapper.selectByUsername(username);
        if (user == null) {
            throw new BusinessException(401, "请先登录");
        }
        List<String> roleCodes = userMapper.selectRolesByUserId(user.getId()).stream()
                .map(SysRole::getRoleCode)
                .collect(Collectors.toList());
        return ProfileVO.builder()
                .username(user.getUsername())
                .nickname(user.getNickname())
                .email(user.getEmail())
                .phone(user.getPhone())
                .roles(roleCodes)
                .permissions(Collections.unmodifiableList(userMapper.selectPermissionsByUserId(user.getId())))
                .menus(userMapper.selectMenusByUserId(user.getId()))
                .build();
    }
}
