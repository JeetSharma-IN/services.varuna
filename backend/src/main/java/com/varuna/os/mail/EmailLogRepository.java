package com.varuna.os.mail;import org.springframework.data.jpa.repository.JpaRepository;import java.util.List;import java.util.UUID;
public interface EmailLogRepository extends JpaRepository<EmailLog,UUID>{List<EmailLog> findTop50ByOrderBySentAtDesc();}
