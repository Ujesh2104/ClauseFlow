package com.clauseflow.backend.repository;

import com.clauseflow.backend.entity.DealLinkLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DealLinkLogRepository extends JpaRepository<DealLinkLog, Long> {
    List<DealLinkLog> findTop20ByOrderByCreatedAtDesc();
}
