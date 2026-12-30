package com.varuna.os.auth;
import com.varuna.os.user.UserEntity;import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="account_tokens")
public class AccountToken {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="user_id") private UserEntity user;
 @Column(name="token_hash",nullable=false,unique=true,length=64) private String tokenHash;
 @Column(nullable=false,length=30) private String purpose;
 @Column(name="expires_at",nullable=false) private Instant expiresAt;
 @Column(name="used_at") private Instant usedAt;
 @Column(name="created_at",nullable=false) private Instant createdAt=Instant.now();
 protected AccountToken(){}
 public AccountToken(UserEntity user,String tokenHash,String purpose,Instant expiresAt){this.user=user;this.tokenHash=tokenHash;this.purpose=purpose;this.expiresAt=expiresAt;}
 public UserEntity getUser(){return user;}public String getPurpose(){return purpose;}public Instant getExpiresAt(){return expiresAt;}public boolean isUsed(){return usedAt!=null;}public void use(){usedAt=Instant.now();}
}
