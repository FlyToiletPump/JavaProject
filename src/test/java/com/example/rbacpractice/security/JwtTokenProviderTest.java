package com.example.rbacpractice.security;

import com.example.rbacpractice.config.JwtProperties;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtTokenProviderTest {

    @Test
    void createValidateAndReadToken() {
        JwtProperties properties = new JwtProperties();
        properties.setSecret(Base64.getEncoder().encodeToString(
                "rbac-practice-jwt-secret-key-2026-please-change-me".getBytes(StandardCharsets.UTF_8)));
        properties.setExpirationMs(60_000L);

        JwtTokenProvider provider = new JwtTokenProvider(properties);
        String token = provider.createToken("admin");

        assertTrue(provider.validateToken(token));
        assertEquals("admin", provider.getUsername(token));
        assertFalse(provider.validateToken(token + "tampered"));
    }
}
