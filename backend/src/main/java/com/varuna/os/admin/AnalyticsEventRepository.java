package com.varuna.os.admin;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.UUID;

public interface AnalyticsEventRepository extends JpaRepository<AnalyticsEvent, UUID> {
    long countByEventName(String eventName);
    long countByEventNameAndCreatedAtAfter(String eventName, Instant after);
    long countByCreatedAtAfter(Instant createdAt);

    @Query("select count(distinct e.sessionKeyHash) from AnalyticsEvent e where e.createdAt >= :after")
    long countDistinctSessionsSince(@Param("after") Instant after);

    @Query("select count(distinct e.sessionKeyHash) from AnalyticsEvent e")
    long countDistinctSessionsAllTime();

    @Query("select count(distinct e.sessionKeyHash) from AnalyticsEvent e where e.createdAt >= :since")
    long countUniqueVisitorsSince(@Param("since") Instant since);

    @Query("select count(distinct e.sessionKeyHash) from AnalyticsEvent e")
    long countUniqueVisitorsAllTime();
}
