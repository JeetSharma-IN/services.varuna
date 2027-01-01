package com.varuna.os.directory;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/public")
public class PublicDirectoryController {
    private final HospitalRepository hospitals;
    private final DoctorRepository doctors;
    private final SpecialtyRepository specialties;

    public PublicDirectoryController(HospitalRepository h, DoctorRepository d, SpecialtyRepository s) {
        this.hospitals = h;
        this.doctors = d;
        this.specialties = s;
    }

    @GetMapping("/hospitals")
    public List<HospitalView> hospitals() {
        return hospitals.findByPublishedTrueOrderByNameAsc().stream().map(HospitalView::from).toList();
    }

    @GetMapping("/hospitals/page")
    public PagedDirectoryResponse<HospitalView> hospitalsPage(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "") String city,
            @RequestParam(defaultValue = "") String q) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(48, Math.max(1, size));
        String cleanCity = city == null ? "" : city.trim().toLowerCase(Locale.ROOT);
        String cleanQ = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        boolean hasCity = !cleanCity.isEmpty();
        boolean hasQ = !cleanQ.isEmpty();
        String qPattern = hasQ ? "%" + cleanQ + "%" : "%";

        Page<Hospital> result = hospitals.searchPublished(hasCity, cleanCity, hasQ, qPattern, PageRequest.of(safePage, safeSize));
        List<String> availableCities = safePage == 0 ? hospitals.findDistinctPublishedCities() : List.of();
        return new PagedDirectoryResponse<>(
                result.getContent().stream().map(HospitalView::from).toList(),
                safePage, safeSize, result.getTotalElements(), result.getTotalPages(), result.hasNext(),
                availableCities, List.of()
        );
    }

    @GetMapping("/doctors")
    public List<DoctorView> doctors() {
        return doctors.findByPublishedTrueAndPermissionToPublishTrueOrderByFullNameAsc()
                .stream().map(DoctorView::from).toList();
    }

    @GetMapping("/doctors/page")
    public PagedDirectoryResponse<DoctorView> doctorsPage(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "") String city,
            @RequestParam(defaultValue = "") String specialty,
            @RequestParam(defaultValue = "") String q) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(48, Math.max(1, size));
        String cleanCity = city == null ? "" : city.trim().toLowerCase(Locale.ROOT);
        String cleanSpec = specialty == null ? "" : specialty.trim().toLowerCase(Locale.ROOT);
        String cleanQ = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        boolean hasCity = !cleanCity.isEmpty();
        boolean hasSpec = !cleanSpec.isEmpty();
        boolean hasQ = !cleanQ.isEmpty();
        String qPattern = hasQ ? "%" + cleanQ + "%" : "%";

        Page<Doctor> result = doctors.searchPublished(hasCity, cleanCity, hasSpec, cleanSpec, hasQ, qPattern, PageRequest.of(safePage, safeSize));
        List<String> availableCities = safePage == 0 ? doctors.findDistinctPublishedDoctorCities() : List.of();
        List<String> availableSpecs = safePage == 0 ? doctors.findDistinctPublishedDoctorSpecialties() : List.of();
        return new PagedDirectoryResponse<>(
                result.getContent().stream().map(DoctorView::from).toList(),
                safePage, safeSize, result.getTotalElements(), result.getTotalPages(), result.hasNext(),
                availableCities, availableSpecs
        );
    }

    @GetMapping("/specialities")
    public List<SpecialtyView> specialties() {
        return specialties.findByActiveTrueOrderByDisplayOrderAscNameAsc()
                .stream().map(SpecialtyView::from).toList();
    }

    @GetMapping("/specialities/page")
    public PagedDirectoryResponse<SpecialtyView> specialtiesPage(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "") String q) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(48, Math.max(1, size));
        String cleanQ = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        boolean hasQ = !cleanQ.isEmpty();
        String qPattern = hasQ ? "%" + cleanQ + "%" : "%";

        Page<Specialty> result = specialties.searchActive(hasQ, qPattern, PageRequest.of(safePage, safeSize));
        return new PagedDirectoryResponse<>(
                result.getContent().stream().map(SpecialtyView::from).toList(),
                safePage, safeSize, result.getTotalElements(), result.getTotalPages(), result.hasNext(),
                List.of(), List.of()
        );
    }

    public record PagedDirectoryResponse<T>(
            List<T> items, int page, int size, long totalElements, int totalPages, boolean hasMore,
            List<String> cities, List<String> specialties
    ) {}

    public record HospitalView(
            UUID id, String name, String address, String city, String state, String country,
            Integer establishedYear, Integer bedCount, String phone, String imageUrl,
            String specialitiesSummary, String overview, String websiteUrl, String publicContactEmail,
            String accreditation, boolean internationalPatientDesk, String partnershipStatus
    ) {
        static HospitalView from(Hospital h) {
            return new HospitalView(
                    h.getId(), h.getName(), h.getAddress(), h.getCity(), h.getState(), h.getCountry(),
                    h.getEstablishedYear(), h.getBedCount(), h.getPhone(), h.getImageUrl(),
                    h.getSpecialitiesSummary(), h.getOverview(), h.getWebsiteUrl(), h.getPublicContactEmail(),
                    h.getAccreditation(), h.isInternationalPatientDesk(), h.getPartnershipStatus()
            );
        }
    }

    public record SpecialtyView(UUID id, String name, String slug, String description, int displayOrder) {
        static SpecialtyView from(Specialty s) {
            return new SpecialtyView(s.getId(), s.getName(), s.getSlug(), s.getDescription(), s.getDisplayOrder());
        }
    }

    public record DoctorView(
            UUID id, String fullName, String qualifications, UUID specialtyId, String specialty,
            UUID hospitalId, String hospital, String city, String hospitalAddress,
            String registrationNumber, Integer experienceYears, String languages,
            String officialProfileUrl, String imageUrl, String biography
    ) {
        static DoctorView from(Doctor d) {
            return new DoctorView(
                    d.getId(), d.getFullName(), d.getQualifications(),
                    d.getSpecialty() == null ? null : d.getSpecialty().getId(),
                    d.getSpecialty() == null ? null : d.getSpecialty().getName(),
                    d.getHospital() == null ? null : d.getHospital().getId(),
                    d.getHospital() == null ? null : d.getHospital().getName(),
                    d.getHospital() == null ? null : d.getHospital().getCity(),
                    d.getHospital() == null ? null : d.getHospital().getAddress(),
                    d.getRegistrationNumber(), d.getExperienceYears(), d.getLanguages(),
                    d.getOfficialProfileUrl(), d.getImageUrl(), d.getBiography()
            );
        }
    }
}
