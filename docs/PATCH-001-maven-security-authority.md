# Patch 001 — Spring Security authority converter generic type

## Symptom
Maven compilation fails in `SecurityConfig.java` because the JWT authority converter inferred `List<SimpleGrantedAuthority>`, while Spring Security expects a collection of `GrantedAuthority`.

## Fix
Import `org.springframework.security.core.GrantedAuthority` and explicitly type the empty list and stream mapping as `GrantedAuthority`:

```java
return roles == null
    ? List.<GrantedAuthority>of()
    : roles.stream()
        .<GrantedAuthority>map(r -> new SimpleGrantedAuthority("ROLE_" + r))
        .toList();
```

This is a Java generic-invariance issue. A `List<SimpleGrantedAuthority>` is not assignable to `Collection<GrantedAuthority>`; the explicit generic type resolves the converter's return type.

## Apply
Replace the old project folder with this patched project, or copy the updated `SecurityConfig.java` into the existing project at:

`backend/src/main/java/com/varuna/os/config/SecurityConfig.java`

Then run from the folder containing `docker-compose.yml`:

```powershell
docker compose build --no-cache api
```

If it succeeds, start the stack:

```powershell
docker compose up
```
