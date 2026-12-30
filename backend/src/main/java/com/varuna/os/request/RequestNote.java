package com.varuna.os.request;
import com.varuna.os.user.UserEntity;import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="request_notes")
public class RequestNote {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="request_id") private ServiceRequest request;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="author_id") private UserEntity author;
 @Column(nullable=false,columnDefinition="text") private String note;
 @Column(name="customer_visible",nullable=false) private boolean customerVisible;
 @Column(name="created_at",nullable=false) private Instant createdAt=Instant.now();
 protected RequestNote(){}
 public RequestNote(ServiceRequest request,UserEntity author,String note,boolean visible){this.request=request;this.author=author;this.note=note;this.customerVisible=visible;}
 public UUID getId(){return id;}public String getNote(){return note;}public boolean isCustomerVisible(){return customerVisible;}public Instant getCreatedAt(){return createdAt;}
}
