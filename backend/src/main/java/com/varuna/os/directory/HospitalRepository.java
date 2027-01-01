package com.varuna.os.directory;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface HospitalRepository extends JpaRepository<Hospital, UUID> {
    List<Hospital> findByPublishedTrueOrderByNameAsc();
    List<Hospital> findAllByOrderByNameAsc();

    @Query("select distinct h.city from Hospital h where h.published = true and h.city is not null and h.city <> '' order by h.city asc")
    List<String> findDistinctPublishedCities();

    @Query(
        value = "select h from Hospital h where h.published = true " +
                "and (:cityLower = '' or lower(coalesce(h.city, '')) = :cityLower) " +
                "and (:qPattern = '' or lower(h.name) like :qPattern " +
                "or lower(coalesce(h.city, '')) like :qPattern " +
                "or lower(coalesce(h.state, '')) like :qPattern " +
                "or lower(coalesce(h.address, '')) like :qPattern " +
                "or lower(coalesce(h.accreditation, '')) like :qPattern " +
                "or lower(coalesce(h.specialitiesSummary, '')) like :qPattern) " +
                "order by h.name asc",
        countQuery = "select count(h) from Hospital h where h.published = true " +
                "and (:cityLower = '' or lower(coalesce(h.city, '')) = :cityLower) " +
                "and (:qPattern = '' or lower(h.name) like :qPattern " +
                "or lower(coalesce(h.city, '')) like :qPattern " +
                "or lower(coalesce(h.state, '')) like :qPattern " +
                "or lower(coalesce(h.address, '')) like :qPattern " +
                "or lower(coalesce(h.accreditation, '')) like :qPattern " +
                "or lower(coalesce(h.specialitiesSummary, '')) like :qPattern)"
    )
    Page<Hospital> searchPublished(@Param("cityLower") String cityLower,
                                   @Param("qPattern") String qPattern,
                                   Pageable pageable);
}
