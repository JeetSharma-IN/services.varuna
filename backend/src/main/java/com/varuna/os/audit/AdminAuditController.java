package com.varuna.os.audit;
import org.springframework.data.domain.PageRequest;import org.springframework.web.bind.annotation.*;import java.util.List;
@RestController @RequestMapping("/api/v1/admin/audit")
@org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
public class AdminAuditController {
 private final AuditLogRepository repo;public AdminAuditController(AuditLogRepository repo){this.repo=repo;}
 @GetMapping public List<AuditView> list(){return repo.findAllByOrderByCreatedAtDesc(PageRequest.of(0,250)).getContent().stream().map(AuditView::from).toList();}
 public record AuditView(java.util.UUID id,java.util.UUID actorId,String action,String entityType,String entityId,String ipAddress,String details,java.time.Instant createdAt){static AuditView from(AuditLog a){return new AuditView(a.getId(),a.getActorId(),a.getAction(),a.getEntityType(),a.getEntityId(),a.getIpAddress(),a.getDetails(),a.getCreatedAt());}}
}
