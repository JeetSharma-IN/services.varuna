package com.varuna.os.auth;

import com.varuna.os.user.UserEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name="refresh_sessions")
public class RefreshSession {
    @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="user_id") private UserEntity user;
    @Column(name="token_hash", nullable=false, unique=true, length=64) private String tokenHash;
    @Column(name="expires_at", nullable=false) private Instant expiresAt;
    @Column(name="revoked_at") private Instant revokedAt;
    @Column(name="created_at", nullable=false) private Instant createdAt=Instant.now();
    @Column(name="user_agent", length=500) private String userAgent;
    @Column(name="ip_address", length=64) private String ipAddress;
    protected RefreshSession() {}
    public RefreshSession(UserEntity user, String tokenHash, Instant expiresAt, String userAgent, String ipAddress) {
        this.user=user; this.tokenHash=tokenHash; this.expiresAt=expiresAt; this.userAgent=userAgent; this.ipAddress=ipAddress;
    }
    public UUID getId(){return id;} public UserEntity getUser(){return user;} public String getTokenHash(){return tokenHash;}
    public Instant getExpiresAt(){return expiresAt;} public Instant getRevokedAt(){return revokedAt;}
    public void revoke(){revokedAt=Instant.now();}
}
