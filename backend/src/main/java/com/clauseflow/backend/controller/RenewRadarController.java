package com.clauseflow.backend.controller;

import com.clauseflow.backend.entity.RenewalReminder;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.RenewalReminderRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/renewals/reminders")
public class RenewRadarController {

    private final RenewalReminderRepository reminderRepository;
    private final ContractRepository contractRepository;

    public RenewRadarController(
            RenewalReminderRepository reminderRepository,
            ContractRepository contractRepository
    ) {
        this.reminderRepository = reminderRepository;
        this.contractRepository = contractRepository;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<Long>> getMyReminders(Authentication authentication) {
        List<Long> ids = reminderRepository
                .findByUserEmailOrderByCreatedAtDesc(authentication.getName())
                .stream()
                .map(RenewalReminder::getContractId)
                .toList();
        return ResponseEntity.ok(ids);
    }

    @PutMapping("/{contractId}")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<Long>> toggleReminder(
            @PathVariable Long contractId,
            @RequestParam(defaultValue = "true") boolean enabled,
            Authentication authentication
    ) {
        if (!contractRepository.existsById(contractId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Contract not found.");
        }
        String email = authentication.getName();
        var existing = reminderRepository.findByContractIdAndUserEmail(contractId, email);
        if (enabled && existing.isEmpty()) {
            RenewalReminder reminder = new RenewalReminder();
            reminder.setContractId(contractId);
            reminder.setUserEmail(email);
            reminderRepository.save(reminder);
        } else if (!enabled && existing.isPresent()) {
            reminderRepository.delete(existing.get());
        }

        return getMyReminders(authentication);
    }
}
