package com.varuna.os.admin;

import com.varuna.os.config.AppProperties;
import com.varuna.os.user.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
public class BootstrapAdminRunner implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminRunner.class);
    private final AppProperties props;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public BootstrapAdminRunner(AppProperties p, UserRepository u, PasswordEncoder e) {
        this.props = p;
        this.users = u;
        this.encoder = e;
    }

    @Override
    public void run(ApplicationArguments args) {
        String rawEmail = props.getAuth().getBootstrapAdminEmail();
        String password = props.getAuth().getBootstrapAdminPassword();
        if (rawEmail == null || rawEmail.isBlank() || password == null || password.isBlank()) {
            log.info("Bootstrap admin skipped (BOOTSTRAP_ADMIN_EMAIL or BOOTSTRAP_ADMIN_PASSWORD not set).");
            return;
        }
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        if (password.length() < 14) {
            throw new IllegalStateException("BOOTSTRAP_ADMIN_PASSWORD must be at least 14 characters.");
        }
        if (users.existsByEmailIgnoreCase(email)) {
            log.info("Bootstrap admin account '{}' already exists.", email);
            return;
        }
        UserEntity admin = new UserEntity(props.getAuth().getBootstrapAdminName(), email, encoder.encode(password));
        admin.getRoles().clear();
        admin.getRoles().add(UserRole.ADMIN);
        admin.setEmailVerified(true);
        users.save(admin);
        log.info("Created bootstrap admin account '{}'.", email);
    }
}
