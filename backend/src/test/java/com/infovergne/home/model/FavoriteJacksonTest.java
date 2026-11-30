package com.infovergne.home.model;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

class FavoriteJacksonTest {

    private final JsonMapper mapper = JsonMapper.builder().build();

    @Test
    void deserializesSnakeCaseIncludingImageUrl() {
        String json = """
            {
              "id": "f1",
              "user_id": null,
              "label": "Wiki Maison",
              "href": "/wiki/maison",
              "kind": "link",
              "position": 1,
              "category": "Documentation",
              "description": "Notes du lab",
              "image_url": "data:image/jpeg;base64,abc",
              "tags": ["wiki"],
              "visibility": "restricted",
              "allowed_roles": ["ADMIN"],
              "pinned_to_home": true
            }
            """;

        Favorite fav = mapper.readValue(json, Favorite.class);

        assertThat(fav.getImageUrl()).isEqualTo("data:image/jpeg;base64,abc");
        assertThat(fav.getAllowedRoles()).containsExactly("ADMIN");
        assertThat(fav.getUserId()).isNull();
        assertThat(fav.isPinnedToHome()).isTrue();
    }
}
