package com.varuna.os.directory;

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

    @GetMapping("/doctors")
    public List<DoctorView> doctors() {
        return doctors.findByPublishedTrueAndPermissionToPublishTrueOrderByFullNameAsc()
                .stream().map(DoctorView::from).toList();
    }

    @GetMapping("/specialities")
    public List<SpecialtyView> specialties() {
        return specialties.findByActiveTrueOrderByDisplayOrderAscNameAsc()
                .stream().map(SpecialtyView::from).toList();
    }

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
