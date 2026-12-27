package com.clauseflow.backend.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/access")
public class RoleTestController {

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> adminOnly(Authentication authentication) {
        return ResponseEntity.ok(Map.of(
                "message", "Welcome, ADMIN!",
                "user", authentication.getName()
        ));
    }

    @GetMapping("/sales")
    @PreAuthorize("hasAnyRole('SALES', 'ADMIN')")
    public ResponseEntity<Map<String, String>> salesArea(Authentication authentication) {
        return ResponseEntity.ok(Map.of(
                "message", "Welcome to the SALES workspace!",
                "user", authentication.getName()
        ));
    }

    @GetMapping("/legal")
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<Map<String, String>> legalArea(Authentication authentication) {
        return ResponseEntity.ok(Map.of(
                "message", "Welcome to the LEGAL workspace!",
                "user", authentication.getName()
        ));
    }
}
