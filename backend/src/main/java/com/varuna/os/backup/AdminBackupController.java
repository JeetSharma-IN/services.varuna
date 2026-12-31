package com.varuna.os.backup;

import com.varuna.os.user.UserEntity;
import com.varuna.os.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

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
    public ResponseEntity<byte[]> download(@AuthenticationPrincipal Jwt jwt, HttpServletRequest http) {
        UserEntity actor = find(jwt);
        BackupService.BackupArchive archive = backupService.createBackupZip(
                actor.getId(), actor.getEmail(), http.getRemoteAddr(), false);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("application/zip"));
        headers.setContentDisposition(ContentDisposition.attachment().filename(archive.filename()).build());
        headers.set("X-Backup-Filename", archive.filename());
        headers.setCacheControl(CacheControl.noStore());
        return new ResponseEntity<>(archive.bytes(), headers, HttpStatus.OK);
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
