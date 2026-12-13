package dev.huff.hexaquot.game;

import dev.huff.hexaquot.auth.AppUser;
import jakarta.enterprise.context.ApplicationScoped;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Hexatrap visibility. Public when app.hexatrap.enabled is true; an admin-only preview when only
 * app.hexatrap.preview is true; otherwise disabled: hidden to everyone, admins included, and no
 * case is generated.
 */
@ApplicationScoped
public class HexatrapAccess {
    @ConfigProperty(name = "app.hexatrap.enabled", defaultValue = "false")
    boolean enabled;

    @ConfigProperty(name = "app.hexatrap.preview", defaultValue = "false")
    boolean preview;

    public boolean available(AppUser user) {
        return enabled || (preview && user != null && user.admin() != null);
    }

    public boolean isPublic() {
        return enabled;
    }

    /** True when the game is public or in admin preview: only then are cases generated. */
    public boolean active() {
        return enabled || preview;
    }
}
