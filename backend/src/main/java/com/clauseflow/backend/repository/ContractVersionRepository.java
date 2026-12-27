package com.clauseflow.backend.repository;

import com.clauseflow.backend.entity.ContractVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ContractVersionRepository extends JpaRepository<ContractVersion, Long> {
    List<ContractVersion> findByContractIdOrderByVersionNumberDesc(Long contractId);
    Optional<ContractVersion> findTopByContractIdOrderByVersionNumberDesc(Long contractId);
}
