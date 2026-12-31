package com.varuna.os.backup;

import com.varuna.os.audit.AuditService;
import com.varuna.os.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.SqlParameterValue;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.sql.Date;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

@Service
public class BackupService {
    private static final Logger log = LoggerFactory.getLogger(BackupService.class);
    private static final String BACKUP_FORMAT = "varuna-backup-v1";
    private static final Pattern SAFE_MEDIA_FILENAME = Pattern.compile("^[a-f0-9-]{36}\\.(jpg|png|webp)$");
    private static final DateTimeFormatter FILE_TS = DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmmss").withZone(ZoneOffset.UTC);

    private final JdbcTemplate jdbc;
    private final JsonMapper jsonMapper;
    private final AppProperties props;
    private final AuditService audit;
    private final Path mediaRoot;

    public BackupService(JdbcTemplate jdbc, JsonMapper jsonMapper, AppProperties props, AuditService audit) {
        this.jdbc = jdbc;
        this.jsonMapper = jsonMapper;
        this.props = props;
        this.audit = audit;
        Path dir = null;
        try {
            dir = Path.of(props.getDocuments().getStoragePath())
                    .toAbsolutePath().normalize().resolve("public-media").normalize();
            Files.createDirectories(dir);
        } catch (Exception ex) {
            log.debug("Local media mirror directory unavailable: {}", ex.getMessage());
        }
        this.mediaRoot = dir;
    }

    public Map<String, Object> status() {
        Map<String, Object> counts = new LinkedHashMap<>();
        counts.put("users", queryCount("SELECT COUNT(*) FROM app_users"));
        counts.put("hospitals", queryCount("SELECT COUNT(*) FROM hospitals"));
        counts.put("doctors", queryCount("SELECT COUNT(*) FROM doctors"));
        counts.put("specialties", queryCount("SELECT COUNT(*) FROM specialties"));
        counts.put("requests", queryCount("SELECT COUNT(*) FROM service_requests"));
        counts.put("notes", queryCount("SELECT COUNT(*) FROM request_notes"));
        counts.put("emails", queryCount("SELECT COUNT(*) FROM email_logs"));
        counts.put("pages", queryCount("SELECT COUNT(*) FROM content_pages"));
        counts.put("navigation", queryCount("SELECT COUNT(*) FROM navigation_items"));
        counts.put("auditLogs", queryCount("SELECT COUNT(*) FROM audit_logs"));
        counts.put("analyticsEvents", queryCount("SELECT COUNT(*) FROM analytics_events"));
        counts.put("mediaAssets", queryCount("SELECT COUNT(*) FROM media_assets"));

        Long totalMediaBytes = jdbc.queryForObject("SELECT COALESCE(SUM(size_bytes), 0) FROM media_assets", Long.class);
        Instant lastBackupAt = queryLatestAuditTime("SYSTEM_BACKUP_DOWNLOADED", "SYSTEM_BACKUP_SCHEDULED");
        Instant lastRestoreAt = queryLatestAuditTime("SYSTEM_BACKUP_RESTORED");

        String webhook = props.getBackup().getWebhookToken();
        boolean webhookReady = webhook != null && webhook.trim().length() >= 32;

        List<Map<String, Object>> missingMedia = findMissingMediaReferences();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("format", BACKUP_FORMAT);
        out.put("counts", counts);
        out.put("mediaTotalBytes", totalMediaBytes == null ? 0L : totalMediaBytes);
        out.put("missingMedia", missingMedia);
        out.put("lastBackupAt", lastBackupAt);
        out.put("lastRestoreAt", lastRestoreAt);
        out.put("scheduledWebhookConfigured", webhookReady);
        out.put("maxRestoreBytes", props.getBackup().getMaxRestoreBytes());
        out.put("checkedAt", Instant.now());
        return out;
    }

    public String nextArchiveFilename() {
        return "varuna-full-backup-" + FILE_TS.format(Instant.now()) + ".zip";
    }

    private List<Map<String, Object>> findMissingMediaReferences() {
        Set<String> stored = new HashSet<>(jdbc.queryForList("SELECT filename FROM media_assets", String.class));
        List<Map<String, Object>> missing = new ArrayList<>();
        String prefix = "/api/v1/public/media/";

        jdbc.query("SELECT name, image_url FROM hospitals WHERE image_url LIKE '/api/v1/public/media/%'", rs -> {
            String url = rs.getString("image_url");
            String fn = url.substring(prefix.length());
            if (!stored.contains(fn)) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("type", "Hospital");
                m.put("name", rs.getString("name"));
                m.put("filename", fn);
                missing.add(m);
            }
        });

        jdbc.query("SELECT full_name, image_url FROM doctors WHERE image_url LIKE '/api/v1/public/media/%'", rs -> {
            String url = rs.getString("image_url");
            String fn = url.substring(prefix.length());
            if (!stored.contains(fn)) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("type", "Doctor");
                m.put("name", rs.getString("full_name"));
                m.put("filename", fn);
                missing.add(m);
            }
        });
        return missing;
    }

    /**
     * Streams the complete database snapshot and every uploaded photo directly to the HTTP output stream.
     * Photos are read from PostgreSQL one row at a time so heap usage stays low regardless of backup size.
     */
    public void writeBackupZipToStream(OutputStream targetOut, String archiveName, UUID actorId,
                                       String exportedBy, String ip, boolean scheduled) {
        Instant now = Instant.now();

        Map<String, Object> database = new LinkedHashMap<>();
        List<Map<String, Object>> appUsers = queryRows(
                "SELECT id, full_name, email, password_hash, phone, country, city, date_of_birth, enabled, email_verified, " +
                "created_at, updated_at, last_login_at, privacy_consent_at, privacy_policy_version FROM app_users ORDER BY created_at ASC");
        List<Map<String, Object>> userRoles = queryRows(
                "SELECT user_id, role FROM user_roles ORDER BY user_id ASC, role ASC");
        List<Map<String, Object>> specialties = queryRows(
                "SELECT id, name, slug, description, active, display_order, created_at, updated_at FROM specialties ORDER BY display_order ASC, name ASC");
        List<Map<String, Object>> hospitals = queryRows(
                "SELECT id, name, address, city, state, country, established_year, bed_count, phone, image_url, specialities_summary, " +
                "overview, website_url, public_contact_email, accreditation, international_patient_desk, partnership_status, " +
                "permission_to_publish, published, created_at, updated_at FROM hospitals ORDER BY name ASC");
        List<Map<String, Object>> doctors = queryRows(
                "SELECT id, full_name, qualifications, specialty_id, hospital_id, registration_number, experience_years, languages, " +
                "official_profile_url, image_url, biography, verification_status, permission_to_publish, published, created_at, updated_at " +
                "FROM doctors ORDER BY full_name ASC");
        List<Map<String, Object>> navigationItems = queryRows(
                "SELECT id, nav_key, label, description, href, visible, external, sort_order, created_at, updated_at FROM navigation_items ORDER BY sort_order ASC");
        List<Map<String, Object>> contentPages = queryRows(
                "SELECT id, slug, title, excerpt, content_markdown, seo_title, seo_description, published, updated_by, created_at, updated_at " +
                "FROM content_pages ORDER BY created_at ASC");
        List<Map<String, Object>> serviceRequests = queryRows(
                "SELECT id, reference_no, customer_id, created_by, assigned_to, contact_name, contact_email, contact_phone, contact_location, " +
                "service_type, subject, description, details_json, status, priority, follow_up_date, source_page, consent_granted, " +
                "consent_policy_version, consent_purpose, consented_at, internal_note, created_at, updated_at, closed_at " +
                "FROM service_requests ORDER BY created_at ASC");
        List<Map<String, Object>> requestNotes = queryRows(
                "SELECT id, request_id, author_id, note, customer_visible, created_at FROM request_notes ORDER BY created_at ASC");
        List<Map<String, Object>> emailLogs = queryRows(
                "SELECT id, request_id, sent_by, recipient, subject, body_preview, status, error_message, sent_at FROM email_logs ORDER BY sent_at ASC");
        List<Map<String, Object>> auditLogs = queryRows(
                "SELECT id, actor_id, action, entity_type, entity_id, ip_address, details, created_at FROM audit_logs ORDER BY created_at ASC");
        List<Map<String, Object>> analyticsEvents = queryRows(
                "SELECT id, event_name, page_path, session_key_hash, created_at FROM analytics_events ORDER BY created_at ASC");

        // Lightweight metadata query only (zero binary BYTEA held in memory here)
        List<Map<String, Object>> mediaMeta = queryRows(
                "SELECT filename, content_type, size_bytes, created_at FROM media_assets ORDER BY created_at ASC");
        long mediaTotalBytes = 0L;
        for (Map<String, Object> mm : mediaMeta) {
            Object sz = mm.get("size_bytes");
            if (sz instanceof Number n) mediaTotalBytes += n.longValue();
        }

        database.put("app_users", appUsers);
        database.put("user_roles", userRoles);
        database.put("specialties", specialties);
        database.put("hospitals", hospitals);
        database.put("doctors", doctors);
        database.put("navigation_items", navigationItems);
        database.put("content_pages", contentPages);
        database.put("service_requests", serviceRequests);
        database.put("request_notes", requestNotes);
        database.put("email_logs", emailLogs);
        database.put("audit_logs", auditLogs);
        database.put("analytics_events", analyticsEvents);
        database.put("media_assets", mediaMeta);

        byte[] databaseBytes = jsonMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(database);
        String databaseSha256 = sha256Hex(databaseBytes);

        Map<String, Object> counts = new LinkedHashMap<>();
        counts.put("users", appUsers.size());
        counts.put("roles", userRoles.size());
        counts.put("specialties", specialties.size());
        counts.put("hospitals", hospitals.size());
        counts.put("doctors", doctors.size());
        counts.put("navigation", navigationItems.size());
        counts.put("pages", contentPages.size());
        counts.put("requests", serviceRequests.size());
        counts.put("notes", requestNotes.size());
        counts.put("emails", emailLogs.size());
        counts.put("auditLogs", auditLogs.size());
        counts.put("analyticsEvents", analyticsEvents.size());
        counts.put("mediaAssets", mediaMeta.size());

        Map<String, Object> manifest = new LinkedHashMap<>();
        manifest.put("format", BACKUP_FORMAT);
        manifest.put("application", "varuna-os-api");
        manifest.put("exportedAt", now.toString());
        manifest.put("exportedBy", exportedBy);
        manifest.put("databaseSha256", databaseSha256);
        manifest.put("mediaTotalBytes", mediaTotalBytes);
        manifest.put("counts", counts);

        byte[] manifestBytes = jsonMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(manifest);

        String readmeText = "VARUNA OS FULL BACKUP ARCHIVE\n"
                + "=============================\n"
                + "Exported At (UTC): " + now + "\n"
                + "Exported By:       " + exportedBy + "\n"
                + "Format:            " + BACKUP_FORMAT + "\n"
                + "Database SHA-256:  " + databaseSha256 + "\n\n"
                + "CONTENTS:\n"
                + "- manifest.json : Metadata, counts, and SHA-256 verification checksum.\n"
                + "- database.json : Complete PostgreSQL snapshot (leads, hospitals, doctors, specialities, notes, emails, CMS, users, audit, analytics).\n"
                + "- media/        : All uploaded hospital & doctor photos.\n\n"
                + "HOW TO RESTORE:\n"
                + "1. Sign in to Varuna Staff Desk as an ADMIN.\n"
                + "2. Open Team & Settings -> Backup & Restore.\n"
                + "3. Upload this exact .zip file, review the verified counts, type RESTORE, and click Restore Everything.\n\n"
                + "SECURITY WARNING:\n"
                + "This archive contains customer contact details and password hashes. Store it in a private drive or encrypted folder.\n"
                + "NEVER upload this file to a public GitHub repository.\n";

        AtomicInteger writtenMedia = new AtomicInteger(0);
        try {
            ZipOutputStream zos = new ZipOutputStream(targetOut, StandardCharsets.UTF_8);
            writeZipEntry(zos, "manifest.json", manifestBytes);
            writeZipEntry(zos, "database.json", databaseBytes);
            writeZipEntry(zos, "README-RESTORE.txt", readmeText.getBytes(StandardCharsets.UTF_8));

            // Stream each photo one by one directly into the ZIP so RAM never grows with total photo count
            jdbc.query("SELECT filename, data FROM media_assets ORDER BY created_at ASC", rs -> {
                String fn = rs.getString("filename");
                byte[] bin = rs.getBytes("data");
                if (fn != null && SAFE_MEDIA_FILENAME.matcher(fn).matches() && bin != null) {
                    try {
                        writeZipEntry(zos, "media/" + fn, bin);
                        writtenMedia.incrementAndGet();
                    } catch (IOException ioEx) {
                        throw new IllegalStateException("Failed while streaming media entry " + fn, ioEx);
                    }
                }
            });
            // Finish ZIP central directory and flush without closing the servlet OutputStream
            zos.finish();
            zos.flush();
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not stream backup archive.");
        }

        try {
            audit.record(actorId,
                    scheduled ? "SYSTEM_BACKUP_SCHEDULED" : "SYSTEM_BACKUP_DOWNLOADED",
                    "SYSTEM", archiveName, ip,
                    "Exported " + serviceRequests.size() + " leads, " + hospitals.size() + " hospitals, "
                            + doctors.size() + " doctors, " + writtenMedia.get() + " photos");
        } catch (Exception auditEx) {
            log.warn("Backup streamed successfully, but audit log write failed: {}", auditEx.getMessage());
        }
    }

    /**
     * Streaming dry-run validation: reads manifest.json and database.json and counts media/* entries
     * without loading media binary files into heap memory.
     */
    public Map<String, Object> inspectBackupZip(MultipartFile file) {
        validateUploadedFile(file);
        try (InputStream is = new BufferedInputStream(file.getInputStream())) {
            ParsedBackupMeta parsed = scanAndValidateStream(is);
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("valid", true);
            out.put("format", parsed.manifest().get("format"));
            out.put("exportedAt", parsed.manifest().get("exportedAt"));
            out.put("exportedBy", parsed.manifest().get("exportedBy"));
            out.put("checksumVerified", parsed.checksumVerified());
            out.put("counts", parsed.counts());
            out.put("mediaFilesIncluded", parsed.mediaFileCount());
            out.put("mediaTotalBytes", parsed.mediaTotalBytes());
            out.put("warnings", parsed.warnings());
            return out;
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Could not inspect backup archive. Make sure it is a valid Varuna .zip backup.");
        }
    }

    /**
     * Two-pass disk-backed atomic restore:
     * 1) Spills uploaded ZIP to a temp file and validates manifest, SHA-256 checksum, and active ADMIN.
     * 2) Restores all relational tables and streams media/* entries one by one into PostgreSQL inside one transaction.
     */
    @Transactional
    public Map<String, Object> restoreBackupZip(MultipartFile file, UUID actorId, String ip) {
        validateUploadedFile(file);
        Path tempZip = null;
        try {
            tempZip = Files.createTempFile("varuna-restore-", ".zip");
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, tempZip, StandardCopyOption.REPLACE_EXISTING);
            }

            // Pass 1: Validate archive integrity and parse relational tables before modifying live DB
            ParsedBackupMeta parsed;
            try (InputStream is = new BufferedInputStream(Files.newInputStream(tempZip))) {
                parsed = scanAndValidateStream(is);
            }
            Map<String, List<Map<String, Object>>> tables = parsed.tables();

            // 1. Delete existing rows in reverse foreign-key order (atomic inside @Transactional)
            jdbc.update("DELETE FROM account_tokens");
            jdbc.update("DELETE FROM refresh_sessions");
            jdbc.update("DELETE FROM request_notes");
            jdbc.update("DELETE FROM email_logs");
            jdbc.update("DELETE FROM audit_logs");
            jdbc.update("DELETE FROM analytics_events");
            jdbc.update("DELETE FROM service_requests");
            jdbc.update("DELETE FROM content_pages");
            jdbc.update("DELETE FROM navigation_items");
            jdbc.update("DELETE FROM doctors");
            jdbc.update("DELETE FROM hospitals");
            jdbc.update("DELETE FROM specialties");
            jdbc.update("DELETE FROM user_roles");
            jdbc.update("DELETE FROM app_users");
            jdbc.update("DELETE FROM media_assets");

            // 2. Restore tables in exact forward foreign-key order
            Set<UUID> restoredUserIds = new HashSet<>();
            for (Map<String, Object> r : tables.get("app_users")) {
                UUID id = reqUuid(r.get("id"), "app_users.id");
                restoredUserIds.add(id);
                jdbc.update(
                        "INSERT INTO app_users (id, full_name, email, password_hash, phone, country, city, date_of_birth, " +
                        "enabled, email_verified, created_at, updated_at, last_login_at, privacy_consent_at, privacy_policy_version) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(id), pStr(r.get("full_name")), pStr(r.get("email")), pStr(r.get("password_hash")),
                        pStr(r.get("phone")), pStr(r.get("country")), pStr(r.get("city")), pDate(r.get("date_of_birth")),
                        pBool(r.get("enabled"), true), pBool(r.get("email_verified"), false),
                        pTsOrNow(r.get("created_at")), pTsOrNow(r.get("updated_at")), pTs(r.get("last_login_at")),
                        pTs(r.get("privacy_consent_at")), pStr(r.get("privacy_policy_version"))
                );
            }

            for (Map<String, Object> r : tables.get("user_roles")) {
                jdbc.update(
                        "INSERT INTO user_roles (user_id, role) VALUES (?, ?) ON CONFLICT DO NOTHING",
                        pUuid(reqUuid(r.get("user_id"), "user_roles.user_id")), pStr(r.get("role"))
                );
            }

            for (Map<String, Object> r : tables.get("specialties")) {
                jdbc.update(
                        "INSERT INTO specialties (id, name, slug, description, active, display_order, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "specialties.id")), pStr(r.get("name")), pStr(r.get("slug")),
                        pStr(r.get("description")), pBool(r.get("active"), true), pInt(r.get("display_order"), 0),
                        pTsOrNow(r.get("created_at")), pTsOrNow(r.get("updated_at"))
                );
            }

            for (Map<String, Object> r : tables.get("hospitals")) {
                jdbc.update(
                        "INSERT INTO hospitals (id, name, address, city, state, country, established_year, bed_count, phone, " +
                        "image_url, specialities_summary, overview, website_url, public_contact_email, accreditation, " +
                        "international_patient_desk, partnership_status, permission_to_publish, published, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "hospitals.id")), pStr(r.get("name")), pStr(r.get("address")),
                        pStr(r.get("city")), pStr(r.get("state")), pStrOr(r.get("country"), "India"),
                        pInt(r.get("established_year"), null), pInt(r.get("bed_count"), null), pStr(r.get("phone")),
                        pStr(r.get("image_url")), pStr(r.get("specialities_summary")), pStr(r.get("overview")),
                        pStr(r.get("website_url")), pStr(r.get("public_contact_email")), pStr(r.get("accreditation")),
                        pBool(r.get("international_patient_desk"), false), pStrOr(r.get("partnership_status"), "PARTNER"),
                        pBool(r.get("permission_to_publish"), false), pBool(r.get("published"), false),
                        pTsOrNow(r.get("created_at")), pTsOrNow(r.get("updated_at"))
                );
            }

            for (Map<String, Object> r : tables.get("doctors")) {
                jdbc.update(
                        "INSERT INTO doctors (id, full_name, qualifications, specialty_id, hospital_id, registration_number, " +
                        "experience_years, languages, official_profile_url, image_url, biography, verification_status, " +
                        "permission_to_publish, published, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "doctors.id")), pStr(r.get("full_name")), pStr(r.get("qualifications")),
                        pUuid(optUuid(r.get("specialty_id"))), pUuid(optUuid(r.get("hospital_id"))),
                        pStr(r.get("registration_number")), pInt(r.get("experience_years"), null), pStr(r.get("languages")),
                        pStr(r.get("official_profile_url")), pStr(r.get("image_url")), pStr(r.get("biography")),
                        pStrOr(r.get("verification_status"), "UNVERIFIED"), pBool(r.get("permission_to_publish"), false),
                        pBool(r.get("published"), false), pTsOrNow(r.get("created_at")), pTsOrNow(r.get("updated_at"))
                );
            }

            for (Map<String, Object> r : tables.get("navigation_items")) {
                jdbc.update(
                        "INSERT INTO navigation_items (id, nav_key, label, description, href, visible, external, sort_order, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "navigation_items.id")), pStr(r.get("nav_key")), pStr(r.get("label")),
                        pStr(r.get("description")), pStr(r.get("href")), pBool(r.get("visible"), true),
                        pBool(r.get("external"), false), pInt(r.get("sort_order"), 0),
                        pTsOrNow(r.get("created_at")), pTsOrNow(r.get("updated_at"))
                );
            }

            for (Map<String, Object> r : tables.get("content_pages")) {
                jdbc.update(
                        "INSERT INTO content_pages (id, slug, title, excerpt, content_markdown, seo_title, seo_description, " +
                        "published, updated_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "content_pages.id")), pStr(r.get("slug")), pStr(r.get("title")),
                        pStr(r.get("excerpt")), pStrOr(r.get("content_markdown"), ""), pStr(r.get("seo_title")),
                        pStr(r.get("seo_description")), pBool(r.get("published"), false), pUuid(optUuid(r.get("updated_by"))),
                        pTsOrNow(r.get("created_at")), pTsOrNow(r.get("updated_at"))
                );
            }

            for (Map<String, Object> r : tables.get("service_requests")) {
                jdbc.update(
                        "INSERT INTO service_requests (id, reference_no, customer_id, created_by, assigned_to, contact_name, " +
                        "contact_email, contact_phone, contact_location, service_type, subject, description, details_json, " +
                        "status, priority, follow_up_date, source_page, consent_granted, consent_policy_version, consent_purpose, " +
                        "consented_at, internal_note, created_at, updated_at, closed_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "service_requests.id")), pStr(r.get("reference_no")),
                        pUuid(optUuid(r.get("customer_id"))), pUuid(optUuid(r.get("created_by"))), pUuid(optUuid(r.get("assigned_to"))),
                        pStr(r.get("contact_name")), pStr(r.get("contact_email")), pStr(r.get("contact_phone")),
                        pStr(r.get("contact_location")), pStr(r.get("service_type")), pStr(r.get("subject")),
                        pStr(r.get("description")), pStr(r.get("details_json")), pStrOr(r.get("status"), "NEW"),
                        pStrOr(r.get("priority"), "NORMAL"), pDate(r.get("follow_up_date")), pStr(r.get("source_page")),
                        pBool(r.get("consent_granted"), false), pStr(r.get("consent_policy_version")), pStr(r.get("consent_purpose")),
                        pTs(r.get("consented_at")), pStr(r.get("internal_note")),
                        pTsOrNow(r.get("created_at")), pTsOrNow(r.get("updated_at")), pTs(r.get("closed_at"))
                );
            }

            for (Map<String, Object> r : tables.get("request_notes")) {
                jdbc.update(
                        "INSERT INTO request_notes (id, request_id, author_id, note, customer_visible, created_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "request_notes.id")), pUuid(reqUuid(r.get("request_id"), "request_notes.request_id")),
                        pUuid(optUuid(r.get("author_id"))), pStr(r.get("note")), pBool(r.get("customer_visible"), false),
                        pTsOrNow(r.get("created_at"))
                );
            }

            for (Map<String, Object> r : tables.get("email_logs")) {
                jdbc.update(
                        "INSERT INTO email_logs (id, request_id, sent_by, recipient, subject, body_preview, status, error_message, sent_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "email_logs.id")), pUuid(optUuid(r.get("request_id"))),
                        pUuid(optUuid(r.get("sent_by"))), pStr(r.get("recipient")), pStr(r.get("subject")),
                        pStr(r.get("body_preview")), pStrOr(r.get("status"), "SENT"), pStr(r.get("error_message")),
                        pTsOrNow(r.get("sent_at"))
                );
            }

            for (Map<String, Object> r : tables.get("audit_logs")) {
                jdbc.update(
                        "INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, ip_address, details, created_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "audit_logs.id")), pUuid(optUuid(r.get("actor_id"))),
                        pStr(r.get("action")), pStr(r.get("entity_type")), pStr(r.get("entity_id")),
                        pStr(r.get("ip_address")), pStr(r.get("details")), pTsOrNow(r.get("created_at"))
                );
            }

            for (Map<String, Object> r : tables.get("analytics_events")) {
                jdbc.update(
                        "INSERT INTO analytics_events (id, event_name, page_path, session_key_hash, created_at) " +
                        "VALUES (?, ?, ?, ?, ?)",
                        pUuid(reqUuid(r.get("id"), "analytics_events.id")), pStr(r.get("event_name")),
                        pStr(r.get("page_path")), pStr(r.get("session_key_hash")), pTsOrNow(r.get("created_at"))
                );
            }

            // Pass 2: Stream binary media/* entries one by one from the temp zip straight into PostgreSQL
            Map<String, Map<String, Object>> mediaMetaByName = new HashMap<>();
            for (Map<String, Object> m : tables.get("media_assets")) {
                String fn = strOrNull(m.get("filename"));
                if (fn != null) mediaMetaByName.put(fn, m);
            }

            int restoredMedia = 0;
            try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(Files.newInputStream(tempZip)), StandardCharsets.UTF_8)) {
                ZipEntry entry;
                while ((entry = zis.getNextEntry()) != null) {
                    if (entry.isDirectory()) continue;
                    String name = entry.getName();
                    if (name == null || !name.startsWith("media/")) continue;
                    String fn = name.substring("media/".length());
                    if (!SAFE_MEDIA_FILENAME.matcher(fn).matches()) continue;

                    byte[] data = readEntryBytes(zis);
                    Map<String, Object> meta = mediaMetaByName.get(fn);
                    String mime = meta != null && strOrNull(meta.get("content_type")) != null
                            ? strOrNull(meta.get("content_type"))
                            : guessMime(fn);
                    Object createdObj = meta == null ? null : meta.get("created_at");

                    jdbc.update(
                            "INSERT INTO media_assets (filename, content_type, size_bytes, data, created_at) VALUES (?, ?, ?, ?, ?)",
                            pStr(fn), pStr(mime), pLong((long) data.length), pBytes(data), pTsOrNow(createdObj)
                    );
                    restoredMedia++;

                    if (mediaRoot != null) {
                        try {
                            Path target = mediaRoot.resolve(fn).normalize();
                            if (target.startsWith(mediaRoot)) {
                                Files.write(target, data, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
                            }
                        } catch (Exception ignored) {
                            // Disk mirror is best-effort; PostgreSQL is authoritative
                        }
                    }
                }
            }

            UUID safeActor = (actorId != null && restoredUserIds.contains(actorId)) ? actorId : null;
            audit.record(safeActor, "SYSTEM_BACKUP_RESTORED", "SYSTEM", file.getOriginalFilename(), ip,
                    "Restored " + tables.get("service_requests").size() + " leads, "
                            + tables.get("hospitals").size() + " hospitals, "
                            + tables.get("doctors").size() + " doctors, " + restoredMedia + " photos");

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("message", "Full backup restored cleanly. All data and photos are now live.");
            result.put("restoredAt", Instant.now());
            result.put("restoredCounts", parsed.counts());
            result.put("restoredMediaFiles", restoredMedia);
            return result;
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Backup restore failed", ex);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Restore failed (database rolled back safely): " + ex.getMessage());
        } finally {
            if (tempZip != null) {
                try {
                    Files.deleteIfExists(tempZip);
                } catch (IOException ignored) {
                    // temp file cleanup
                }
            }
        }
    }

    private void validateUploadedFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose a Varuna backup .zip file.");
        }
        long maxBytes = props.getBackup().getMaxRestoreBytes();
        if (maxBytes > 0 && file.getSize() > maxBytes) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "Backup file exceeds configured maximum size (" + (maxBytes / (1024 * 1024)) + " MB).");
        }
    }

    private ParsedBackupMeta scanAndValidateStream(InputStream rawIn) throws IOException {
        byte[] manifestBytes = null;
        byte[] databaseBytes = null;
        int mediaFileCount = 0;
        long mediaTotalBytes = 0L;

        try (ZipInputStream zis = new ZipInputStream(rawIn, StandardCharsets.UTF_8)) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                String name = entry.getName();
                if (name == null || name.contains("..") || name.startsWith("/") || name.startsWith("\\")) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsafe path detected inside backup archive.");
                }
                if (entry.isDirectory()) continue;

                if ("manifest.json".equals(name)) {
                    manifestBytes = readEntryBytes(zis);
                } else if ("database.json".equals(name)) {
                    databaseBytes = readEntryBytes(zis);
                } else if (name.startsWith("media/")) {
                    String fn = name.substring("media/".length());
                    if (!SAFE_MEDIA_FILENAME.matcher(fn).matches()) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unexpected file inside media/: " + fn);
                    }
                    // Count exact byte size without retaining image bytes in heap RAM
                    mediaTotalBytes += countEntryBytes(zis);
                    mediaFileCount++;
                }
            }
        }

        if (manifestBytes == null || databaseBytes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid backup file: manifest.json or database.json is missing.");
        }

        Map<String, Object> manifest;
        Map<String, Object> rawDb;
        try {
            manifest = jsonMapper.readValue(manifestBytes, new TypeReference<Map<String, Object>>() {});
            rawDb = jsonMapper.readValue(databaseBytes, new TypeReference<Map<String, Object>>() {});
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Backup JSON is corrupted or unreadable.");
        }

        String format = strOrNull(manifest.get("format"));
        if (!BACKUP_FORMAT.equals(format)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported backup format: " + format);
        }

        String expectedSha = strOrNull(manifest.get("databaseSha256"));
        boolean checksumVerified = expectedSha != null && expectedSha.equalsIgnoreCase(sha256Hex(databaseBytes));
        if (expectedSha != null && !checksumVerified) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Backup integrity check failed (database.json SHA-256 mismatch).");
        }

        Map<String, List<Map<String, Object>>> tables = new LinkedHashMap<>();
        List<String> tableNames = List.of(
                "app_users", "user_roles", "specialties", "hospitals", "doctors",
                "navigation_items", "content_pages", "service_requests", "request_notes",
                "email_logs", "audit_logs", "analytics_events", "media_assets"
        );
        for (String t : tableNames) {
            tables.put(t, extractRows(rawDb.get(t)));
        }

        // Safety gate: guarantee backup contains at least one enabled ADMIN so restore can never lock out the desk
        Set<String> enabledUserIds = new HashSet<>();
        for (Map<String, Object> u : tables.get("app_users")) {
            if (toBool(u.get("enabled"), true) && strOrNull(u.get("id")) != null) {
                enabledUserIds.add(strOrNull(u.get("id")));
            }
        }
        boolean hasEnabledAdmin = tables.get("user_roles").stream().anyMatch(r ->
                "ADMIN".equalsIgnoreCase(strOrNull(r.get("role"))) && enabledUserIds.contains(strOrNull(r.get("user_id"))));
        if (!hasEnabledAdmin) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Restore refused: backup does not contain any active ADMIN account.");
        }

        List<String> warnings = new ArrayList<>();
        if (tables.get("media_assets").size() != mediaFileCount) {
            warnings.add("Media file count (" + mediaFileCount + ") differs from metadata count (" + tables.get("media_assets").size() + ").");
        }

        Map<String, Object> counts = new LinkedHashMap<>();
        counts.put("users", tables.get("app_users").size());
        counts.put("hospitals", tables.get("hospitals").size());
        counts.put("doctors", tables.get("doctors").size());
        counts.put("specialties", tables.get("specialties").size());
        counts.put("requests", tables.get("service_requests").size());
        counts.put("notes", tables.get("request_notes").size());
        counts.put("emails", tables.get("email_logs").size());
        counts.put("pages", tables.get("content_pages").size());
        counts.put("navigation", tables.get("navigation_items").size());
        counts.put("auditLogs", tables.get("audit_logs").size());
        counts.put("analyticsEvents", tables.get("analytics_events").size());
        counts.put("mediaAssets", mediaFileCount);

        return new ParsedBackupMeta(manifest, tables, counts, mediaFileCount, mediaTotalBytes, checksumVerified, warnings);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> extractRows(Object obj) {
        if (!(obj instanceof List<?> list)) return List.of();
        List<Map<String, Object>> rows = new ArrayList<>(list.size());
        for (Object item : list) {
            if (item instanceof Map<?, ?> m) {
                rows.add((Map<String, Object>) m);
            }
        }
        return rows;
    }

    private byte[] readEntryBytes(ZipInputStream zis) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int len;
        while ((len = zis.read(buf)) != -1) {
            out.write(buf, 0, len);
        }
        return out.toByteArray();
    }

    private long countEntryBytes(ZipInputStream zis) throws IOException {
        byte[] buf = new byte[16384];
        long total = 0L;
        int len;
        while ((len = zis.read(buf)) != -1) {
            total += len;
        }
        return total;
    }

    private List<Map<String, Object>> queryRows(String sql) {
        List<Map<String, Object>> raw = jdbc.queryForList(sql);
        List<Map<String, Object>> normalized = new ArrayList<>(raw.size());
        for (Map<String, Object> row : raw) {
            Map<String, Object> clean = new LinkedHashMap<>();
            for (Map.Entry<String, Object> e : row.entrySet()) {
                clean.put(e.getKey().toLowerCase(Locale.ROOT), normalizeDbValue(e.getValue()));
            }
            normalized.add(clean);
        }
        return normalized;
    }

    private Object normalizeDbValue(Object v) {
        if (v == null) return null;
        if (v instanceof Timestamp ts) return ts.toInstant().toString();
        if (v instanceof Date d) return d.toLocalDate().toString();
        if (v instanceof UUID u) return u.toString();
        return v;
    }

    private long queryCount(String sql) {
        Long c = jdbc.queryForObject(sql, Long.class);
        return c == null ? 0L : c;
    }

    private Instant queryLatestAuditTime(String... actions) {
        if (actions.length == 0) return null;
        String placeholders = String.join(",", Collections.nCopies(actions.length, "?"));
        List<Timestamp> rows = jdbc.query(
                "SELECT MAX(created_at) FROM audit_logs WHERE action IN (" + placeholders + ")",
                (rs, rowNum) -> rs.getTimestamp(1),
                (Object[]) actions
        );
        return (rows.isEmpty() || rows.get(0) == null) ? null : rows.get(0).toInstant();
    }

    private void writeZipEntry(ZipOutputStream zos, String name, byte[] data) throws IOException {
        ZipEntry entry = new ZipEntry(name);
        zos.putNextEntry(entry);
        zos.write(data);
        zos.closeEntry();
    }

    private String sha256Hex(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private String guessMime(String filename) {
        if (filename.endsWith(".png")) return "image/png";
        if (filename.endsWith(".webp")) return "image/webp";
        return "image/jpeg";
    }

    private UUID reqUuid(Object v, String field) {
        UUID u = optUuid(v);
        if (u == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Missing required UUID in backup: " + field);
        return u;
    }

    private UUID optUuid(Object v) {
        String s = strOrNull(v);
        return s == null ? null : UUID.fromString(s);
    }

    private String strOrNull(Object v) {
        if (v == null) return null;
        String s = String.valueOf(v);
        return s.isEmpty() ? null : s;
    }

    private boolean toBool(Object v, boolean def) {
        if (v == null) return def;
        if (v instanceof Boolean b) return b;
        return Boolean.parseBoolean(String.valueOf(v));
    }

    private SqlParameterValue pUuid(UUID v) { return new SqlParameterValue(Types.OTHER, v); }
    private SqlParameterValue pStr(Object v) { return new SqlParameterValue(Types.VARCHAR, v == null ? null : String.valueOf(v)); }
    private SqlParameterValue pStrOr(Object v, String def) {
        String s = strOrNull(v);
        return new SqlParameterValue(Types.VARCHAR, s == null ? def : s);
    }
    private SqlParameterValue pBool(Object v, boolean def) { return new SqlParameterValue(Types.BOOLEAN, toBool(v, def)); }
    private SqlParameterValue pInt(Object v, Integer def) {
        if (v == null) return new SqlParameterValue(Types.INTEGER, def);
        if (v instanceof Number n) return new SqlParameterValue(Types.INTEGER, n.intValue());
        return new SqlParameterValue(Types.INTEGER, Integer.parseInt(String.valueOf(v)));
    }
    private SqlParameterValue pLong(Long v) { return new SqlParameterValue(Types.BIGINT, v); }
    private SqlParameterValue pBytes(byte[] v) { return new SqlParameterValue(Types.BINARY, v); }
    private SqlParameterValue pDate(Object v) {
        String s = strOrNull(v);
        return new SqlParameterValue(Types.DATE, s == null ? null : Date.valueOf(LocalDate.parse(s)));
    }
    private SqlParameterValue pTs(Object v) {
        if (v == null) return new SqlParameterValue(Types.TIMESTAMP, null);
        if (v instanceof Number n) return new SqlParameterValue(Types.TIMESTAMP, new Timestamp(n.longValue()));
        String s = strOrNull(v);
        return new SqlParameterValue(Types.TIMESTAMP, s == null ? null : Timestamp.from(Instant.parse(s)));
    }
    private SqlParameterValue pTsOrNow(Object v) {
        SqlParameterValue pv = pTs(v);
        return pv.getValue() == null ? new SqlParameterValue(Types.TIMESTAMP, Timestamp.from(Instant.now())) : pv;
    }

    private record ParsedBackupMeta(
            Map<String, Object> manifest,
            Map<String, List<Map<String, Object>>> tables,
            Map<String, Object> counts,
            int mediaFileCount,
            long mediaTotalBytes,
            boolean checksumVerified,
            List<String> warnings
    ) {}
}
