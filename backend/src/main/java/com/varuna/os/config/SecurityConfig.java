package com.varuna.os.config;

import com.varuna.os.security.JwtService;
import com.varuna.os.security.ApiRateLimitFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {
    private final AppProperties props;
    public SecurityConfig(AppProperties props){this.props=props;}

    @Bean SecretKey jwtSecretKey(){
        byte[] bytes;
        try { bytes=Base64.getDecoder().decode(props.getJwt().getSecret()); }
        catch(IllegalArgumentException ex){ bytes=props.getJwt().getSecret().getBytes(StandardCharsets.UTF_8); }
        if(bytes.length<32) throw new IllegalStateException("JWT_SECRET must be at least 32 bytes.");
        return new SecretKeySpec(bytes,"HmacSHA256");
    }
    @Bean JwtDecoder jwtDecoder(SecretKey key){return NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();}
    @Bean PasswordEncoder passwordEncoder(){return new BCryptPasswordEncoder(12);}
    @Bean JwtAuthenticationConverter jwtAuthenticationConverter(){
        JwtAuthenticationConverter c=new JwtAuthenticationConverter();
        c.setJwtGrantedAuthoritiesConverter(jwt -> {
            List<String> roles=jwt.getClaimAsStringList("roles");
            return roles == null
                ? List.<GrantedAuthority>of()
                : roles.stream()
                    .<GrantedAuthority>map(r -> new SimpleGrantedAuthority("ROLE_" + r))
                    .toList();
        });
        return c;
    }
    @Bean CorsConfigurationSource corsConfigurationSource(){
        CorsConfiguration cfg=new CorsConfiguration();
        cfg.setAllowedOrigins(props.getCors().getAllowedOrigins());
        cfg.setAllowedMethods(List.of("GET","POST","PUT","PATCH","DELETE","OPTIONS"));
        cfg.setAllowedHeaders(List.of("Authorization","Content-Type","Accept","X-CSRF-TOKEN","X-Requested-With"));
        cfg.setExposedHeaders(List.of("Content-Disposition","X-Request-Id","X-CSRF-TOKEN"));
        cfg.setAllowCredentials(true);cfg.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource src=new UrlBasedCorsConfigurationSource();src.registerCorsConfiguration("/**",cfg);return src;
    }
    @Bean org.springframework.boot.web.servlet.FilterRegistrationBean<ApiRateLimitFilter> rateLimitFilterRegistration(ApiRateLimitFilter filter){
        var registration = new org.springframework.boot.web.servlet.FilterRegistrationBean<>(filter);
        registration.setEnabled(false); // The filter is installed once inside the Spring Security chain below.
        return registration;
    }

    @Bean org.springframework.security.web.SecurityFilterChain securityFilterChain(HttpSecurity http, JwtAuthenticationConverter converter, ApiRateLimitFilter rateLimitFilter) throws Exception {
        http.addFilterBefore(rateLimitFilter, org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter.class)
          .csrf(csrf->csrf.disable())
          .cors(Customizer.withDefaults())
          .sessionManagement(sm->sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
          .authorizeHttpRequests(auth->auth
            .requestMatchers(HttpMethod.GET,"/api/v1/auth/me").authenticated()
            .requestMatchers("/api/v1/auth/**","/api/v1/public/**","/actuator/health","/actuator/health/**","/error").permitAll()
            .requestMatchers(HttpMethod.OPTIONS,"/**").permitAll()
            .requestMatchers("/api/v1/admin/**").hasAnyRole("ADMIN","MANAGER","STAFF","MEDICAL_COORDINATOR")
            .requestMatchers("/api/v1/customer/**","/api/v1/requests/**").authenticated()
            .anyRequest().denyAll())
          .oauth2ResourceServer(oauth->oauth.jwt(jwt->jwt.jwtAuthenticationConverter(converter)));
        return http.build();
    }
}
