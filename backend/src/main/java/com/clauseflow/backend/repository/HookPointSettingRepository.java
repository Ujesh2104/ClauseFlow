package com.clauseflow.backend.repository;

import com.clauseflow.backend.entity.HookPointSetting;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HookPointSettingRepository extends JpaRepository<HookPointSetting, Long> {
}
