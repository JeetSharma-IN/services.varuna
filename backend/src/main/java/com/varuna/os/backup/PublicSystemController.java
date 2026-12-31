package com.varuna.os.backup;

import com.varuna.os.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/public")
public class PublicSystemController {
    private final BackupService backupService;
    private final AppProperties props;

    public PublicSystemController(BackupService backupService, AppProperties props) {
        this.backupService = backupService;
        this.props = props;
    }

    /** Lightweight uptime / keep-alive endpoint for monitors (e.g. UptimeRobot). */
    @GetMapping("/ping")
    public Map<String, Object> ping() {
        return Map.of(
                "status", "ok",
                "service", "varuna-os-api",
                "timestamp", Instant.now().toString()
        );
    }

    /**
     * Optional automated backup endpoint for private off-site schedulers.
     * Disabled unless BACKUP_WEBHOOK_TOKEN (>= 32 chars) is explicitly configured in server environment.
     */
    @GetMapping(value = "/backup/scheduled", produces = "application/zip")
    public ResponseEntity<byte[]> scheduledBackup(
            @RequestHeader(name = "X-Backup-Token", required = false) String providedToken,
            HttpServletRequest http) {
        String configured = props.getBackup().getWebhookToken();
        if (configured == null || configured.trim().length() < 32) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Scheduled backup webhook is not enabled.");
        }
        if (providedToken == null || !MessageDigest.isEqual(
                configured.trim().getBytes(StandardCharsets.UTF_8),
                providedToken.trim().getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Invalid backup token.");
        }
        BackupService.BackupArchive archive = backupService.createBackupZip(
                null, "scheduled-webhook", http.getRemoteAddr(), true);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("application/zip"));
        headers.setContentDisposition(ContentDisposition.attachment().filename(archive.filename()).build());
        headers.set("X-Backup-Filename", archive.filename());
        headers.setCacheControl(CacheControl.noStore());
        return new ResponseEntity<>(archive.bytes(), headers, HttpStatus.OK);
    }
}
