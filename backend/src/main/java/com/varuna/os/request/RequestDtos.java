package com.varuna.os.request;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class RequestDtos {
    private RequestDtos() {}

    public record Consent(Boolean granted, String policyVersion, String purpose, Instant timestampUtc) {}

    public record PublicEnquiry(
            @NotBlank @Size(max = 120) String name,
            @Email @Size(max = 160) String email,
            @NotBlank @Size(min = 6, max = 32) @Pattern(regexp = "^\\+?[0-9(][0-9\\s\\-()]{5,30}$", message = "Enter a valid phone number using digits only.") String phone,
            @Size(max = 80) String service,
            @Size(max = 160) String location,
            @NotBlank @Size(max = 2000) String message,
            Consent consent,
            @Size(max = 300) String sourcePage,
            @Size(max = 120) String companyWebsite
    ) {}

    public record CreateRequest(
            @NotNull ServiceType serviceType,
            @NotBlank @Size(max = 180) String subject,
            @NotBlank @Size(max = 4000) String description,
            @Size(max = 10000) String detailsJson,
            @Size(max = 300) String sourcePage
    ) {}

    public record AdminCreateRequest(
            @NotBlank @Size(max = 120) String contactName,
            @Email @Size(max = 160) String contactEmail,
            @NotBlank @Size(min = 6, max = 32) @Pattern(regexp = "^\\+?[0-9(][0-9\\s\\-()]{5,30}$", message = "Enter a valid phone number using digits only.") String contactPhone,
            @Size(max = 160) String contactLocation,
            @NotNull ServiceType serviceType,
            @NotBlank @Size(max = 180) String subject,
            @NotBlank @Size(max = 4000) String description,
            @Size(max = 10000) String detailsJson,
            UUID customerId,
            UUID assignedTo,
            RequestPriority priority,
            LocalDate followUpDate
    ) {}

    public record UpdateRequest(
            RequestStatus status,
            RequestPriority priority,
            UUID assignedTo,
            @Size(max = 5000) String internalNote,
            LocalDate followUpDate,
            Boolean clearFollowUpDate
    ) {}

    public record AddNote(@NotBlank @Size(max = 5000) String note, boolean customerVisible) {}

    public record RequestView(
            UUID id, String referenceNo, UUID customerId, String contactName, String contactEmail,
            String contactPhone, String contactLocation, ServiceType serviceType, String subject,
            String description, String detailsJson, RequestStatus status, RequestPriority priority,
            LocalDate followUpDate, UUID assignedTo, String sourcePage, Instant createdAt, Instant updatedAt
    ) {
        public static RequestView from(ServiceRequest r) {
            return new RequestView(
                    r.getId(), r.getReferenceNo(),
                    r.getCustomer() == null ? null : r.getCustomer().getId(),
                    r.getContactName(), r.getContactEmail(), r.getContactPhone(), r.getContactLocation(),
                    r.getServiceType(), r.getSubject(), r.getDescription(), r.getDetailsJson(),
                    r.getStatus(), r.getPriority(), r.getFollowUpDate(),
                    r.getAssignedTo() == null ? null : r.getAssignedTo().getId(),
                    r.getSourcePage(), r.getCreatedAt(), r.getUpdatedAt()
            );
        }
    }

    public record AdminRequestView(
            UUID id, String referenceNo, UUID customerId, String contactName, String contactEmail,
            String contactPhone, String contactLocation, ServiceType serviceType, String subject,
            String description, String detailsJson, RequestStatus status, RequestPriority priority,
            LocalDate followUpDate, UUID assignedTo, String assignedToName, String internalNote,
            String sourcePage, Instant createdAt, Instant updatedAt
    ) {
        public static AdminRequestView from(ServiceRequest r) {
            return new AdminRequestView(
                    r.getId(), r.getReferenceNo(),
                    r.getCustomer() == null ? null : r.getCustomer().getId(),
                    r.getContactName(), r.getContactEmail(), r.getContactPhone(), r.getContactLocation(),
                    r.getServiceType(), r.getSubject(), r.getDescription(), r.getDetailsJson(),
                    r.getStatus(), r.getPriority(), r.getFollowUpDate(),
                    r.getAssignedTo() == null ? null : r.getAssignedTo().getId(),
                    r.getAssignedTo() == null ? null : r.getAssignedTo().getFullName(),
                    r.getInternalNote(), r.getSourcePage(), r.getCreatedAt(), r.getUpdatedAt()
            );
        }
    }

    public record NoteView(UUID id, String note, boolean customerVisible, Instant createdAt) {}
}
