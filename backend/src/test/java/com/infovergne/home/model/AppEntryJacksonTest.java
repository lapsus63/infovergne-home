package com.infovergne.home.model;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

class AppEntryJacksonTest {

    private final JsonMapper mapper = JsonMapper.builder().build();

    @Test
    void deserializesSnakeCaseIncludingImageUrl() {
        String json = """
            {
              "id": "a1",
              "name": "Blog",
              "description": "desc",
              "category": "Blog",
              "url": "https://example.com",
              "image_url": "data:image/jpeg;base64,abc",
              "tags": [],
              "container_name": "blog",
              "visibility": "public",
              "allowed_roles": ["ADMIN"],
              "state": "running",
              "state_at": "2026-11-25T22:00:00Z",
              "pinned_to_home": true
            }
            """;

        AppEntry app = mapper.readValue(json, AppEntry.class);

        assertThat(app.getImageUrl()).isEqualTo("data:image/jpeg;base64,abc");
        assertThat(app.getContainerName()).isEqualTo("blog");
        assertThat(app.getAllowedRoles()).containsExactly("ADMIN");
        assertThat(app.isPinnedToHome()).isTrue();
    }
}
