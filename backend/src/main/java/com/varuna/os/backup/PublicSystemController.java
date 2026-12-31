package com.varuna.os.backup;

import com.varuna.os.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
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
     * Optional automated streaming backup endpoint for private off-site schedulers.
     * Disabled unless BACKUP_WEBHOOK_TOKEN (>= 32 chars) is explicitly configured in server environment.
     */
    @GetMapping(value = "/backup/scheduled", produces = "application/zip")
    public void scheduledBackup(
            @RequestHeader(name = "X-Backup-Token", required = false) String providedToken,
            HttpServletRequest http,
            HttpServletResponse response) throws IOException {
        String configured = props.getBackup().getWebhookToken();
        if (configured == null || configured.trim().length() < 32) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Scheduled backup webhook is not enabled.");
        }
        if (providedToken == null || !MessageDigest.isEqual(
                configured.trim().getBytes(StandardCharsets.UTF_8),
                providedToken.trim().getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Invalid backup token.");
        }
        String filename = backupService.nextArchiveFilename();
        response.setStatus(HttpStatus.OK.value());
        response.setContentType("application/zip");
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(filename).build().toString());
        response.setHeader("X-Backup-Filename", filename);
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        backupService.writeBackupZipToStream(
                response.getOutputStream(), filename, null, "scheduled-webhook", http.getRemoteAddr(), true);
        response.flushBuffer();
    }
}
