package com.varuna.os.directory;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="specialties")
public class Specialty {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @Column(nullable=false,unique=true,length=120) private String name;
 @Column(nullable=false,unique=true,length=140) private String slug;
 @Column(columnDefinition="text") private String description;
 @Column(nullable=false) private boolean active;
 @Column(name="display_order",nullable=false) private int displayOrder;
 @Column(name="created_at",nullable=false) private Instant createdAt=Instant.now();@Column(name="updated_at",nullable=false) private Instant updatedAt=Instant.now();
 public Specialty(){}
 public UUID getId(){return id;}public String getName(){return name;}public String getSlug(){return slug;}public String getDescription(){return description;}public boolean isActive(){return active;}public int getDisplayOrder(){return displayOrder;}
 public void update(String name,String slug,String description,boolean active,int order){this.name=name;this.slug=slug;this.description=description;this.active=active;this.displayOrder=order;this.updatedAt=Instant.now();}
}
