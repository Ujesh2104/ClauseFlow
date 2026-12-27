package com.clauseflow.backend.controller;

import com.clauseflow.backend.entity.Clause;
import com.clauseflow.backend.repository.ClauseRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/clauses")
public class ClauseController {

    private final ClauseRepository clauseRepository;

    public ClauseController(ClauseRepository clauseRepository) {
        this.clauseRepository = clauseRepository;
    }

    public record ClauseRequest(
            @NotBlank(message = "Title is required.")
            @Size(max = 255, message = "Title must be at most 255 characters.")
            String title,

            @NotBlank(message = "Category is required.")
            @Size(max = 100, message = "Category must be at most 100 characters.")
            String category,

            @NotBlank(message = "Content is required.")
            String content,

            @Size(max = 20, message = "Risk level must be at most 20 characters.")
            String riskLevel
    ) {}

    public record ClauseResponse(
            Long id,
            String title,
            String category,
            String content,
            String riskLevel,
            String createdByEmail,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ClauseResponse from(Clause clause) {
            return new ClauseResponse(
                    clause.getId(),
                    clause.getTitle(),
                    clause.getCategory(),
                    clause.getContent(),
                    clause.getRiskLevel(),
                    clause.getCreatedByEmail(),
                    clause.getCreatedAt(),
                    clause.getUpdatedAt()
            );
        }
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<ClauseResponse>> listClauses(
            @RequestParam(required = false) String category
    ) {
        List<Clause> clauses = (category != null && !category.isBlank())
                ? clauseRepository.findByCategoryIgnoreCaseOrderByUpdatedAtDesc(category.trim())
                : clauseRepository.findAllByOrderByUpdatedAtDesc();

        return ResponseEntity.ok(clauses.stream().map(ClauseResponse::from).toList());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<ClauseResponse> createClause(
            @Valid @RequestBody ClauseRequest request,
            Authentication authentication
    ) {
        Clause clause = new Clause();
        applyRequest(clause, request);
        clause.setCreatedByEmail(authentication.getName());

        Clause saved = clauseRepository.save(clause);
        return ResponseEntity.status(HttpStatus.CREATED).body(ClauseResponse.from(saved));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<ClauseResponse> updateClause(
            @PathVariable Long id,
            @Valid @RequestBody ClauseRequest request
    ) {
        Clause clause = findClauseOrThrow(id);
        applyRequest(clause, request);

        Clause updated = clauseRepository.save(clause);
        return ResponseEntity.ok(ClauseResponse.from(updated));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteClause(@PathVariable Long id) {
        Clause clause = findClauseOrThrow(id);
        clauseRepository.delete(clause);
        return ResponseEntity.noContent().build();
    }

    private Clause findClauseOrThrow(Long id) {
        return clauseRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Clause not found."));
    }

    private void applyRequest(Clause clause, ClauseRequest request) {
        clause.setTitle(request.title().trim());
        clause.setCategory(request.category().trim());
        clause.setContent(request.content().trim());
        String normalizedRisk = (request.riskLevel() != null && !request.riskLevel().isBlank())
                ? request.riskLevel().trim().toUpperCase()
                : "LOW";
        clause.setRiskLevel(normalizedRisk);
    }
}
