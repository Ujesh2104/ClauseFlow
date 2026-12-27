package com.clauseflow.backend.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/admin/permissions")
@PreAuthorize("hasRole('ADMIN')")
public class AdminRoleController {

    private static final List<String> ROLES = List.of("Admin", "Legal", "Sales");
    private static final List<String> ACTIONS = List.of(
            "view", "viewAll", "create", "edit", "submit", "approve", "execute", "renew", "manageRoles"
    );

    private static final Map<String, Set<String>> LOCKED_ACTIONS = Map.of(
            "Admin", Set.of("view", "viewAll", "manageRoles"),
            "Legal", Set.of("view", "viewAll", "manageRoles"),
            "Sales", Set.of("view", "viewAll", "approve", "execute", "renew", "manageRoles")
    );

    private final Map<String, Map<String, Boolean>> matrix = new ConcurrentHashMap<>();

    public AdminRoleController() {
        resetMatrixToDefaults();
    }

    public record UpdatePermissionRequest(
            @NotBlank(message = "Role is required.")
            String role,

            @NotBlank(message = "Action is required.")
            String action,

            boolean enabled
    ) {}

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Map<String, Boolean>>> getPermissionsMatrix() {
        return ResponseEntity.ok(snapshotMatrix());
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Map<String, Boolean>>> updatePermission(
            @Valid @RequestBody UpdatePermissionRequest request
    ) {
        String role = normalizeRoleName(request.role());
        String action = request.action().trim();
        if (!ACTIONS.contains(action)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid permission action: " + action);
        }
        if (LOCKED_ACTIONS.getOrDefault(role, Set.of()).contains(action)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This permission is locked by workspace policy.");
        }

        matrix.get(role).put(action, request.enabled());
        return ResponseEntity.ok(snapshotMatrix());
    }

    @PostMapping("/reset")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Map<String, Boolean>>> resetPermissions() {
        resetMatrixToDefaults();
        return ResponseEntity.ok(snapshotMatrix());
    }

    private String normalizeRoleName(String rawRole) {
        String trimmed = rawRole.trim();
        return ROLES.stream()
                .filter(r -> r.equalsIgnoreCase(trimmed))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid role: " + rawRole));
    }

    private synchronized void resetMatrixToDefaults() {
        matrix.clear();
        matrix.put("Admin", new ConcurrentHashMap<>(Map.of(
                "view", true, "viewAll", true, "create", true, "edit", true,
                "submit", true, "approve", true, "execute", true, "renew", true, "manageRoles", true
        )));
        matrix.put("Legal", new ConcurrentHashMap<>(Map.of(
                "view", true, "viewAll", true, "create", true, "edit", true,
                "submit", false, "approve", true, "execute", true, "renew", true, "manageRoles", false
        )));
        matrix.put("Sales", new ConcurrentHashMap<>(Map.of(
                "view", true, "viewAll", false, "create", true, "edit", true,
                "submit", true, "approve", false, "execute", false, "renew", false, "manageRoles", false
        )));
    }

    private Map<String, Map<String, Boolean>> snapshotMatrix() {
        Map<String, Map<String, Boolean>> copy = new LinkedHashMap<>();
        for (String role : ROLES) {
            Map<String, Boolean> rolePerms = new LinkedHashMap<>();
            Map<String, Boolean> source = matrix.getOrDefault(role, Map.of());
            for (String action : ACTIONS) {
                rolePerms.put(action, Boolean.TRUE.equals(source.get(action)));
            }
            copy.put(role, rolePerms);
        }
        return copy;
    }
}
