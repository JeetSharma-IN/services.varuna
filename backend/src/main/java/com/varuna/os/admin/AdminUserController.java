package com.varuna.os.admin;

import com.varuna.os.audit.AuditService;
import com.varuna.os.user.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/v1/admin/users")
public class AdminUserController {
    private final UserRepository users;
    private final AuditService audit;
    private final PasswordEncoder passwordEncoder;

    public AdminUserController(UserRepository u, AuditService a, PasswordEncoder passwordEncoder) {
        this.users = u;
        this.audit = a;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<UserDtos.UserView> list(@RequestParam(defaultValue = "") String q) {
        return users.findByEmailContainingIgnoreCaseOrFullNameContainingIgnoreCase(q, q, PageRequest.of(0, 200))
                .map(UserDtos.UserView::from).toList();
    }

    @GetMapping("/lookup")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER','STAFF','MEDICAL_COORDINATOR')")
    public List<UserSummary> lookup(@RequestParam(defaultValue = "") String q) {
        return users.findByEmailContainingIgnoreCaseOrFullNameContainingIgnoreCase(q, q, PageRequest.of(0, 200))
                .map(UserSummary::from).toList();
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public UserDtos.UserView create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AdminCreateUser req) {
        UserEntity actor = find(jwt);
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }
        if (req.dateOfBirth() != null && req.dateOfBirth().isAfter(LocalDate.now().minusYears(13))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date of birth must indicate an account holder aged 13 or older.");
        }
        UserEntity user = new UserEntity(req.fullName().trim(), email, passwordEncoder.encode(req.password()));
        user.setPhone(trimOrNull(req.phone()));
        user.setCountry(trimOrNull(req.country()));
        user.setCity(trimOrNull(req.city()));
        user.setDateOfBirth(req.dateOfBirth());
        user.setEmailVerified(true);
        user.setPrivacyConsent("2026-12-admin-v1");
        if (req.role() != null) {
            user.getRoles().clear();
            user.getRoles().add(req.role());
        }
        user = users.save(user);
        audit.record(actor.getId(), "USER_CREATED_BY_ADMIN", "USER", user.getId().toString(), null,
                "Role=" + user.getRoles());
        return UserDtos.UserView.from(user);
    }

    @PutMapping("/{id}/profile")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @Transactional
    public UserDtos.UserView updateProfile(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                           @Valid @RequestBody UserDtos.UpdateProfileRequest req) {
        UserEntity actor = find(jwt);
        UserEntity target = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        if (req.dateOfBirth() != null && req.dateOfBirth().isAfter(LocalDate.now().minusYears(13))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date of birth must indicate an account holder aged 13 or older.");
        }
        target.setFullName(req.fullName().trim());
        target.setPhone(trimOrNull(req.phone()));
        target.setCountry(trimOrNull(req.country()));
        target.setCity(trimOrNull(req.city()));
        target.setDateOfBirth(req.dateOfBirth());
        users.save(target);
        audit.record(actor.getId(), "USER_PROFILE_UPDATED_BY_ADMIN", "USER", id.toString(), null,
                "Profile fields updated by staff");
        return UserDtos.UserView.from(target);
    }

    @PatchMapping("/{id}/access")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public UserDtos.UserView access(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                    @Valid @RequestBody AccessUpdate req) {
        UserEntity actor = find(jwt);
        UserEntity target = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        if (target.getId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot change your own account access here.");
        }
        boolean currentlyActiveAdmin = target.isEnabled() && target.getRoles().contains(UserRole.ADMIN);
        boolean nextEnabled = req.enabled() != null ? req.enabled() : target.isEnabled();
        Set<UserRole> nextRoles = req.roles() != null ? req.roles() : target.getRoles();
        if (nextRoles.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one role is required.");
        }
        boolean nextActiveAdmin = nextEnabled && nextRoles.contains(UserRole.ADMIN);
        if (currentlyActiveAdmin && !nextActiveAdmin && users.countEnabledByRoleName(UserRole.ADMIN.name()) <= 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot disable or demote the last active administrator account.");
        }
        if (req.enabled() != null) target.setEnabled(req.enabled());
        if (req.roles() != null) {
            target.getRoles().clear();
            target.getRoles().addAll(req.roles());
        }
        users.save(target);
        audit.record(actor.getId(), "USER_ACCESS_UPDATED", "USER", id.toString(), null,
                "Roles/enabled updated by admin");
        return UserDtos.UserView.from(target);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        UserEntity actor = find(jwt);
        UserEntity target = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        if (target.getId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot delete your own currently signed-in account.");
        }
        if (target.isEnabled() && target.getRoles().contains(UserRole.ADMIN) && users.countEnabledByRoleName(UserRole.ADMIN.name()) <= 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot delete the last active administrator account.");
        }
        String deletedEmail = target.getEmail();
        users.delete(target);
        audit.record(actor.getId(), "USER_DELETED_BY_ADMIN", "USER", id.toString(), null,
                "Permanently deleted account " + deletedEmail);
    }

    private UserEntity find(Jwt jwt) {
        return users.findByEmailIgnoreCase(jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
    }

    private String trimOrNull(String v) {
        return (v == null || v.isBlank()) ? null : v.trim();
    }

    public record AccessUpdate(Set<UserRole> roles, Boolean enabled) {}

    public record AdminCreateUser(
            @NotBlank @Size(max = 120) String fullName,
            @NotBlank @Email @Size(max = 160) String email,
            @NotBlank @Size(min = 10, max = 72) String password,
            @Size(max = 32) @Pattern(regexp = "^$|^\\+?[0-9(][0-9\\s\\-()]{5,30}$", message = "Enter a valid phone number using digits only.") String phone,
            @Size(max = 100) String country,
            @Size(max = 100) String city,
            LocalDate dateOfBirth,
            UserRole role
    ) {}

    public record UserSummary(UUID id, String fullName, String email, String phone, String country, String city,
                              Set<UserRole> roles, boolean enabled) {
        static UserSummary from(UserEntity u) {
            return new UserSummary(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(),
                    u.getCountry(), u.getCity(), Set.copyOf(u.getRoles()), u.isEnabled());
        }
    }
}
