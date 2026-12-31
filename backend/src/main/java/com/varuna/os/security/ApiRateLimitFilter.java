package com.varuna.os.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class ApiRateLimitFilter extends OncePerRequestFilter {
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String path = req.getRequestURI();
        String method = req.getMethod();
        int limit = 0;
        long seconds = 60;

        if ("GET".equalsIgnoreCase(method) && path.endsWith("/public/backup/scheduled")) {
            limit = 10;
            seconds = 3600;
        } else if ("POST".equalsIgnoreCase(method)) {
            if (path.endsWith("/auth/login")) { limit = 12; seconds = 60; }
            else if (path.endsWith("/auth/register")) { limit = 5; seconds = 3600; }
            else if (path.endsWith("/auth/password/forgot")) { limit = 5; seconds = 900; }
            else if (path.endsWith("/auth/password/reset")) { limit = 8; seconds = 900; }
            else if (path.endsWith("/auth/verify")) { limit = 10; seconds = 900; }
            else if (path.endsWith("/public/enquiries")) { limit = 8; seconds = 900; }
            else if (path.endsWith("/public/analytics/page-view")) { limit = 180; seconds = 60; }
            else if (path.endsWith("/admin/backup/restore")) { limit = 6; seconds = 3600; }
        }

        if (limit == 0) {
            chain.doFilter(req, res);
            return;
        }

        String ip = req.getRemoteAddr();
        String key = ip + "|" + method + "|" + path;
        long now = Instant.now().getEpochSecond();
        final long windowSeconds = seconds;
        Window w = windows.compute(key, (k, old) ->
                old == null || now - old.startedAt >= windowSeconds
                        ? new Window(now, new AtomicInteger(1))
                        : new Window(old.startedAt, new AtomicInteger(old.count.incrementAndGet())));

        if (w.count.get() > limit) {
            res.setStatus(429);
            res.setContentType(MediaType.APPLICATION_JSON_VALUE);
            res.getWriter().write("{\"message\":\"Too many requests. Please try again later.\"}");
            return;
        }
        if (windows.size() > 10000) {
            windows.entrySet().removeIf(e -> now - e.getValue().startedAt > 3600);
        }
        chain.doFilter(req, res);
    }

    private record Window(long startedAt, AtomicInteger count) {}
}
