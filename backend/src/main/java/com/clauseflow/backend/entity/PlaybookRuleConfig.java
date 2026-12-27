package com.clauseflow.backend.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "playbook_rules")
public class PlaybookRuleConfig {

    @Id
    private Long id = 1L;

    @Column(name = "payment_days_max", nullable = false)
    private int paymentDaysMax = 45;

    @Column(name = "liability_cap_required", nullable = false)
    private boolean liabilityCapRequired = true;

    @Column(name = "notice_days_min", nullable = false)
    private int noticeDaysMin = 30;

    @Column(name = "updated_by_email", length = 255)
    private String updatedByEmail;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    protected void touchTimestamp() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public int getPaymentDaysMax() { return paymentDaysMax; }
    public void setPaymentDaysMax(int paymentDaysMax) { this.paymentDaysMax = paymentDaysMax; }
    public boolean isLiabilityCapRequired() { return liabilityCapRequired; }
    public void setLiabilityCapRequired(boolean liabilityCapRequired) { this.liabilityCapRequired = liabilityCapRequired; }
    public int getNoticeDaysMin() { return noticeDaysMin; }
    public void setNoticeDaysMin(int noticeDaysMin) { this.noticeDaysMin = noticeDaysMin; }
    public String getUpdatedByEmail() { return updatedByEmail; }
    public void setUpdatedByEmail(String updatedByEmail) { this.updatedByEmail = updatedByEmail; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
