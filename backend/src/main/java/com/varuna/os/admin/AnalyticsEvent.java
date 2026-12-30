package com.varuna.os.admin;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="analytics_events")
public class AnalyticsEvent {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @Column(name="event_name",nullable=false,length=40) private String eventName;
 @Column(name="page_path",nullable=false,length=300) private String pagePath;
 @Column(name="session_key_hash",nullable=false,length=64) private String sessionKeyHash;
 @Column(name="created_at",nullable=false) private Instant createdAt=Instant.now();
 protected AnalyticsEvent(){}
 public AnalyticsEvent(String eventName,String pagePath,String sessionKeyHash){this.eventName=eventName;this.pagePath=pagePath;this.sessionKeyHash=sessionKeyHash;}
 public UUID getId(){return id;}public String getEventName(){return eventName;}public String getPagePath(){return pagePath;}public Instant getCreatedAt(){return createdAt;}
}
