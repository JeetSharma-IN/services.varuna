package com.varuna.os.user;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

public final class UserDtos {
    private UserDtos() {}

    public record RegisterRequest(
            @NotBlank @Size(max = 120) String fullName,
            @NotBlank @Email @Size(max = 160) String email,
            @NotBlank @Size(min = 10, max = 72) String password,
            @NotNull @AssertTrue Boolean privacyConsent
    ) {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    public record UpdateProfileRequest(
            @NotBlank @Size(max = 120) String fullName,
            @Size(max = 32) @Pattern(regexp = "^$|^\\+?[0-9(][0-9\\s\\-()]{5,30}$", message = "Enter a valid phone number using digits only.") String phone,
            @Size(max = 100) String country,
            @Size(max = 100) String city,
            LocalDate dateOfBirth
    ) {}

    public record UserView(
            UUID id, String fullName, String email, String phone, String country, String city,
            LocalDate dateOfBirth, Set<UserRole> roles, boolean enabled, boolean emailVerified,
            Instant createdAt, Instant lastLoginAt
    ) {
        public static UserView from(UserEntity u) {
            return new UserView(
                    u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.getCountry(), u.getCity(),
                    u.getDateOfBirth(), Set.copyOf(u.getRoles()), u.isEnabled(), u.isEmailVerified(),
                    u.getCreatedAt(), u.getLastLoginAt()
            );
        }
    }

    public record AuthResponse(String accessToken, String tokenType, long expiresInSeconds, UserView user) {}
}
