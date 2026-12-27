package com.clauseflow.backend.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "hookpoint_settings")
public class HookPointSetting {

    @Id
    private Long id = 1L;

    @Column(name = "enabled_events_json", nullable = false, columnDefinition = "TEXT")
    private String enabledEventsJson = "{}";

    @Column(name = "target_url", nullable = false, length = 500)
    private String targetUrl = "";

    @Column(name = "updated_by_email", length = 255)
    private String updatedByEmail;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    protected void touch() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getEnabledEventsJson() { return enabledEventsJson; }
    public void setEnabledEventsJson(String enabledEventsJson) { this.enabledEventsJson = enabledEventsJson; }
    public String getTargetUrl() { return targetUrl; }
    public void setTargetUrl(String targetUrl) { this.targetUrl = targetUrl; }
    public String getUpdatedByEmail() { return updatedByEmail; }
    public void setUpdatedByEmail(String updatedByEmail) { this.updatedByEmail = updatedByEmail; }
    public Instant getUpdatedAt() { return updatedAt; }
}
