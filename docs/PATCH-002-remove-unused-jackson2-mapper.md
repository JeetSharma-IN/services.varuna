# Patch 002 — Remove unused Jackson 2 ObjectMapper injection

## Symptom
Maven reports that `com.fasterxml.jackson.databind` does not exist in `RequestService.java`, and cannot resolve `ObjectMapper`.

## Root cause
The project uses Spring Boot 4.2.1. Its web MVC starter uses the newer Jackson 3 integration, while `RequestService` imported the older Jackson 2 package (`com.fasterxml.jackson.databind.ObjectMapper`). Inspection showed that the injected `mapper` field was never used anywhere in `RequestService`.

## Fix
Removed the unused Jackson 2 import, field, and constructor parameter. No JSON library was added just to satisfy an unused dependency. The Spring Boot web MVC starter already manages the application's HTTP JSON support.

## Apply
Replace this file in your existing project:

`backend/src/main/java/com/varuna/os/request/RequestService.java`

Then build from the directory containing `docker-compose.yml`:

```powershell
docker compose build --no-cache api
```

If the build succeeds, run:

```powershell
docker compose up
```

This patch addresses the exact compilation errors shown in `build-log.txt`. Further errors, if any, will be visible on the next build.
