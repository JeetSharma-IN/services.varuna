package com.varuna.os.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {}
    public record TokenRequest(@NotBlank @Size(max = 200) String token) {}
    public record ForgotPasswordRequest(@NotBlank @jakarta.validation.constraints.Email @Size(max = 160) String email) {}
    public record ResetPasswordRequest(@NotBlank @Size(max = 200) String token,
                                       @NotBlank @Size(min = 10, max = 72) String newPassword) {}
}
