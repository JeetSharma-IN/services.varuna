package com.varuna.os.directory;

import com.varuna.os.audit.AuditService;
import com.varuna.os.config.AppProperties;
import com.varuna.os.user.UserEntity;
import com.varuna.os.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.*;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@RestController
public class DirectoryMediaController {
    private static final Logger log = LoggerFactory.getLogger(DirectoryMediaController.class);
    private static final long MAX_IMAGE_BYTES = 5L * 1024L * 1024L;
    private static final Pattern SAFE_FILENAME = Pattern.compile("^[a-f0-9-]{36}\\.(jpg|png|webp)$");

    private final Path mediaRoot;
    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final AuditService audit;

    public DirectoryMediaController(AppProperties props, JdbcTemplate jdbc, UserRepository users, AuditService audit) {
        this.jdbc = jdbc;
        this.users = users;
        this.audit = audit;
        Path rootDir = null;
        try {
            rootDir = Path.of(props.getDocuments().getStoragePath())
                    .toAbsolutePath().normalize().resolve("public-media").normalize();
            Files.createDirectories(rootDir);
        } catch (Exception ex) {
            log.warn("Could not initialise local public-media fallback directory: {}", ex.getMessage());
        }
        this.mediaRoot = rootDir;
    }

    @PostMapping(value = "/api/v1/admin/media/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> upload(@AuthenticationPrincipal Jwt jwt, @RequestPart("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose an image to upload.");
        }
        if (file.getSize() > MAX_IMAGE_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Maximum image size is 5 MB.");
        }
        try {
            byte[] bytes = file.getBytes();
            DetectedImage detected = detectImage(bytes);
            if (detected == null) {
                throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                        "Only genuine JPEG, PNG, or WebP images are accepted.");
            }
            String filename = UUID.randomUUID() + "." + detected.ext();

            jdbc.update(
                    "INSERT INTO media_assets (filename, content_type, size_bytes, data) VALUES (?, ?, ?, ?)",
                    filename, detected.mime(), (long) bytes.length, bytes
            );

            if (mediaRoot != null) {
                try {
                    Path target = mediaRoot.resolve(filename).normalize();
                    if (target.startsWith(mediaRoot)) {
                        Files.write(target, bytes, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
                    }
                } catch (Exception diskEx) {
                    log.debug("Skipped local media mirror for {}: {}", filename, diskEx.getMessage());
                }
            }

            UserEntity actor = users.findByEmailIgnoreCase(jwt.getSubject())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
            String publicPath = "/api/v1/public/media/" + filename;
            audit.record(actor.getId(), "DIRECTORY_IMAGE_UPLOADED", "MEDIA", filename, null, detected.mime());
            return Map.of("imageUrl", publicPath, "contentType", detected.mime(), "sizeBytes", bytes.length);
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Could not store directory image", ex);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not store directory image.");
        }
    }

    @GetMapping("/api/v1/public/media/{filename}")
    public ResponseEntity<ByteArrayResource> serve(@PathVariable String filename) {
        if (filename == null || !SAFE_FILENAME.matcher(filename).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid media filename.");
        }

        List<StoredMedia> rows = jdbc.query(
                "SELECT content_type, data FROM media_assets WHERE filename = ?",
                (rs, rowNum) -> new StoredMedia(rs.getString("content_type"), rs.getBytes("data")),
                filename
        );
        if (!rows.isEmpty() && rows.get(0).data() != null) {
            StoredMedia media = rows.get(0);
            MediaType type = resolveMediaType(filename, media.contentType());
            return ResponseEntity.ok()
                    .contentType(type)
                    .cacheControl(CacheControl.maxAge(Duration.ofHours(24)).cachePublic())
                    .header("X-Content-Type-Options", "nosniff")
                    .body(new ByteArrayResource(media.data()));
        }

        if (mediaRoot != null) {
            Path target = mediaRoot.resolve(filename).normalize();
            if (target.startsWith(mediaRoot) && Files.isRegularFile(target)) {
                try {
                    byte[] bytes = Files.readAllBytes(target);
                    MediaType type = resolveMediaType(filename, null);
                    return ResponseEntity.ok()
                            .contentType(type)
                            .cacheControl(CacheControl.maxAge(Duration.ofHours(24)).cachePublic())
                            .header("X-Content-Type-Options", "nosniff")
                            .body(new ByteArrayResource(bytes));
                } catch (Exception ex) {
                    throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not read image.");
                }
            }
        }

        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found.");
    }

    private MediaType resolveMediaType(String filename, String storedMime) {
        if (storedMime != null && !storedMime.isBlank()) {
            try {
                return MediaType.parseMediaType(storedMime);
            } catch (Exception ignored) {
                // fallback to extension
            }
        }
        return filename.endsWith(".png")
                ? MediaType.IMAGE_PNG
                : (filename.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG);
    }

    private DetectedImage detectImage(byte[] d) {
        if (d.length >= 3 && (d[0] & 255) == 0xFF && (d[1] & 255) == 0xD8 && (d[2] & 255) == 0xFF) {
            return new DetectedImage("jpg", "image/jpeg");
        }
        if (d.length >= 8 && (d[0] & 255) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G'
                && (d[4] & 255) == 0x0D && (d[5] & 255) == 0x0A && (d[6] & 255) == 0x1A && (d[7] & 255) == 0x0A) {
            return new DetectedImage("png", "image/png");
        }
        if (d.length >= 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') {
            return new DetectedImage("webp", "image/webp");
        }
        return null;
    }

    private record DetectedImage(String ext, String mime) {}
    private record StoredMedia(String contentType, byte[] data) {}
}
