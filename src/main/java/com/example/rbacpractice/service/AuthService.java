package com.example.rbacpractice.service;

import com.example.rbacpractice.dto.LoginRequest;
import com.example.rbacpractice.dto.RegisterRequest;
import com.example.rbacpractice.vo.LoginVO;
import com.example.rbacpractice.vo.ProfileVO;

public interface AuthService {

    LoginVO login(LoginRequest request);

    void register(RegisterRequest request);

    ProfileVO profile(String username);
}
