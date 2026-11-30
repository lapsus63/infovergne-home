package com.infovergne.home.model;

import lombok.Data;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * Représente une application Docker.
 * JSON en snake_case (aligné avec le front TypeScript) — annotations Jackson 3 (Spring Boot 4).
 */
@Data
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class AppEntry {

    private String id;
    private String slug;
    private String name;
    private String description;
    private String category;
    private String url;
    private String imageUrl;
    private List<String> tags;
    private String containerName;
    private String visibility; // public, restricted
    private List<String> allowedRoles;
    private String state; // running, stopped, error, unknown
    private OffsetDateTime stateAt;
    private boolean pinnedToHome;
}
