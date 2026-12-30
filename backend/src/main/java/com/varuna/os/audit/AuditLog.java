package com.varuna.os.audit;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="audit_logs")
public class AuditLog {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @Column(name="actor_id") private UUID actorId;
 @Column(nullable=false,length=100) private String action;
 @Column(name="entity_type",nullable=false,length=100) private String entityType;
 @Column(name="entity_id",length=80) private String entityId;
 @Column(name="ip_address",length=64) private String ipAddress;
 @Column(columnDefinition="text") private String details;
 @Column(name="created_at",nullable=false) private Instant createdAt=Instant.now();
 protected AuditLog(){}
 public AuditLog(UUID actorId,String action,String entityType,String entityId,String ipAddress,String details){this.actorId=actorId;this.action=action;this.entityType=entityType;this.entityId=entityId;this.ipAddress=ipAddress;this.details=details;}
 public UUID getId(){return id;}public UUID getActorId(){return actorId;}public String getAction(){return action;}public String getEntityType(){return entityType;}public String getEntityId(){return entityId;}public String getIpAddress(){return ipAddress;}public String getDetails(){return details;}public Instant getCreatedAt(){return createdAt;}
}
