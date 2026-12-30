package com.varuna.os.cms;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "navigation_items")
public class NavigationItem {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "nav_key", nullable = false, unique = true, length = 80) private String key;
    @Column(nullable = false, length = 80) private String label;
    @Column(length = 160) private String description;
    @Column(nullable = false, length = 300) private String href;
    @Column(nullable = false) private boolean visible = true;
    @Column(nullable = false) private boolean external = false;
    @Column(name = "sort_order", nullable = false) private int sortOrder;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();
    @Column(name = "updated_at", nullable = false) private Instant updatedAt = Instant.now();

    protected NavigationItem() {}

    public NavigationItem(String key, String label, String description, String href, boolean visible, boolean external, int sortOrder) {
        this.key = key;
        this.label = label;
        this.description = description;
        this.href = href;
        this.visible = visible;
        this.external = external;
        this.sortOrder = sortOrder;
    }

    @PreUpdate void touch() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public String getKey() { return key; }
    public String getLabel() { return label; }
    public String getDescription() { return description; }
    public String getHref() { return href; }
    public boolean isVisible() { return visible; }
    public boolean isExternal() { return external; }
    public int getSortOrder() { return sortOrder; }

    public void update(String label, String description, String href, boolean visible, boolean external, int sortOrder) {
        this.label = label;
        this.description = description;
        this.href = href;
        this.visible = visible;
        this.external = external;
        this.sortOrder = sortOrder;
    }
}
