package com.varuna.os.mail;
import com.varuna.os.request.ServiceRequest;import com.varuna.os.user.UserEntity;import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="email_logs")
public class EmailLog {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="request_id") private ServiceRequest request;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="sent_by") private UserEntity sentBy;
 @Column(nullable=false,length=160) private String recipient;
 @Column(nullable=false,length=240) private String subject;
 @Column(name="body_preview",length=500) private String bodyPreview;
 @Column(nullable=false,length=30) private String status;
 @Column(name="error_message",length=500) private String errorMessage;
 @Column(name="sent_at",nullable=false) private Instant sentAt=Instant.now();
 protected EmailLog(){}
 public EmailLog(ServiceRequest req,UserEntity user,String recipient,String subject,String body,String status,String error){this.request=req;this.sentBy=user;this.recipient=recipient;this.subject=subject;this.bodyPreview="[Message body not retained]";this.status=status;this.errorMessage=error;}
 public UUID getId(){return id;}public String getRecipient(){return recipient;}public String getSubject(){return subject;}public String getStatus(){return status;}public String getErrorMessage(){return errorMessage;}public Instant getSentAt(){return sentAt;}
}
