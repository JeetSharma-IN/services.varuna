package com.varuna.os.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.varuna.os.config.AppProperties;
import com.varuna.os.user.UserEntity;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Instant;

@Service
public class JwtService {
    private final JwtEncoder encoder;
    private final AppProperties props;

    public JwtService(AppProperties props, SecretKey key) {
        this.props = props;
        this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    public String createAccessToken(UserEntity user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(props.getJwt().getIssuer())
                .issuedAt(now)
                .expiresAt(now.plusSeconds(props.getJwt().getAccessMinutes() * 60L))
                .subject(user.getEmail())
                .claim("uid", user.getId().toString())
                .claim("name", user.getFullName())
                .claim("roles", user.getRoles().stream().map(Enum::name).toList())
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    public long expiresInSeconds() {
        return props.getJwt().getAccessMinutes() * 60L;
    }
}
