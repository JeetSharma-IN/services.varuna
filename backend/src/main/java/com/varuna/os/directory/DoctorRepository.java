package com.varuna.os.directory;
import org.springframework.data.jpa.repository.EntityGraph;import org.springframework.data.jpa.repository.JpaRepository;import java.util.List;import java.util.UUID;
public interface DoctorRepository extends JpaRepository<Doctor,UUID>{
 @EntityGraph(attributePaths={"specialty","hospital"}) List<Doctor> findByPublishedTrueAndPermissionToPublishTrueOrderByFullNameAsc();
 @EntityGraph(attributePaths={"specialty","hospital"}) List<Doctor> findAllByOrderByFullNameAsc();
}
