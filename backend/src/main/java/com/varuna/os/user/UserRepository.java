package com.varuna.os.user;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<UserEntity, UUID> {
    Optional<UserEntity> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    long countByCreatedAtAfter(Instant date);
    long countByLastLoginAtAfter(Instant date);
    Page<UserEntity> findByEmailContainingIgnoreCaseOrFullNameContainingIgnoreCase(String email, String name, Pageable pageable);

    @Query(value = "SELECT COUNT(DISTINCT u.id) FROM app_users u JOIN user_roles r ON r.user_id = u.id WHERE u.enabled = true AND r.role = :role", nativeQuery = true)
    long countEnabledByRoleName(@Param("role") String role);
}
