package com.varuna.os.request;

import com.varuna.os.user.UserEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "service_requests")
public class ServiceRequest {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "reference_no", nullable = false, unique = true, length = 32) private String referenceNo;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "customer_id") private UserEntity customer;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "created_by") private UserEntity createdBy;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "assigned_to") private UserEntity assignedTo;
    @Column(name = "contact_name", nullable = false, length = 120) private String contactName;
    @Column(name = "contact_email", length = 160) private String contactEmail;
    @Column(name = "contact_phone", length = 32) private String contactPhone;
    @Column(name = "contact_location", length = 160) private String contactLocation;
    @Enumerated(EnumType.STRING) @Column(name = "service_type", nullable = false, length = 50) private ServiceType serviceType;
    @Column(nullable = false, length = 180) private String subject;
    @Column(nullable = false, columnDefinition = "text") private String description;
    @Column(name = "details_json", columnDefinition = "text") private String detailsJson;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 40) private RequestStatus status = RequestStatus.NEW;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private RequestPriority priority = RequestPriority.NORMAL;
    @Column(name = "follow_up_date") private LocalDate followUpDate;
    @Column(name = "source_page", length = 300) private String sourcePage;
    @Column(name = "consent_granted", nullable = false) private boolean consentGranted;
    @Column(name = "consent_policy_version", length = 40) private String consentPolicyVersion;
    @Column(name = "consent_purpose", length = 100) private String consentPurpose;
    @Column(name = "consented_at") private Instant consentedAt;
    @Column(name = "internal_note", columnDefinition = "text") private String internalNote;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();
    @Column(name = "updated_at", nullable = false) private Instant updatedAt = Instant.now();
    @Column(name = "closed_at") private Instant closedAt;

    protected ServiceRequest() {}

    public ServiceRequest(String referenceNo, UserEntity customer, UserEntity createdBy, String contactName, String contactEmail,
                          String contactPhone, String contactLocation, ServiceType serviceType, String subject, String description,
                          String detailsJson, String sourcePage, boolean consentGranted, String consentPolicyVersion, String consentPurpose) {
        this.referenceNo = referenceNo;
        this.customer = customer;
        this.createdBy = createdBy;
        this.contactName = contactName;
        this.contactEmail = contactEmail;
        this.contactPhone = contactPhone;
        this.contactLocation = contactLocation;
        this.serviceType = serviceType;
        this.subject = subject;
        this.description = description;
        this.detailsJson = detailsJson;
        this.sourcePage = sourcePage;
        this.consentGranted = consentGranted;
        this.consentPolicyVersion = consentPolicyVersion;
        this.consentPurpose = consentPurpose;
        this.consentedAt = consentGranted ? Instant.now() : null;
    }

    @PreUpdate void touch() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public String getReferenceNo() { return referenceNo; }
    public UserEntity getCustomer() { return customer; }
    public String getContactName() { return contactName; }
    public String getContactEmail() { return contactEmail; }
    public String getContactPhone() { return contactPhone; }
    public String getContactLocation() { return contactLocation; }
    public ServiceType getServiceType() { return serviceType; }
    public String getSubject() { return subject; }
    public String getDescription() { return description; }
    public String getDetailsJson() { return detailsJson; }
    public RequestStatus getStatus() { return status; }
    public RequestPriority getPriority() { return priority; }
    public LocalDate getFollowUpDate() { return followUpDate; }
    public String getSourcePage() { return sourcePage; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public UserEntity getAssignedTo() { return assignedTo; }
    public String getInternalNote() { return internalNote; }

    public void setStatus(RequestStatus v) {
        status = v;
        if (v == RequestStatus.COMPLETED || v == RequestStatus.CANCELLED) closedAt = Instant.now();
        else closedAt = null;
    }
    public void setPriority(RequestPriority v) { priority = v; }
    public void setFollowUpDate(LocalDate v) { followUpDate = v; }
    public void setAssignedTo(UserEntity v) { assignedTo = v; }
    public void setInternalNote(String v) { internalNote = v; }
}
