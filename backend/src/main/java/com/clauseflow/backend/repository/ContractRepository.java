package com.clauseflow.backend.repository;

import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.ContractStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ContractRepository extends JpaRepository<Contract, Long> {
    List<Contract> findByCreatedByIdOrderByCreatedAtDesc(Long userId);
    List<Contract> findByStatusOrderByCreatedAtDesc(ContractStatus status);
    List<Contract> findAllByOrderByCreatedAtDesc();
}
