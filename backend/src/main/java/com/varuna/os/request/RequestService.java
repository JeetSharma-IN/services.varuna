package com.varuna.os.request;

import com.varuna.os.audit.AuditService;
import com.varuna.os.mail.MailService;
import com.varuna.os.user.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Year;
import java.util.*;

@Service
public class RequestService {
    private final ServiceRequestRepository requests;
    private final UserRepository users;
    private final RequestNoteRepository notes;
    private final AuditService audit;
    private final MailService mail;

    public RequestService(ServiceRequestRepository requests, UserRepository users,
                          RequestNoteRepository notes, AuditService audit, MailService mail) {
        this.requests = requests;
        this.users = users;
        this.notes = notes;
        this.audit = audit;
        this.mail = mail;
    }

    @Transactional
    public ServiceRequest createPublic(RequestDtos.PublicEnquiry r, String ip) {
        if (r.companyWebsite() != null && !r.companyWebsite().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid enquiry.");
        }
        if (r.consent() == null || !Boolean.TRUE.equals(r.consent().granted())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Contact consent is required.");
        }
        String name = r.name().trim();
        String email = normalizeOptionalEmail(r.email());
        String phone = normalizeRequiredPhone(r.phone());
        ServiceType type = mapService(r.service());
        String subject = subject(type, r.message());
        ServiceRequest saved = requests.save(new ServiceRequest(
                reference(), null, null, name, email, phone, trimOrNull(r.location()), type,
                subject, r.message().trim(), null, trimOrNull(r.sourcePage()),
                true, r.consent().policyVersion(), r.consent().purpose()));
        audit.record(null, "PUBLIC_ENQUIRY_CREATED", "SERVICE_REQUEST", saved.getId().toString(), ip,
                "Public enquiry received (" + type + ")");
        mail.sendLeadAlertQuietly(saved);
        return saved;
    }

    @Transactional
    public ServiceRequest createForCustomer(UUID customerId, RequestDtos.CreateRequest r) {
        UserEntity user = users.findById(customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."));
        ServiceRequest saved = requests.save(new ServiceRequest(
                reference(), user, user, user.getFullName(), user.getEmail(), user.getPhone(), user.getCity(),
                r.serviceType(), r.subject().trim(), r.description().trim(), r.detailsJson(), r.sourcePage(),
                true, "2026-12-customer-v1", "customer_service_request"));
        audit.record(customerId, "CUSTOMER_REQUEST_CREATED", "SERVICE_REQUEST", saved.getId().toString(), null,
                "Customer created a " + r.serviceType() + " request");
        return saved;
    }

    @Transactional
    public ServiceRequest createByStaff(RequestDtos.AdminCreateRequest r, UUID staffId) {
        UserEntity staff = users.findById(staffId).orElseThrow();
        String email = normalizeOptionalEmail(r.contactEmail());
        UserEntity customer = r.customerId() != null
                ? users.findById(r.customerId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."))
                : (email != null ? users.findByEmailIgnoreCase(email).orElse(null) : null);
        UserEntity assigned = r.assignedTo() == null
                ? null
                : users.findById(r.assignedTo())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Assigned staff not found."));
        validateAssignee(assigned);
        ServiceRequest saved = new ServiceRequest(
                reference(), customer, staff, r.contactName().trim(), email,
                normalizeRequiredPhone(r.contactPhone()), trimOrNull(r.contactLocation()), r.serviceType(),
                r.subject().trim(), r.description().trim(), r.detailsJson(),
                "staff-created", true, "2026-12-staff-v1", "staff_created_request");
        if (assigned != null) saved.setAssignedTo(assigned);
        if (r.priority() != null) saved.setPriority(r.priority());
        if (r.followUpDate() != null) saved.setFollowUpDate(r.followUpDate());
        saved = requests.save(saved);
        audit.record(staffId, "STAFF_REQUEST_CREATED", "SERVICE_REQUEST", saved.getId().toString(), null,
                "Staff created a " + r.serviceType() + " request");
        return saved;
    }

    @Transactional(readOnly = true)
    public List<RequestDtos.RequestView> customerRequests(UUID customerId) {
        return requests.findByCustomerIdOrderByCreatedAtDesc(customerId, PageRequest.of(0, 100))
                .stream().map(RequestDtos.RequestView::from).toList();
    }

    @Transactional(readOnly = true)
    public List<RequestDtos.AdminRequestView> allAdminRequests(int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(500, Math.max(10, size));
        return requests.findAllByOrderByCreatedAtDesc(PageRequest.of(safePage, safeSize))
                .stream().map(RequestDtos.AdminRequestView::from).toList();
    }

    @Transactional(readOnly = true)
    public String exportCsv() {
        List<ServiceRequest> rows = requests.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 1000)).getContent();
        StringBuilder sb = new StringBuilder();
        sb.append("Reference,CreatedAt,Status,Priority,FollowUpDate,ServiceType,CustomerName,Phone,Email,Location,AssignedStaff,SourcePage,Subject,Description\n");
        for (ServiceRequest r : rows) {
            sb.append(csvCell(r.getReferenceNo())).append(',')
              .append(csvCell(r.getCreatedAt())).append(',')
              .append(csvCell(r.getStatus())).append(',')
              .append(csvCell(r.getPriority())).append(',')
              .append(csvCell(r.getFollowUpDate())).append(',')
              .append(csvCell(r.getServiceType())).append(',')
              .append(csvCell(r.getContactName())).append(',')
              .append(csvCell(r.getContactPhone())).append(',')
              .append(csvCell(r.getContactEmail())).append(',')
              .append(csvCell(r.getContactLocation())).append(',')
              .append(csvCell(r.getAssignedTo() == null ? "" : r.getAssignedTo().getFullName())).append(',')
              .append(csvCell(r.getSourcePage())).append(',')
              .append(csvCell(r.getSubject())).append(',')
              .append(csvCell(r.getDescription())).append('\n');
        }
        return sb.toString();
    }

    @Transactional
    public ServiceRequest update(UUID id, RequestDtos.UpdateRequest r, UUID actor, String ip) {
        ServiceRequest s = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found."));
        if (r.status() != null) s.setStatus(r.status());
        if (r.priority() != null) s.setPriority(r.priority());
        if (Boolean.TRUE.equals(r.clearFollowUpDate())) {
            s.setFollowUpDate(null);
        } else if (r.followUpDate() != null) {
            s.setFollowUpDate(r.followUpDate());
        }
        if (r.assignedTo() != null) {
            UserEntity assignee = users.findById(r.assignedTo())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff member not found."));
            validateAssignee(assignee);
            s.setAssignedTo(assignee);
        }
        if (r.internalNote() != null) s.setInternalNote(r.internalNote());
        s = requests.save(s);
        audit.record(actor, "REQUEST_UPDATED", "SERVICE_REQUEST", id.toString(), ip,
                "Status=" + s.getStatus() + "; priority=" + s.getPriority()
                        + (s.getFollowUpDate() != null ? "; followUp=" + s.getFollowUpDate() : ""));
        return s;
    }

    @Transactional
    public void deleteRequest(UUID id, UUID actor, String ip) {
        ServiceRequest s = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found."));
        String ref = s.getReferenceNo();
        requests.delete(s);
        audit.record(actor, "REQUEST_DELETED", "SERVICE_REQUEST", id.toString(), ip, "Removed request " + ref);
    }

    @Transactional
    public RequestDtos.NoteView addNote(UUID id, RequestDtos.AddNote dto, UUID author) {
        ServiceRequest s = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found."));
        UserEntity u = users.findById(author).orElseThrow();
        RequestNote n = notes.save(new RequestNote(s, u, dto.note().trim(), dto.customerVisible()));
        audit.record(author, "REQUEST_NOTE_ADDED", "SERVICE_REQUEST", id.toString(), null,
                "customerVisible=" + dto.customerVisible());
        return new RequestDtos.NoteView(n.getId(), n.getNote(), n.isCustomerVisible(), n.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public List<RequestDtos.NoteView> adminNotes(UUID id) {
        if (!requests.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found.");
        }
        return notes.findByRequestIdOrderByCreatedAtAsc(id).stream()
                .map(n -> new RequestDtos.NoteView(n.getId(), n.getNote(), n.isCustomerVisible(), n.getCreatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RequestDtos.NoteView> customerNotes(UUID id, UUID customer) {
        ServiceRequest s = requests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found."));
        if (s.getCustomer() == null || !s.getCustomer().getId().equals(customer)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your request.");
        }
        return notes.findByRequestIdAndCustomerVisibleTrueOrderByCreatedAtAsc(id).stream()
                .map(n -> new RequestDtos.NoteView(n.getId(), n.getNote(), true, n.getCreatedAt()))
                .toList();
    }

    private ServiceType mapService(String s) {
        if (s == null) return ServiceType.GENERAL_ENQUIRY;
        String v = s.toLowerCase(Locale.ROOT);
        if (v.contains("medical") || v.contains("health") || v.contains("hospital") || v.contains("doctor") || v.contains("patient")
                || v.contains("cardiac") || v.contains("knee") || v.contains("cancer") || v.contains("spine") || v.contains("ivf") || v.contains("transplant")) {
            return ServiceType.MEDICAL_COORDINATION;
        }
        if (v.contains("yatra") || v.contains("spiritual") || v.contains("temple") || v.contains("pilgrimage")
                || v.contains("darshan") || v.contains("dham") || v.contains("kashi") || v.contains("ayodhya") || v.contains("sangam")) {
            return ServiceType.SPIRITUAL_YATRA;
        }
        if (v.contains("luxury") || v.contains("concierge")) return ServiceType.LUXURY_TRAVEL;
        if (v.contains("passport")) return ServiceType.PASSPORT_ASSISTANCE;
        if (v.contains("visa")) return ServiceType.VISA_ASSISTANCE;
        if (v.contains("flight") || v.contains("air ticket") || v.contains("airline")) return ServiceType.FLIGHT_TICKET;
        if (v.contains("hotel") || v.contains("accommodation") || v.contains("stay")) return ServiceType.HOTEL_STAY;
        if (v.contains("tour") || v.contains("holiday")) return ServiceType.TOUR_PACKAGE;
        if (v.contains("corporate")) return ServiceType.CORPORATE_TRAVEL;
        if (v.contains("transport") || v.contains("transfer") || v.contains("chauffeur")) return ServiceType.GROUND_TRANSPORT;
        if (v.contains("support") || v.contains("issue") || v.contains("complaint")) return ServiceType.SUPPORT_ISSUE;
        if (v.contains("document")) return ServiceType.DOCUMENT_ASSISTANCE;
        if (v.contains("partner")) return ServiceType.PARTNERSHIP;
        if (v.contains("travel") || v.contains("trip")) return ServiceType.TRAVEL_BOOKING;
        return ServiceType.GENERAL_ENQUIRY;
    }

    private void validateAssignee(UserEntity user) {
        if (user == null) return;
        boolean staffRole = user.getRoles().stream().anyMatch(r -> r != UserRole.CUSTOMER);
        if (!user.isEnabled() || !staffRole) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Requests can only be assigned to an enabled staff account.");
        }
    }

    private String normalizeRequiredPhone(String raw) {
        String cleaned = raw == null ? "" : raw.trim().replaceAll("[^0-9+\\s\\-()]", "");
        String digits = cleaned.replaceAll("[^0-9]", "");
        if (digits.length() < 7 || digits.length() > 15) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Please enter a valid phone number with 7 to 15 digits.");
        }
        return cleaned;
    }

    private String normalizeOptionalEmail(String email) {
        if (email == null || email.isBlank()) return null;
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String trimOrNull(String v) {
        return (v == null || v.isBlank()) ? null : v.trim();
    }

    /** Protects Excel/Sheets against CSV formula injection while quoting safely. */
    private String csvCell(Object raw) {
        String s = raw == null ? "" : String.valueOf(raw).replace("\r\n", " ").replace("\n", " ").replace("\r", " ");
        if (!s.isEmpty() && (s.charAt(0) == '=' || s.charAt(0) == '+' || s.charAt(0) == '-' || s.charAt(0) == '@')) {
            s = "'" + s;
        }
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }

    private String subject(ServiceType t, String message) {
        String line = message.replaceAll("\\s+", " ").trim();
        String full = t.name().replace('_', ' ') + ": " + line;
        return full.substring(0, Math.min(180, full.length()));
    }

    private String reference() {
        return "VAR-" + Year.now().getValue() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
    }
}
