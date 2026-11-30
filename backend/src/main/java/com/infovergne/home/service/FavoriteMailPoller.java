package com.infovergne.home.service;

import com.infovergne.home.model.Favorite;
import jakarta.mail.BodyPart;
import jakarta.mail.Flags;
import jakarta.mail.Folder;
import jakarta.mail.Message;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.Store;
import jakarta.mail.search.FlagTerm;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Properties;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
@Slf4j
public class FavoriteMailPoller {
    private static final Pattern URL_PATTERN = Pattern.compile("https?://[^\\s<>\\\"']+", Pattern.CASE_INSENSITIVE);
    private final FavoriteService favoriteService;
    private final CategoryService categoryService;
    private final boolean enabled;
    private final String host;
    private final int port;
    private final String username;
    private final String password;
    private final String folderName;
    private final String category;
    private final boolean ssl;

    public FavoriteMailPoller(FavoriteService favoriteService,
            CategoryService categoryService,
            @Value("${infovergne.home.favorites-mail.enabled:false}") boolean enabled,
            @Value("${infovergne.home.favorites-mail.host:}") String host,
            @Value("${infovergne.home.favorites-mail.port:993}") int port,
            @Value("${infovergne.home.favorites-mail.username:share-favorite@infovergne.com}") String username,
            @Value("${infovergne.home.favorites-mail.password:}") String password,
            @Value("${infovergne.home.favorites-mail.folder:INBOX}") String folderName,
            @Value("${infovergne.home.favorites-mail.category:}") String category,
            @Value("${spring.mail.properties.mail.imap.ssl.enable:true}") boolean ssl) {
        this.favoriteService = favoriteService;
        this.categoryService = categoryService;
        this.enabled = enabled;
        this.host = host;
        this.port = port;
        this.username = username;
        this.password = password;
        this.folderName = folderName;
        this.category = category;
        this.ssl = ssl;
    }

    @Scheduled(cron = "0 0 * * * *")
    public void pollUnreadMessages() {
        if (!enabled) return;
        if (host.isBlank() || password.isBlank()) {
            log.warn("Favorite email polling is enabled but IMAP host or password is missing");
            return;
        }

        Store store = null;
        Folder folder = null;
        try {
            Properties properties = new Properties();
            properties.setProperty("mail.store.protocol", ssl ? "imaps" : "imap");
            properties.setProperty("mail." + (ssl ? "imaps" : "imap") + ".port", Integer.toString(port));
            Session session = Session.getInstance(properties);
            store = session.getStore(ssl ? "imaps" : "imap");
            store.connect(host, port, username, password);
            folder = store.getFolder(folderName);
            folder.open(Folder.READ_WRITE);

            for (Message message : folder.search(new FlagTerm(new Flags(Flags.Flag.SEEN), false))) {
                try {
                    List<String> links = extractLinks(message);
                    if (links.isEmpty()) {
                        log.info("Ignoring unread email {} because it contains no http(s) link", message.getMessageNumber());
                        continue;
                    }
                    String subject = message.getSubject() == null ? "" : message.getSubject().trim();
                    var received = message.getReceivedDate();
                    for (String link : links) {
                        Favorite favorite = toFavorite(subject, link);
                        favorite.setSharedAt(received == null ? java.time.Instant.now() : received.toInstant());
                        favoriteService.importPublic(favorite);
                    }
                    // Mark as read only after all links in the message have been handled.
                    message.setFlag(Flags.Flag.SEEN, true);
                } catch (Exception e) {
                    log.warn("Unable to import favorite from email message {}", message.getMessageNumber(), e);
                }
            }
        } catch (Exception e) {
            log.error("Unable to poll the favorite sharing mailbox", e);
        } finally {
            try { if (folder != null && folder.isOpen()) folder.close(false); } catch (Exception ignored) { }
            try { if (store != null && store.isConnected()) store.close(); } catch (Exception ignored) { }
        }
    }

    Favorite toFavorite(String subject, String href) {
        Favorite favorite = new Favorite();
        favorite.setHref(href);
        favorite.setLabel(subject.isBlank() ? hostLabel(href) : subject);
        favorite.setDescription("");
        String configuredCategory = category == null ? "" : category.trim();
        if (!configuredCategory.isBlank()) configuredCategory = categoryService.ensureExists(configuredCategory);
        favorite.setCategory(configuredCategory.isBlank() ? hostLabel(href) : configuredCategory);
        favorite.setTags(automaticTags(subject, href));
        favorite.setImageUrl("");
        favorite.setAllowedRoles(List.of());
        return favorite;
    }

    private List<String> automaticTags(String subject, String href) {
        LinkedHashSet<String> tags = new LinkedHashSet<>();
        tags.add(hostLabel(href));
        return new ArrayList<>(tags);
    }

    private String hostLabel(String href) {
        try {
            String host = URI.create(href).getHost();
            if (host == null) return "liens";
            if (host.startsWith("www.")) host = host.substring(4);
            return host.toLowerCase();
        } catch (Exception e) {
            return "liens";
        }
    }

    private List<String> extractLinks(Message message) throws Exception {
        LinkedHashSet<String> links = new LinkedHashSet<>();
        collectLinks(message.getContent(), links);
        return new ArrayList<>(links);
    }

    private void collectLinks(Object content, LinkedHashSet<String> links) throws Exception {
        if (content instanceof String text) {
            Matcher matcher = URL_PATTERN.matcher(text);
            while (matcher.find()) {
                String url = matcher.group().replaceAll("[.,;:!?)]}]+$", "");
                try {
                    URI uri = URI.create(url);
                    if (uri.getHost() != null) links.add(url);
                } catch (IllegalArgumentException ignored) { }
            }
        } else if (content instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                BodyPart part = multipart.getBodyPart(i);
                collectLinks(part.getContent(), links);
            }
        }
    }
}
