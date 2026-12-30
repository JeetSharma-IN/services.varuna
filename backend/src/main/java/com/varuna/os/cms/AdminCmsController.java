package com.varuna.os.cms;

import com.varuna.os.audit.AuditService;
import com.varuna.os.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/cms")
public class AdminCmsController {
    private final NavigationRepository nav;
    private final ContentPageRepository pages;
    private final UserRepository users;
    private final AuditService audit;

    public AdminCmsController(NavigationRepository nav, ContentPageRepository pages, UserRepository users, AuditService audit) {
        this.nav = nav;
        this.pages = pages;
        this.users = users;
        this.audit = audit;
    }

    @GetMapping("/navigation")
    public List<NavigationView> nav() {
        return nav.findAllByOrderBySortOrderAsc().stream().map(NavigationView::from).toList();
    }

    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @Transactional
    @PostMapping("/navigation")
    @ResponseStatus(HttpStatus.CREATED)
    public NavigationView createNav(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NavWrite r) {
        validateHref(r.href(), r.external());
        String desc = (r.description() == null || r.description().isBlank()) ? null : r.description().trim();
        NavigationItem n = nav.save(new NavigationItem(r.key().trim(), r.label().trim(), desc, r.href().trim(), r.visible(), r.external(), r.sortOrder()));
        audit.record(actor(jwt), "NAV_ITEM_CREATED", "NAVIGATION", n.getId().toString(), null, n.getKey());
        return NavigationView.from(n);
    }

    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @Transactional
    @PutMapping("/navigation/{id}")
    public NavigationView updateNav(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody NavUpdate r) {
        validateHref(r.href(), r.external());
        NavigationItem n = nav.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Navigation item not found."));
        String desc = (r.description() == null || r.description().isBlank()) ? null : r.description().trim();
        n.update(r.label().trim(), desc, r.href().trim(), r.visible(), r.external(), r.sortOrder());
        n = nav.save(n);
        audit.record(actor(jwt), "NAV_ITEM_UPDATED", "NAVIGATION", id.toString(), null, n.getKey());
        return NavigationView.from(n);
    }

    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @Transactional
    @DeleteMapping("/navigation/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteNav(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        NavigationItem n = nav.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Navigation item not found."));
        nav.delete(n);
        audit.record(actor(jwt), "NAV_ITEM_DELETED", "NAVIGATION", id.toString(), null, n.getKey());
    }

    @GetMapping("/pages")
    public List<PageView> allPages() {
        return pages.findAllByOrderByUpdatedAtDesc().stream().map(PageView::from).toList();
    }

    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @Transactional
    @PostMapping("/pages")
    @ResponseStatus(HttpStatus.CREATED)
    public PageView createPage(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PageWrite r) {
        ContentPage p = new ContentPage();
        p.setInitial(r.slug(), r.title(), r.excerpt(), r.contentMarkdown(), r.seoTitle(), r.seoDescription(),
                r.published(), users.findByEmailIgnoreCase(jwt.getSubject()).orElseThrow());
        p = pages.save(p);
        audit.record(actor(jwt), "CONTENT_PAGE_CREATED", "CONTENT_PAGE", p.getId().toString(), null, p.getSlug());
        return PageView.from(p);
    }

    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @Transactional
    @PutMapping("/pages/{id}")
    public PageView updatePage(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody PageWrite r) {
        ContentPage p = pages.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Page not found."));
        if (!p.getSlug().equals(r.slug())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Page slugs are stable identifiers; create a new page to change its URL.");
        }
        p.update(r.title(), r.excerpt(), r.contentMarkdown(), r.seoTitle(), r.seoDescription(),
                r.published(), users.findByEmailIgnoreCase(jwt.getSubject()).orElseThrow());
        p = pages.save(p);
        audit.record(actor(jwt), "CONTENT_PAGE_UPDATED", "CONTENT_PAGE", id.toString(), null, p.getSlug());
        return PageView.from(p);
    }

    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @Transactional
    @DeleteMapping("/pages/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePage(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        ContentPage p = pages.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Page not found."));
        pages.delete(p);
        audit.record(actor(jwt), "CONTENT_PAGE_DELETED", "CONTENT_PAGE", id.toString(), null, p.getSlug());
    }

    private void validateHref(String href, boolean external) {
        if (href == null || href.isBlank() || href.startsWith("//")
                || href.toLowerCase(Locale.ROOT).startsWith("javascript:")
                || href.toLowerCase(Locale.ROOT).startsWith("data:")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsafe navigation URL.");
        }
        if (external) {
            try {
                URI u = URI.create(href);
                if (!"https".equalsIgnoreCase(u.getScheme()) || u.getHost() == null) throw new IllegalArgumentException();
            } catch (Exception e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "External links must use a valid HTTPS URL.");
            }
        } else if (!href.matches("[A-Za-z0-9_./#?&=%-]{1,300}") || href.contains("../")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Internal links must be safe relative paths.");
        }
    }

    private UUID actor(Jwt j) {
        return users.findByEmailIgnoreCase(j.getSubject()).orElseThrow().getId();
    }

    public record NavWrite(
            @NotBlank @Size(max = 80) String key,
            @NotBlank @Size(max = 80) String label,
            @Size(max = 160) String description,
            @NotBlank @Size(max = 300) String href,
            boolean visible, boolean external, int sortOrder
    ) {}

    public record NavUpdate(
            @NotBlank @Size(max = 80) String label,
            @Size(max = 160) String description,
            @NotBlank @Size(max = 300) String href,
            boolean visible, boolean external, int sortOrder
    ) {}

    public record NavigationView(UUID id, String key, String label, String description, String href,
                                 boolean visible, boolean external, int sortOrder) {
        static NavigationView from(NavigationItem n) {
            return new NavigationView(n.getId(), n.getKey(), n.getLabel(), n.getDescription(), n.getHref(),
                    n.isVisible(), n.isExternal(), n.getSortOrder());
        }
    }

    public record PageWrite(
            @NotBlank @Pattern(regexp = "[a-z0-9-]{2,120}") String slug,
            @NotBlank @Size(max = 180) String title,
            @Size(max = 500) String excerpt,
            @Size(max = 50000) String contentMarkdown,
            @Size(max = 180) String seoTitle,
            @Size(max = 320) String seoDescription,
            boolean published
    ) {}

    public record PageView(UUID id, String slug, String title, String excerpt, String contentMarkdown,
                           String seoTitle, String seoDescription, boolean published, Instant updatedAt) {
        static PageView from(ContentPage p) {
            return new PageView(p.getId(), p.getSlug(), p.getTitle(), p.getExcerpt(), p.getContentMarkdown(),
                    p.getSeoTitle(), p.getSeoDescription(), p.isPublished(), p.getUpdatedAt());
        }
    }
}
