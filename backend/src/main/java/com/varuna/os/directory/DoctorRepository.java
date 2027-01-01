package com.varuna.os.directory;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface DoctorRepository extends JpaRepository<Doctor, UUID> {
    @EntityGraph(attributePaths = {"specialty", "hospital"})
    List<Doctor> findByPublishedTrueAndPermissionToPublishTrueOrderByFullNameAsc();

    @EntityGraph(attributePaths = {"specialty", "hospital"})
    List<Doctor> findAllByOrderByFullNameAsc();

    @Query("select distinct h.city from Doctor d join d.hospital h " +
           "where d.published = true and d.permissionToPublish = true and h.city is not null and h.city <> '' order by h.city asc")
    List<String> findDistinctPublishedDoctorCities();

    @Query("select distinct s.name from Doctor d join d.specialty s " +
           "where d.published = true and d.permissionToPublish = true and s.name is not null and s.name <> '' order by s.name asc")
    List<String> findDistinctPublishedDoctorSpecialties();

    @Query(
        value = "select d from Doctor d left join fetch d.hospital h left join fetch d.specialty s " +
                "where d.published = true and d.permissionToPublish = true " +
                "and (:cityLower = '' or lower(coalesce(h.city, '')) = :cityLower) " +
                "and (:specialtyLower = '' or lower(coalesce(s.name, '')) = :specialtyLower) " +
                "and (:qPattern = '' or lower(d.fullName) like :qPattern " +
                "or lower(coalesce(d.qualifications, '')) like :qPattern " +
                "or lower(coalesce(d.languages, '')) like :qPattern " +
                "or lower(coalesce(d.biography, '')) like :qPattern " +
                "or lower(coalesce(s.name, '')) like :qPattern " +
                "or lower(coalesce(h.name, '')) like :qPattern " +
                "or lower(coalesce(h.city, '')) like :qPattern) " +
                "order by d.fullName asc",
        countQuery = "select count(d) from Doctor d left join d.hospital h left join d.specialty s " +
                "where d.published = true and d.permissionToPublish = true " +
                "and (:cityLower = '' or lower(coalesce(h.city, '')) = :cityLower) " +
                "and (:specialtyLower = '' or lower(coalesce(s.name, '')) = :specialtyLower) " +
                "and (:qPattern = '' or lower(d.fullName) like :qPattern " +
                "or lower(coalesce(d.qualifications, '')) like :qPattern " +
                "or lower(coalesce(d.languages, '')) like :qPattern " +
                "or lower(coalesce(d.biography, '')) like :qPattern " +
                "or lower(coalesce(s.name, '')) like :qPattern " +
                "or lower(coalesce(h.name, '')) like :qPattern " +
                "or lower(coalesce(h.city, '')) like :qPattern)"
    )
    Page<Doctor> searchPublished(@Param("cityLower") String cityLower,
                                 @Param("specialtyLower") String specialtyLower,
                                 @Param("qPattern") String qPattern,
                                 Pageable pageable);
}
