package com.collab.whiteboard.security;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

import java.util.List;

/**
 * Lightweight authenticated principal holding the user id and profile fields
 * needed for realtime presence. Populated from a verified JWT / DB lookup so
 * downstream code never has to trust client-supplied identity.
 */
public class AuthUser extends User {

    private final Long id;
    private final String displayName;
    private final String avatarColor;

    public AuthUser(Long id, String username) {
        this(id, username, username, "#868E96");
    }

    public AuthUser(Long id, String username, String displayName, String avatarColor) {
        super(username, "", List.of(new SimpleGrantedAuthority("ROLE_USER")));
        this.id = id;
        this.displayName = displayName;
        this.avatarColor = avatarColor;
    }

    public Long getId() {
        return id;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getAvatarColor() {
        return avatarColor;
    }
}
