package com.varuna.os.request;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ServiceRequestRepository extends JpaRepository<ServiceRequest, UUID> {
    @EntityGraph(attributePaths = {"customer", "assignedTo"})
    Page<ServiceRequest> findByCustomerIdOrderByCreatedAtDesc(UUID customerId, Pageable pageable);

    @EntityGraph(attributePaths = {"customer", "assignedTo"})
    Page<ServiceRequest> findAllByOrderByCreatedAtDesc(Pageable pageable);

    long countByCreatedAtAfter(Instant since);
    long countByStatusIn(List<RequestStatus> statuses);
    long countByStatus(RequestStatus status);
    long countByServiceType(ServiceType type);

    @Query("select r.serviceType, count(r) from ServiceRequest r group by r.serviceType")
    List<Object[]> countByServiceTypeGrouped();

    @Query("select r.status, count(r) from ServiceRequest r group by r.status")
    List<Object[]> countByStatusGrouped();

    boolean existsByCustomerIdAndAssignedToIdAndServiceType(UUID customerId, UUID assignedToId, ServiceType serviceType);
}
