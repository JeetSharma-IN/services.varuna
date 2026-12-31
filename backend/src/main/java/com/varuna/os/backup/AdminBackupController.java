package com.varuna.os.backup;

import com.varuna.os.user.UserEntity;
import com.varuna.os.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/backup")
@PreAuthorize("hasRole('ADMIN')")
public class AdminBackupController {
    private final BackupService backupService;
    private final UserRepository users;

    public AdminBackupController(BackupService backupService, UserRepository users) {
        this.backupService = backupService;
        this.users = users;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        return backupService.status();
    }

    @GetMapping(value = "/download", produces = "application/zip")
    public void download(@AuthenticationPrincipal Jwt jwt,
                         HttpServletRequest http,
                         HttpServletResponse response) throws IOException {
        UserEntity actor = find(jwt);
        String filename = backupService.nextArchiveFilename();
        response.setStatus(HttpStatus.OK.value());
        response.setContentType("application/zip");
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(filename).build().toString());
        response.setHeader("X-Backup-Filename", filename);
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        backupService.writeBackupZipToStream(
                response.getOutputStream(), filename, actor.getId(), actor.getEmail(), http.getRemoteAddr(), false);
        response.flushBuffer();
    }

    @PostMapping(value = "/inspect", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> inspect(@RequestPart("file") MultipartFile file) {
        return backupService.inspectBackupZip(file);
    }

    @PostMapping(value = "/restore", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> restore(@AuthenticationPrincipal Jwt jwt,
                                       @RequestPart("file") MultipartFile file,
                                       HttpServletRequest http) {
        UserEntity actor = find(jwt);
        return backupService.restoreBackupZip(file, actor.getId(), http.getRemoteAddr());
    }

    private UserEntity find(Jwt jwt) {
        return users.findByEmailIgnoreCase(jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
    }
}
