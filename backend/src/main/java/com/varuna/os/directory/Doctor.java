package com.varuna.os.directory;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="doctors")
public class Doctor {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @Column(name="full_name",nullable=false,length=180) private String fullName;
 @Column(length=500) private String qualifications;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="specialty_id") private Specialty specialty;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="hospital_id") private Hospital hospital;
 @Column(name="registration_number",length=120) private String registrationNumber;
 @Column(name="experience_years") private Integer experienceYears;
 @Column(length=300) private String languages;
 @Column(name="official_profile_url",length=500) private String officialProfileUrl;
 @Column(name="image_url",length=500) private String imageUrl;
 @Column(name="biography",columnDefinition="text") private String biography;
 @Column(name="verification_status",nullable=false,length=30) private String verificationStatus="UNVERIFIED";
 @Column(name="permission_to_publish",nullable=false) private boolean permissionToPublish;
 @Column(nullable=false) private boolean published;
 @Column(name="created_at",nullable=false) private Instant createdAt=Instant.now();@Column(name="updated_at",nullable=false) private Instant updatedAt=Instant.now();
 public Doctor(){}
 public UUID getId(){return id;}public String getFullName(){return fullName;}public String getQualifications(){return qualifications;}public Specialty getSpecialty(){return specialty;}public Hospital getHospital(){return hospital;}public String getRegistrationNumber(){return registrationNumber;}public Integer getExperienceYears(){return experienceYears;}public String getLanguages(){return languages;}public String getOfficialProfileUrl(){return officialProfileUrl;}public String getImageUrl(){return imageUrl;}public String getBiography(){return biography;}public String getVerificationStatus(){return verificationStatus;}public boolean isPermissionToPublish(){return permissionToPublish;}public boolean isPublished(){return published;}
 public void update(String fullName,String qualifications,Specialty specialty,Hospital hospital,String registrationNumber,Integer experienceYears,String languages,String officialProfileUrl,String imageUrl,String biography,String verificationStatus,boolean permissionToPublish,boolean published){this.fullName=fullName;this.qualifications=qualifications;this.specialty=specialty;this.hospital=hospital;this.registrationNumber=registrationNumber;this.experienceYears=experienceYears;this.languages=languages;this.officialProfileUrl=officialProfileUrl;this.imageUrl=imageUrl;this.biography=biography;this.verificationStatus=verificationStatus;this.permissionToPublish=permissionToPublish;this.published=published;this.updatedAt=Instant.now();}
}
