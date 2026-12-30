package com.varuna.os.directory;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpecialtyRepository extends JpaRepository<Specialty, UUID> {
    List<Specialty> findByActiveTrueOrderByDisplayOrderAscNameAsc();
    List<Specialty> findAllByOrderByDisplayOrderAscNameAsc();
    Optional<Specialty> findBySlugIgnoreCase(String slug);
}
