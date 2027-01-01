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

    @EntityGraph(attributePaths = {"specialty", "hospital"})
    @Query("select d from Doctor d left join d.hospital h left join d.specialty s " +
           "where d.published = true and d.permissionToPublish = true " +
           "and (:hasCity = false or lower(coalesce(h.city, '')) = :cityLower) " +
           "and (:hasSpecialty = false or lower(coalesce(s.name, '')) = :specialtyLower) " +
           "and (:hasQ = false or lower(d.fullName) like :qPattern " +
           "or lower(coalesce(d.qualifications, '')) like :qPattern " +
           "or lower(coalesce(d.languages, '')) like :qPattern " +
           "or lower(coalesce(d.biography, '')) like :qPattern " +
           "or lower(coalesce(s.name, '')) like :qPattern " +
           "or lower(coalesce(h.name, '')) like :qPattern " +
           "or lower(coalesce(h.city, '')) like :qPattern) " +
           "order by d.fullName asc")
    Page<Doctor> searchPublished(@Param("hasCity") boolean hasCity,
                                 @Param("cityLower") String cityLower,
                                 @Param("hasSpecialty") boolean hasSpecialty,
                                 @Param("specialtyLower") String specialtyLower,
                                 @Param("hasQ") boolean hasQ,
                                 @Param("qPattern") String qPattern,
                                 Pageable pageable);
}
