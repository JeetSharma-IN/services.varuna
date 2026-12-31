package com.varuna.os.directory;

import com.varuna.os.audit.AuditService;
import com.varuna.os.user.UserEntity;
import com.varuna.os.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminDirectoryController {
    private static final java.util.regex.Pattern LOCAL_MEDIA_PATH =
            java.util.regex.Pattern.compile("^/api/v1/public/media/[a-f0-9-]{36}\\.(jpg|png|webp)$");
    private static final java.util.regex.Pattern EMBEDDED_MEDIA_PATH =
            java.util.regex.Pattern.compile("(/api/v1/public/media/[a-f0-9-]{36}\\.(jpg|png|webp))$");

    private final HospitalRepository hospitals;
    private final DoctorRepository doctors;
    private final SpecialtyRepository specialties;
    private final UserRepository users;
    private final AuditService audit;

    public AdminDirectoryController(HospitalRepository hospitals, DoctorRepository doctors,
                                    SpecialtyRepository specialties, UserRepository users, AuditService audit) {
        this.hospitals = hospitals;
        this.doctors = doctors;
        this.specialties = specialties;
        this.users = users;
        this.audit = audit;
    }

    @GetMapping("/hospitals")
    public List<AdminHospitalView> hospitals() {
        return hospitals.findAllByOrderByNameAsc().stream().map(AdminHospitalView::from).toList();
    }

    @Transactional
    @PostMapping("/hospitals")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminHospitalView createHospital(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody HospitalWrite r) {
        validateHttps(r.websiteUrl());
        String normalizedImage = normalizeAndValidateImageRef(r.imageUrl());
        checkHospital(r.published(), r.permissionToPublish());
        Hospital h = new Hospital();
        h.update(
                r.name().trim(), trimOrNull(r.address()), r.city().trim(), trimOrNull(r.state()),
                r.country() == null || r.country().isBlank() ? "India" : r.country().trim(),
                r.establishedYear(), r.bedCount(), trimOrNull(r.phone()), normalizedImage,
                trimOrNull(r.specialitiesSummary()), trimOrNull(r.overview()), trimOrNull(r.websiteUrl()),
                trimOrNull(r.publicContactEmail()), trimOrNull(r.accreditation()),
                r.internationalPatientDesk(),
                r.partnershipStatus() == null || r.partnershipStatus().isBlank() ? "PARTNER" : r.partnershipStatus(),
                r.permissionToPublish(), r.published()
        );
        h = hospitals.save(h);
        audit.record(actor(jwt), "HOSPITAL_CREATED", "HOSPITAL", h.getId().toString(), null, h.getName());
        return AdminHospitalView.from(h);
    }

    @Transactional
    @PutMapping("/hospitals/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public AdminHospitalView updateHospital(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody HospitalWrite r) {
        validateHttps(r.websiteUrl());
        String normalizedImage = normalizeAndValidateImageRef(r.imageUrl());
        checkHospital(r.published(), r.permissionToPublish());
        Hospital h = hospitals.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hospital not found."));
        h.update(
                r.name().trim(), trimOrNull(r.address()), r.city().trim(), trimOrNull(r.state()),
                r.country() == null || r.country().isBlank() ? "India" : r.country().trim(),
                r.establishedYear(), r.bedCount(), trimOrNull(r.phone()), normalizedImage,
                trimOrNull(r.specialitiesSummary()), trimOrNull(r.overview()), trimOrNull(r.websiteUrl()),
                trimOrNull(r.publicContactEmail()), trimOrNull(r.accreditation()),
                r.internationalPatientDesk(),
                r.partnershipStatus() == null || r.partnershipStatus().isBlank() ? "PARTNER" : r.partnershipStatus(),
                r.permissionToPublish(), r.published()
        );
        h = hospitals.save(h);
        audit.record(actor(jwt), "HOSPITAL_UPDATED", "HOSPITAL", id.toString(), null, h.getName());
        return AdminHospitalView.from(h);
    }

    @Transactional
    @DeleteMapping("/hospitals/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteHospital(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        Hospital h = hospitals.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hospital not found."));
        hospitals.delete(h);
        audit.record(actor(jwt), "HOSPITAL_DELETED", "HOSPITAL", id.toString(), null, h.getName());
    }

    @GetMapping("/specialties")
    public List<Specialty> specialties() {
        return specialties.findAllByOrderByDisplayOrderAscNameAsc();
    }

    @Transactional
    @PostMapping("/specialties")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public Specialty createSpecialty(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SpecialtyWrite r) {
        Specialty s = new Specialty();
        s.update(r.name().trim(), r.slug().trim().toLowerCase(Locale.ROOT), trimOrNull(r.description()), r.active(), r.displayOrder());
        s = specialties.save(s);
        audit.record(actor(jwt), "SPECIALTY_CREATED", "SPECIALTY", s.getId().toString(), null, s.getName());
        return s;
    }

    @Transactional
    @PutMapping("/specialties/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public Specialty updateSpecialty(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody SpecialtyWrite r) {
        Specialty s = specialties.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Speciality not found."));
        s.update(r.name().trim(), r.slug().trim().toLowerCase(Locale.ROOT), trimOrNull(r.description()), r.active(), r.displayOrder());
        specialties.save(s);
        audit.record(actor(jwt), "SPECIALTY_UPDATED", "SPECIALTY", id.toString(), null, s.getName());
        return s;
    }

    @Transactional
    @DeleteMapping("/specialties/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSpecialty(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        Specialty s = specialties.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Speciality not found."));
        specialties.delete(s);
        audit.record(actor(jwt), "SPECIALTY_DELETED", "SPECIALTY", id.toString(), null, s.getName());
    }

    @GetMapping("/doctors")
    public List<AdminDoctorView> doctors() {
        return doctors.findAllByOrderByFullNameAsc().stream().map(AdminDoctorView::from).toList();
    }

    @Transactional
    @PostMapping("/doctors")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminDoctorView createDoctor(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DoctorWrite r) {
        Doctor d = saveDoctor(new Doctor(), r);
        audit.record(actor(jwt), "DOCTOR_CREATED", "DOCTOR", d.getId().toString(), null, d.getFullName());
        return AdminDoctorView.from(d);
    }

    @Transactional
    @PutMapping("/doctors/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public AdminDoctorView updateDoctor(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody DoctorWrite r) {
        Doctor d = doctors.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found."));
        d = saveDoctor(d, r);
        audit.record(actor(jwt), "DOCTOR_UPDATED", "DOCTOR", id.toString(), null, d.getFullName());
        return AdminDoctorView.from(d);
    }

    @Transactional
    @DeleteMapping("/doctors/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDoctor(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        Doctor d = doctors.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found."));
        doctors.delete(d);
        audit.record(actor(jwt), "DOCTOR_DELETED", "DOCTOR", id.toString(), null, d.getFullName());
    }

    private Doctor saveDoctor(Doctor d, DoctorWrite r) {
        validateHttps(r.officialProfileUrl());
        String normalizedImage = normalizeAndValidateImageRef(r.imageUrl());
        String verification = r.verificationStatus() == null || r.verificationStatus().isBlank() ? "VERIFIED" : r.verificationStatus();
        if (!List.of("UNVERIFIED", "PENDING", "VERIFIED").contains(verification)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid doctor verification status.");
        }
        if (r.published() && (!r.permissionToPublish() || !"VERIFIED".equals(verification))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A doctor can be published only after verification status is Verified and permission is recorded.");
        }

        Specialty specialty = null;
        if (r.customSpecialtyName() != null && !r.customSpecialtyName().isBlank()) {
            String cleanName = r.customSpecialtyName().trim();
            String slug = cleanName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
            if (slug.length() < 2) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Custom speciality name must contain at least 2 letters.");
            }
            specialty = specialties.findBySlugIgnoreCase(slug).orElseGet(() -> {
                Specialty created = new Specialty();
                created.update(cleanName, slug, "Custom speciality added by the Varuna coordination team.", true, 99);
                return specialties.save(created);
            });
        } else if (r.specialtyId() != null) {
            specialty = specialties.findById(r.specialtyId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Speciality not found."));
        }

        Hospital hospital = r.hospitalId() == null ? null : hospitals.findById(r.hospitalId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hospital not found."));

        d.update(
                r.fullName().trim(), trimOrNull(r.qualifications()), specialty, hospital,
                trimOrNull(r.registrationNumber()), r.experienceYears(), trimOrNull(r.languages()),
                trimOrNull(r.officialProfileUrl()), normalizedImage, trimOrNull(r.biography()),
                verification, r.permissionToPublish(), r.published()
        );
        return doctors.save(d);
    }

    private UUID actor(Jwt jwt) {
        UserEntity user = users.findByEmailIgnoreCase(jwt.getSubject()).orElseThrow();
        return user.getId();
    }

    private String trimOrNull(String v) {
        return (v == null || v.isBlank()) ? null : v.trim();
    }

    private void validateHttps(String url) {
        if (url == null || url.isBlank()) return;
        try {
            URI uri = URI.create(url.trim());
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) throw new IllegalArgumentException();
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Website and profile URLs must start with https://.");
        }
    }

    private String normalizeAndValidateImageRef(String imageUrl) {
        if (imageUrl == null || imageUrl.isBlank()) return null;
        String trimmed = imageUrl.trim();
        if (LOCAL_MEDIA_PATH.matcher(trimmed).matches()) return trimmed;
        var embedded = EMBEDDED_MEDIA_PATH.matcher(trimmed);
        if (embedded.find()) return embedded.group(1);
        validateHttps(trimmed);
        return trimmed;
    }

    private void checkHospital(boolean published, boolean permission) {
        if (published && !permission) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Please tick 'Written permission to publish recorded' before publishing publicly.");
        }
    }

    public record AdminHospitalView(
            UUID id, String name, String address, String city, String state, String country,
            Integer establishedYear, Integer bedCount, String phone, String imageUrl,
            String specialitiesSummary, String overview, String websiteUrl, String publicContactEmail,
            String accreditation, boolean internationalPatientDesk, String partnershipStatus,
            boolean permissionToPublish, boolean published
    ) {
        static AdminHospitalView from(Hospital h) {
            return new AdminHospitalView(
                    h.getId(), h.getName(), h.getAddress(), h.getCity(), h.getState(), h.getCountry(),
                    h.getEstablishedYear(), h.getBedCount(), h.getPhone(), h.getImageUrl(),
                    h.getSpecialitiesSummary(), h.getOverview(), h.getWebsiteUrl(), h.getPublicContactEmail(),
                    h.getAccreditation(), h.isInternationalPatientDesk(), h.getPartnershipStatus(),
                    h.isPermissionToPublish(), h.isPublished()
            );
        }
    }

    public record AdminDoctorView(
            UUID id, String fullName, String qualifications, UUID specialtyId, String specialty,
            UUID hospitalId, String hospital, String registrationNumber, Integer experienceYears,
            String languages, String officialProfileUrl, String imageUrl, String biography,
            String verificationStatus, boolean permissionToPublish, boolean published
    ) {
        static AdminDoctorView from(Doctor d) {
            return new AdminDoctorView(
                    d.getId(), d.getFullName(), d.getQualifications(),
                    d.getSpecialty() == null ? null : d.getSpecialty().getId(),
                    d.getSpecialty() == null ? null : d.getSpecialty().getName(),
                    d.getHospital() == null ? null : d.getHospital().getId(),
                    d.getHospital() == null ? null : d.getHospital().getName(),
                    d.getRegistrationNumber(), d.getExperienceYears(), d.getLanguages(),
                    d.getOfficialProfileUrl(), d.getImageUrl(), d.getBiography(),
                    d.getVerificationStatus(), d.isPermissionToPublish(), d.isPublished()
            );
        }
    }

    public record HospitalWrite(
            @NotBlank @Size(max = 180) String name,
            @Size(max = 350) String address,
            @NotBlank @Size(max = 100) String city,
            @Size(max = 100) String state,
            @Size(max = 100) String country,
            @Min(1800) @Max(2030) Integer establishedYear,
            @Min(1) @Max(20000) Integer bedCount,
            @Size(max = 40) @Pattern(regexp = "^$|^\\+?[0-9(][0-9\\s\\-()]{5,34}$", message = "Phone must contain digits only (optional +, spaces, or hyphens).") String phone,
            @Size(max = 500) String imageUrl,
            @Size(max = 500) String specialitiesSummary,
            @Size(max = 5000) String overview,
            @Size(max = 500) String websiteUrl,
            @Email @Size(max = 160) String publicContactEmail,
            @Size(max = 300) String accreditation,
            boolean internationalPatientDesk,
            @Size(max = 30) String partnershipStatus,
            boolean permissionToPublish,
            boolean published
    ) {}

    public record SpecialtyWrite(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Pattern(regexp = "[a-z0-9-]{2,140}") String slug,
            @Size(max = 3000) String description,
            boolean active,
            int displayOrder
    ) {}

    public record DoctorWrite(
            @NotBlank @Size(max = 180) String fullName,
            @Size(max = 500) String qualifications,
            UUID specialtyId,
            @Size(max = 120) String customSpecialtyName,
            UUID hospitalId,
            @Size(max = 120) String registrationNumber,
            @Min(0) @Max(70) Integer experienceYears,
            @Size(max = 300) String languages,
            @Size(max = 500) String officialProfileUrl,
            @Size(max = 500) String imageUrl,
            @Size(max = 5000) String biography,
            @Size(max = 30) String verificationStatus,
            boolean permissionToPublish,
            boolean published
    ) {}
}
