package com.varuna.os.admin;

import com.varuna.os.audit.AuditLogRepository;
import com.varuna.os.mail.EmailLogRepository;
import com.varuna.os.request.*;
import com.varuna.os.user.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
public class AdminDashboardController {
    private final UserRepository users;
    private final ServiceRequestRepository requests;
    private final AuditLogRepository audit;
    private final EmailLogRepository emails;
    private final AnalyticsEventRepository analytics;

    public AdminDashboardController(UserRepository u, ServiceRequestRepository r,
                                    AuditLogRepository a, EmailLogRepository e,
                                    AnalyticsEventRepository analytics) {
        this.users = u;
        this.requests = r;
        this.audit = a;
        this.emails = e;
        this.analytics = analytics;
    }

    @GetMapping("/overview")
    @Transactional(readOnly = true)
    public Map<String, Object> overview() {
        Instant last30 = Instant.now().minus(30, ChronoUnit.DAYS);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("totalUsers", users.count());
        m.put("newUsersLast30Days", users.countByCreatedAtAfter(last30));
        m.put("activeUsersLast30Days", users.countByLastLoginAtAfter(last30));
        m.put("recentSignInsLast15Minutes", users.countByLastLoginAtAfter(Instant.now().minus(15, ChronoUnit.MINUTES)));
        m.put("totalRequests", requests.count());
        m.put("newRequestsLast30Days", requests.countByCreatedAtAfter(last30));
        m.put("openRequests", requests.countByStatusIn(List.of(
                RequestStatus.NEW, RequestStatus.UNDER_REVIEW, RequestStatus.NEEDS_INFORMATION,
                RequestStatus.QUOTE_SENT, RequestStatus.AWAITING_PAYMENT, RequestStatus.BOOKING_PENDING,
                RequestStatus.CONFIRMED, RequestStatus.IN_PROGRESS
        )));
        m.put("completedRequests", requests.countByStatus(RequestStatus.COMPLETED));
        m.put("cancelledRequests", requests.countByStatus(RequestStatus.CANCELLED));
        m.put("emailsSent", emails.count());
        m.put("pageViewsLast30Days", analytics.countByCreatedAtAfter(last30));
        m.put("uniqueVisitorsLast30Days", analytics.countUniqueVisitorsSince(last30));
        m.put("uniqueVisitorsAllTime", analytics.countUniqueVisitorsAllTime());
        m.put("serviceBreakdown", requests.countByServiceTypeGrouped().stream()
                .map(r -> Map.<String, Object>of("serviceType", String.valueOf(r[0]), "count", ((Number) r[1]).longValue()))
                .toList());
        m.put("statusBreakdown", requests.countByStatusGrouped().stream()
                .map(r -> Map.<String, Object>of("status", String.valueOf(r[0]), "count", ((Number) r[1]).longValue()))
                .toList());
        m.put("recentRequests", requests.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 10)).stream()
                .map(RequestDtos.RequestView::from).toList());
        m.put("recentActivity", audit.findTop100ByOrderByCreatedAtDesc().stream().limit(12).toList());
        return m;
    }
}
