package com.example.rbacpractice.vo;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginVO {

    private String token;

    private String tokenType;

    private String username;

    private String nickname;

    private List<String> roles;

    private List<String> permissions;
}
