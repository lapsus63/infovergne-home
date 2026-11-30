package com.infovergne.home.model;

import lombok.Data;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.util.List;
import java.time.Instant;

@Data
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class Favorite {
    private String id;
    private String userId;
    private String label;
    private String href;
    private String kind; // app, wiki, blog, link, shared_link
    private Integer position;
    private String category;
    private String description;
    private String imageUrl;
    private List<String> tags;
    private String visibility;
    private List<String> allowedRoles;
    private boolean pinnedToHome;
    private Instant sharedAt;
}
