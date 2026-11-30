package com.infovergne.home.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class FavoriteMailPollerTest {

    @Test
    void usesConfiguredCategoryForEmailLinks() {
        CategoryService categoryService = mock(CategoryService.class);
        when(categoryService.ensureExists("à lire")).thenReturn("À LIRE");
        FavoriteMailPoller poller = createPoller(" à lire ", categoryService);

        assertThat(poller.toFavorite("Un article", "https://example.com/article").getCategory())
            .isEqualTo("À LIRE");
        verify(categoryService).ensureExists("à lire");
    }

    @Test
    void usesLinkHostAsCategoryWhenNoCategoryIsConfigured() {
        CategoryService categoryService = mock(CategoryService.class);
        FavoriteMailPoller poller = createPoller(" ", categoryService);

        assertThat(poller.toFavorite("Un article", "https://www.example.com/article").getCategory())
            .isEqualTo("example.com");
        verifyNoInteractions(categoryService);
    }

    private FavoriteMailPoller createPoller(String category, CategoryService categoryService) {
        return new FavoriteMailPoller(mock(FavoriteService.class), categoryService, false, "", 993,
            "share-favorite@infovergne.com", "", "INBOX", category, true);
    }
}