package com.varuna.os.audit;
import org.springframework.stereotype.Service;import java.util.UUID;
@Service public class AuditService {
 private final AuditLogRepository repo;
 public AuditService(AuditLogRepository repo){this.repo=repo;}
 public void record(UUID actor,String action,String type,String id,String ip,String details){repo.save(new AuditLog(actor,action,type,id,ip,details));}
}
