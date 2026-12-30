package com.varuna.os.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface RefreshSessionRepository extends JpaRepository<RefreshSession, UUID> {
    Optional<RefreshSession> findByTokenHashAndRevokedAtIsNull(String tokenHash);
 java.util.List<RefreshSession> findByUserIdAndRevokedAtIsNull(java.util.UUID userId);
}
