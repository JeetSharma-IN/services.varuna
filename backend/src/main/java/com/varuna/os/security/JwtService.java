package com.varuna.os.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.varuna.os.config.AppProperties;
import com.varuna.os.user.UserEntity;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;

@Service
public class JwtService {
    private final JwtEncoder encoder;
    private final AppProperties props;
    public JwtService(AppProperties props) {
        this.props=props;
        byte[] keyBytes;
        try { keyBytes=Base64.getDecoder().decode(props.getJwt().getSecret()); }
        catch (IllegalArgumentException ex) { keyBytes=props.getJwt().getSecret().getBytes(StandardCharsets.UTF_8); }
        if(keyBytes.length < 32) throw new IllegalStateException("JWT_SECRET must provide at least 32 bytes (prefer Base64-encoded random 32 bytes).");
        SecretKey key=new SecretKeySpec(keyBytes,"HmacSHA256");
        this.encoder=new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }
    public String createAccessToken(UserEntity user) {
        Instant now=Instant.now();
        JwtClaimsSet claims=JwtClaimsSet.builder().issuer(props.getJwt().getIssuer()).issuedAt(now)
            .expiresAt(now.plusSeconds(props.getJwt().getAccessMinutes()*60L)).subject(user.getEmail())
            .claim("uid",user.getId().toString()).claim("name",user.getFullName())
            .claim("roles",user.getRoles().stream().map(Enum::name).toList()).build();
        JwsHeader header=JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header,claims)).getTokenValue();
    }
    public long expiresInSeconds(){return props.getJwt().getAccessMinutes()*60L;}
}
