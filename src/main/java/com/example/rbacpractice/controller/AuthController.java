package com.example.rbacpractice.controller;

import com.example.rbacpractice.common.ApiResponse;
import com.example.rbacpractice.dto.LoginRequest;
import com.example.rbacpractice.dto.RegisterRequest;
import com.example.rbacpractice.security.SecurityUtils;
import com.example.rbacpractice.service.AuthService;
import com.example.rbacpractice.vo.LoginVO;
import com.example.rbacpractice.vo.ProfileVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public ApiResponse<LoginVO> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.ok(authService.login(request));
    }

    @PostMapping("/register")
    public ApiResponse<Void> register(@Valid @RequestBody RegisterRequest request) {
        authService.register(request);
        return ApiResponse.ok();
    }

    @GetMapping("/me")
    public ApiResponse<ProfileVO> me() {
        return ApiResponse.ok(authService.profile(SecurityUtils.currentUsername()));
    }
}
