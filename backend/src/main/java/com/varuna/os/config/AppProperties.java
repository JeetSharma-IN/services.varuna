package com.varuna.os.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import java.util.List;

@ConfigurationProperties(prefix = "app")
public class AppProperties {
    private String publicBaseUrl = "http://localhost:5500";
    private Cors cors = new Cors();
    private Jwt jwt = new Jwt();
    private Cookie cookie = new Cookie();
    private Documents documents = new Documents();
    private Auth auth = new Auth();
    private Mail mail = new Mail();
    private Backup backup = new Backup();

    public String getPublicBaseUrl() { return publicBaseUrl; }
    public void setPublicBaseUrl(String v) { publicBaseUrl = v; }
    public Cors getCors() { return cors; }
    public Jwt getJwt() { return jwt; }
    public Cookie getCookie() { return cookie; }
    public Documents getDocuments() { return documents; }
    public Auth getAuth() { return auth; }
    public Mail getMail() { return mail; }
    public Backup getBackup() { return backup; }

    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5500");
        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> v) { allowedOrigins = v; }
    }

    public static class Jwt {
        private String secret = "";
        private String issuer = "varuna-os";
        private int accessMinutes = 15;
        public String getSecret() { return secret; }
        public void setSecret(String v) { secret = v; }
        public String getIssuer() { return issuer; }
        public void setIssuer(String v) { issuer = v; }
        public int getAccessMinutes() { return accessMinutes; }
        public void setAccessMinutes(int v) { accessMinutes = v; }
    }

    public static class Cookie {
        private boolean secure;
        private String sameSite = "Lax";
        public boolean isSecure() { return secure; }
        public void setSecure(boolean v) { secure = v; }
        public String getSameSite() { return sameSite; }
        public void setSameSite(String v) { sameSite = v; }
    }

    public static class Documents {
        private String storagePath = "./varuna-private-documents";
        private long maxBytes = 10485760;
        public String getStoragePath() { return storagePath; }
        public void setStoragePath(String v) { storagePath = v; }
        public long getMaxBytes() { return maxBytes; }
        public void setMaxBytes(long v) { maxBytes = v; }
    }

    public static class Auth {
        private int refreshDays = 14;
        private boolean requireEmailVerification = false;
        private String bootstrapAdminEmail = "";
        private String bootstrapAdminPassword = "";
        private String bootstrapAdminName = "Varuna Administrator";
        public int getRefreshDays() { return refreshDays; }
        public void setRefreshDays(int v) { refreshDays = v; }
        public boolean isRequireEmailVerification() { return requireEmailVerification; }
        public void setRequireEmailVerification(boolean v) { requireEmailVerification = v; }
        public String getBootstrapAdminEmail() { return bootstrapAdminEmail; }
        public void setBootstrapAdminEmail(String v) { bootstrapAdminEmail = v; }
        public String getBootstrapAdminPassword() { return bootstrapAdminPassword; }
        public void setBootstrapAdminPassword(String v) { bootstrapAdminPassword = v; }
        public String getBootstrapAdminName() { return bootstrapAdminName; }
        public void setBootstrapAdminName(String v) { bootstrapAdminName = v; }
    }

    public static class Mail {
        private boolean enabled;
        private String from = "";
        private String fromName = "Varuna Coordination Desk";
        private String replyTo = "";
        private String alertTo = "";
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean v) { enabled = v; }
        public String getFrom() { return from; }
        public void setFrom(String v) { from = v; }
        public String getFromName() { return fromName; }
        public void setFromName(String v) { fromName = v; }
        public String getReplyTo() { return replyTo; }
        public void setReplyTo(String v) { replyTo = v; }
        public String getAlertTo() { return alertTo; }
        public void setAlertTo(String v) { alertTo = v; }
    }

    public static class Backup {
        private String webhookToken = "";
        private long maxRestoreBytes = 52428800L;
        public String getWebhookToken() { return webhookToken; }
        public void setWebhookToken(String v) { webhookToken = v; }
        public long getMaxRestoreBytes() { return maxRestoreBytes; }
        public void setMaxRestoreBytes(long v) { maxRestoreBytes = v; }
    }
}
