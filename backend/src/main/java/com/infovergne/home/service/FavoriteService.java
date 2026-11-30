package com.infovergne.home.service;

import com.infovergne.home.model.Favorite;
import com.infovergne.home.repository.FavoriteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FavoriteService {

    private final FavoriteRepository favoriteRepository;
    private final AuditService auditService;

    public List<Favorite> listPublic() {
        return favoriteRepository.findPublic();
    }

    public List<Favorite> savePublic(List<Favorite> favorites, String userId) {
        favoriteRepository.deletePublic();
        int position = 1;
        for (Favorite fav : favorites) {
            if (fav.getId() == null || fav.getId().isBlank()) fav.setId(UUID.randomUUID().toString());
            fav.setUserId(null);
            fav.setPosition(position++);
            normalize(fav);
            favoriteRepository.save(fav);
        }
        auditService.log(userId, "UPDATE", "favorites", "public", null);
        return favoriteRepository.findPublic();
    }

    public boolean importPublic(Favorite favorite) {
        if (favoriteRepository.existsByHref(favorite.getHref())) return false;
        favorite.setId(UUID.randomUUID().toString());
        favorite.setUserId(null);
        favorite.setPosition(favoriteRepository.nextPublicPosition());
        favorite.setVisibility("public");
        favorite.setKind("shared_link");
        normalize(favorite);
        favoriteRepository.save(favorite);
        return true;
    }

    private void normalize(Favorite fav) {
        if (fav.getDescription() == null) fav.setDescription("");
        if (fav.getCategory() == null) fav.setCategory("");
        if (fav.getImageUrl() == null) fav.setImageUrl("");
        if (fav.getVisibility() == null) fav.setVisibility("public");
        if (fav.getKind() == null) fav.setKind("link");
        if (fav.getTags() != null) {
            fav.setTags(fav.getTags().stream()
                .map(String::trim).filter(t -> !t.isBlank()).toList());
        } else {
            fav.setTags(List.of());
        }
        if (fav.getAllowedRoles() != null) {
            fav.setAllowedRoles(fav.getAllowedRoles().stream()
                .map(String::trim).filter(r -> !r.isBlank()).map(String::toUpperCase).toList());
        } else {
            fav.setAllowedRoles(List.of());
        }
    }
}
