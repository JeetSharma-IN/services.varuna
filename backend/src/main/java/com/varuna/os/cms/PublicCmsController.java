package com.varuna.os.cms;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/public")
public class PublicCmsController {
    private final NavigationRepository nav;
    private final ContentPageRepository pages;

    public PublicCmsController(NavigationRepository nav, ContentPageRepository pages) {
        this.nav = nav;
        this.pages = pages;
    }

    @GetMapping("/navigation")
    public List<Map<String, Object>> navigation() {
        return nav.findAllByVisibleTrueOrderBySortOrderAsc().stream().map(n -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("key", n.getKey());
            m.put("label", n.getLabel());
            m.put("description", n.getDescription() == null ? "" : n.getDescription());
            m.put("href", n.getHref());
            m.put("external", n.isExternal());
            m.put("sortOrder", n.getSortOrder());
            return m;
        }).toList();
    }

    @GetMapping("/pages/{slug}")
    public Map<String, Object> page(@PathVariable String slug) {
        var p = pages.findBySlugAndPublishedTrue(slug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Page not found."));
        return Map.of(
                "slug", p.getSlug(),
                "title", p.getTitle(),
                "excerpt", p.getExcerpt() == null ? "" : p.getExcerpt(),
                "contentMarkdown", p.getContentMarkdown(),
                "seoTitle", p.getSeoTitle() == null ? "" : p.getSeoTitle(),
                "seoDescription", p.getSeoDescription() == null ? "" : p.getSeoDescription(),
                "updatedAt", p.getUpdatedAt()
        );
    }
}
