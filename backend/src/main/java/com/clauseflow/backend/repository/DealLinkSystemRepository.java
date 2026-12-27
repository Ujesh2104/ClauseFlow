package com.clauseflow.backend.repository;

import com.clauseflow.backend.entity.DealLinkSystem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DealLinkSystemRepository extends JpaRepository<DealLinkSystem, String> {
    List<DealLinkSystem> findAllByOrderByCategoryAscNameAsc();
}
