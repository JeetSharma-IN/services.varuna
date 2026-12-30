package com.varuna.os.directory;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "hospitals")
public class Hospital {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(nullable = false, length = 180) private String name;
    @Column(length = 350) private String address;
    @Column(nullable = false, length = 100) private String city;
    @Column(length = 100) private String state;
    @Column(nullable = false, length = 100) private String country = "India";
    @Column(name = "established_year") private Integer establishedYear;
    @Column(name = "bed_count") private Integer bedCount;
    @Column(length = 40) private String phone;
    @Column(name = "image_url", length = 500) private String imageUrl;
    @Column(name = "specialities_summary", length = 500) private String specialitiesSummary;
    @Column(columnDefinition = "text") private String overview;
    @Column(name = "website_url", length = 500) private String websiteUrl;
    @Column(name = "public_contact_email", length = 160) private String publicContactEmail;
    @Column(length = 300) private String accreditation;
    @Column(name = "international_patient_desk", nullable = false) private boolean internationalPatientDesk;
    @Column(name = "partnership_status", nullable = false, length = 30) private String partnershipStatus = "UNVERIFIED";
    @Column(name = "permission_to_publish", nullable = false) private boolean permissionToPublish;
    @Column(nullable = false) private boolean published;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();
    @Column(name = "updated_at", nullable = false) private Instant updatedAt = Instant.now();

    public Hospital() {}

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getAddress() { return address; }
    public String getCity() { return city; }
    public String getState() { return state; }
    public String getCountry() { return country; }
    public Integer getEstablishedYear() { return establishedYear; }
    public Integer getBedCount() { return bedCount; }
    public String getPhone() { return phone; }
    public String getImageUrl() { return imageUrl; }
    public String getSpecialitiesSummary() { return specialitiesSummary; }
    public String getOverview() { return overview; }
    public String getWebsiteUrl() { return websiteUrl; }
    public String getPublicContactEmail() { return publicContactEmail; }
    public String getAccreditation() { return accreditation; }
    public boolean isInternationalPatientDesk() { return internationalPatientDesk; }
    public String getPartnershipStatus() { return partnershipStatus; }
    public boolean isPermissionToPublish() { return permissionToPublish; }
    public boolean isPublished() { return published; }

    public void update(String name, String address, String city, String state, String country,
                       Integer establishedYear, Integer bedCount, String phone, String imageUrl,
                       String specialitiesSummary, String overview, String websiteUrl,
                       String publicContactEmail, String accreditation, boolean internationalPatientDesk,
                       String partnershipStatus, boolean permissionToPublish, boolean published) {
        this.name = name;
        this.address = address;
        this.city = city;
        this.state = state;
        this.country = country;
        this.establishedYear = establishedYear;
        this.bedCount = bedCount;
        this.phone = phone;
        this.imageUrl = imageUrl;
        this.specialitiesSummary = specialitiesSummary;
        this.overview = overview;
        this.websiteUrl = websiteUrl;
        this.publicContactEmail = publicContactEmail;
        this.accreditation = accreditation;
        this.internationalPatientDesk = internationalPatientDesk;
        this.partnershipStatus = partnershipStatus;
        this.permissionToPublish = permissionToPublish;
        this.published = published;
        this.updatedAt = Instant.now();
    }
}
