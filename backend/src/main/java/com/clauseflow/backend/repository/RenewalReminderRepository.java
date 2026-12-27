package com.clauseflow.backend.repository;

import com.clauseflow.backend.entity.RenewalReminder;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RenewalReminderRepository extends JpaRepository<RenewalReminder, Long> {
    List<RenewalReminder> findByUserEmailOrderByCreatedAtDesc(String userEmail);
    Optional<RenewalReminder> findByContractIdAndUserEmail(Long contractId, String userEmail);
}
