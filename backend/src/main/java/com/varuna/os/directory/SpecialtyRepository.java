package com.varuna.os.directory;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpecialtyRepository extends JpaRepository<Specialty, UUID> {
    List<Specialty> findByActiveTrueOrderByDisplayOrderAscNameAsc();
    List<Specialty> findAllByOrderByDisplayOrderAscNameAsc();
    Optional<Specialty> findBySlugIgnoreCase(String slug);

    @Query("select s from Specialty s where s.active = true " +
           "and (:hasQ = false or lower(s.name) like :qPattern or lower(coalesce(s.description, '')) like :qPattern) " +
           "order by s.displayOrder asc, s.name asc")
    Page<Specialty> searchActive(@Param("hasQ") boolean hasQ,
                                 @Param("qPattern") String qPattern,
                                 Pageable pageable);
}
