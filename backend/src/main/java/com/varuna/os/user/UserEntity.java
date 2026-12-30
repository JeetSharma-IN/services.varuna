package com.varuna.os.user;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "app_users")
public class UserEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "full_name", nullable = false, length = 120) private String fullName;
    @Column(nullable = false, unique = true, length = 160) private String email;
    @Column(name = "password_hash", nullable = false, length = 100) private String passwordHash;
    @Column(length = 32) private String phone;
    @Column(length = 100) private String country;
    @Column(length = 100) private String city;
    @Column(name = "date_of_birth") private LocalDate dateOfBirth;
    @Column(nullable = false) private boolean enabled = true;
    @Column(name = "email_verified", nullable = false) private boolean emailVerified = false;
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_roles", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "role", nullable = false)
    @Enumerated(EnumType.STRING)
    private Set<UserRole> roles = new HashSet<>();
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();
    @Column(name = "updated_at", nullable = false) private Instant updatedAt = Instant.now();
    @Column(name = "last_login_at") private Instant lastLoginAt;
    @Column(name = "privacy_consent_at") private Instant privacyConsentAt;
    @Column(name = "privacy_policy_version", length = 40) private String privacyPolicyVersion;

    protected UserEntity() {}
    public UserEntity(String fullName, String email, String passwordHash) {
        this.fullName = fullName; this.email = email; this.passwordHash = passwordHash;
        this.roles.add(UserRole.CUSTOMER);
    }
    @PreUpdate void touch() { updatedAt = Instant.now(); }
    public UUID getId() { return id; }
    public String getFullName() { return fullName; }
    public void setFullName(String v) { fullName = v; }
    public String getEmail() { return email; }
    public void setEmail(String v) { email = v; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String v) { passwordHash = v; }
    public String getPhone() { return phone; }
    public void setPhone(String v) { phone = v; }
    public String getCountry() { return country; }
    public void setCountry(String v) { country = v; }
    public String getCity() { return city; }
    public void setCity(String v) { city = v; }
    public LocalDate getDateOfBirth() { return dateOfBirth; }
    public void setDateOfBirth(LocalDate v) { dateOfBirth = v; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean v) { enabled = v; }
    public boolean isEmailVerified() { return emailVerified; }
    public void setEmailVerified(boolean v) { emailVerified = v; }
    public Set<UserRole> getRoles() { return roles; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getLastLoginAt() { return lastLoginAt; }
    public Instant getPrivacyConsentAt() { return privacyConsentAt; }
    public void setPrivacyConsent(String version) { this.privacyConsentAt = Instant.now(); this.privacyPolicyVersion = version; }
    public void setLastLoginAt(Instant v) { lastLoginAt = v; }
}
