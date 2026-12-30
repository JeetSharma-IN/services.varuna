package com.varuna.os.auth;

import com.varuna.os.config.AppProperties;
import com.varuna.os.audit.AuditService;
import com.varuna.os.mail.MailService;
import com.varuna.os.security.JwtService;
import com.varuna.os.user.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

@Service
public class AuthService {
    private static final String VERIFY = "EMAIL_VERIFY";
    private static final String RESET = "PASSWORD_RESET";
    private final UserRepository users;
    private final RefreshSessionRepository refreshSessions;
    private final AccountTokenRepository accountTokens;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties props;
    private final AuditService audit;
    private final MailService mail;
    private final SecureRandom random = new SecureRandom();

    public AuthService(UserRepository users, RefreshSessionRepository refreshSessions,
                       AccountTokenRepository accountTokens, PasswordEncoder passwordEncoder,
                       JwtService jwtService, AppProperties props, AuditService audit, MailService mail) {
        this.users = users;
        this.refreshSessions = refreshSessions;
        this.accountTokens = accountTokens;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.props = props;
        this.audit = audit;
        this.mail = mail;
    }

    @Transactional
    public UserEntity register(UserDtos.RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }
        UserEntity user = new UserEntity(request.fullName().trim(), email, passwordEncoder.encode(request.password()));
        user.setEmailVerified(!props.getAuth().isRequireEmailVerification());
        user.setPrivacyConsent("2026-12-v1");
        user = users.save(user);
        audit.record(user.getId(), "ACCOUNT_REGISTERED", "USER", user.getId().toString(), null, "Customer account created");
        if (props.getAuth().isRequireEmailVerification()) {
            String raw = createToken(user, VERIFY, 24 * 60L);
            String link = publicUrl("/portal/verify.html") + "?token=" + raw;
            mail.sendGeneric(user.getEmail(), "Verify your Varuna account",
                    "Hello " + user.getFullName() + ",\n\nPlease verify your email address using this one-time link (valid for 24 hours):\n"
                            + link + "\n\nIf you did not create this account, you can ignore this email.");
        }
        return user;
    }

    @Transactional
    public IssuedTokens login(UserDtos.LoginRequest req, String userAgent, String ip) {
        UserEntity user = users.findByEmailIgnoreCase(req.email().trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect."));
        if (!user.isEnabled() || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect.");
        }
        if (props.getAuth().isRequireEmailVerification() && !user.isEmailVerified()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Please verify your email before signing in.");
        }
        user.setLastLoginAt(Instant.now());
        users.save(user);
        audit.record(user.getId(), "LOGIN_SUCCEEDED", "USER", user.getId().toString(), ip, "Successful sign-in");
        return issue(user, userAgent, ip);
    }

    @Transactional
    public IssuedTokens refresh(String refreshToken, String userAgent, String ip) {
        if (refreshToken == null || refreshToken.isBlank()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in again to continue.");
        RefreshSession old = refreshSessions.findByTokenHashAndRevokedAtIsNull(hash(refreshToken))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again."));
        if (old.getExpiresAt().isBefore(Instant.now()) || !old.getUser().isEnabled()) {
            old.revoke();
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again.");
        }
        old.revoke();
        return issue(old.getUser(), userAgent, ip);
    }

    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) return;
        refreshSessions.findByTokenHashAndRevokedAtIsNull(hash(refreshToken)).ifPresent(RefreshSession::revoke);
    }

    @Transactional
    public void verifyEmail(String rawToken) {
        AccountToken token = validToken(rawToken, VERIFY);
        UserEntity user = token.getUser();
        user.setEmailVerified(true);
        token.use();
        audit.record(user.getId(), "EMAIL_VERIFIED", "USER", user.getId().toString(), null, "Email address verified");
    }

    @Transactional
    public void requestPasswordReset(String email) {
        users.findByEmailIgnoreCase(email.trim().toLowerCase()).filter(UserEntity::isEnabled).ifPresent(user -> {
            String raw = createToken(user, RESET, 45L);
            String link = publicUrl("/portal/reset-password.html") + "?token=" + raw;
            try {
                mail.sendGeneric(user.getEmail(), "Reset your Varuna account password",
                        "Hello " + user.getFullName() + ",\n\nUse this one-time link to reset your password (valid for 45 minutes):\n"
                                + link + "\n\nIf you did not request this, ignore this email. Your password will not change.");
                audit.record(user.getId(), "PASSWORD_RESET_REQUESTED", "USER", user.getId().toString(), null, "Password reset email requested");
            } catch (ResponseStatusException | MailException ex) {
                // Keep the public forgot-password response indistinguishable when mail is unavailable.
                // The token remains short-lived and single-use; no account-existence signal is returned.
                audit.record(user.getId(), "PASSWORD_RESET_MAIL_UNAVAILABLE", "USER", user.getId().toString(), null, "Reset email was not delivered because mail is unavailable");
            }
        });
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        AccountToken token = validToken(rawToken, RESET);
        UserEntity user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        token.use();
        refreshSessions.findByUserIdAndRevokedAtIsNull(user.getId()).forEach(RefreshSession::revoke);
        audit.record(user.getId(), "PASSWORD_RESET_COMPLETED", "USER", user.getId().toString(), null, "Password reset; active sessions revoked");
    }

    private AccountToken validToken(String rawToken, String purpose) {
        if (rawToken == null || rawToken.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This link is invalid or expired.");
        AccountToken token = accountTokens.findByTokenHashAndPurposeAndUsedAtIsNull(hash(rawToken), purpose)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "This link is invalid or expired."));
        if (token.getExpiresAt().isBefore(Instant.now())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This link is invalid or expired.");
        return token;
    }

    private String createToken(UserEntity user, String purpose, long minutes) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        accountTokens.save(new AccountToken(user, hash(raw), purpose, Instant.now().plusSeconds(minutes * 60)));
        return raw;
    }

    private String publicUrl(String path) {
        return props.getPublicBaseUrl().replaceAll("/$", "") + path;
    }

    private IssuedTokens issue(UserEntity user, String agent, String ip) {
        byte[] bytes = new byte[48];
        random.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant expiry = Instant.now().plusSeconds(props.getAuth().getRefreshDays() * 86400L);
        refreshSessions.save(new RefreshSession(user, hash(raw), expiry, agent, ip));
        return new IssuedTokens(jwtService.createAccessToken(user), raw, jwtService.expiresInSeconds(), user);
    }

    private String hash(String value) {
        try {
            return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    public record IssuedTokens(String accessToken, String refreshToken, long expiresInSeconds, UserEntity user) {}
}
