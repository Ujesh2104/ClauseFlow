package com.clauseflow.backend.repository;

import com.clauseflow.backend.entity.SignatureRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SignatureRequestRepository extends JpaRepository<SignatureRequest, Long> {
    List<SignatureRequest> findByContractIdOrderByCreatedAtDesc(Long contractId);
}
