package com.collab.whiteboard.config;

import com.collab.whiteboard.entity.User;
import com.collab.whiteboard.repository.UserRepository;
import com.collab.whiteboard.security.AuthUser;
import com.collab.whiteboard.security.JwtService;
import com.collab.whiteboard.service.WhiteboardService;
import io.jsonwebtoken.Claims;
import org.springframework.lang.NonNull;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Secures the STOMP channel:
 * <ul>
 *   <li><b>CONNECT</b> — validates the JWT passed in the {@code Authorization}
 *       STOMP header, resolves the user, and binds an {@link AuthUser} principal
 *       to the session. Connections without a valid token are rejected.</li>
 *   <li><b>SUBSCRIBE / SEND</b> — for whiteboard destinations, verifies the
 *       authenticated user is a member of the space owning that whiteboard,
 *       so nobody can join or push into a room they don't belong to.</li>
 *   <li><b>SEND to {@code /app/whiteboard/{id}/op}</b> — additionally requires
 *       write privileges (not a VIEWER). Cursor/presence frames remain allowed
 *       for any member, but mutating operation frames from a VIEWER are rejected
 *       at the broker before they can be stamped and broadcast to other clients.</li>
 * </ul>
 *
 * <p>Because identity is bound server-side here, downstream controllers derive
 * the user from the session principal and never trust client-supplied ids.
 */
@Component
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    // Matches /topic/whiteboard/{id} and /app/whiteboard/{id}/...
    private static final Pattern WB_DESTINATION =
            Pattern.compile("^/(?:topic|app)/whiteboard/(\\d+)(?:/(.*))?$");

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final WhiteboardService whiteboardService;

    public StompAuthChannelInterceptor(JwtService jwtService,
                                       UserRepository userRepository,
                                       WhiteboardService whiteboardService) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.whiteboardService = whiteboardService;
    }

    @Override
    public Message<?> preSend(@NonNull Message<?> message, @NonNull MessageChannel channel) {
        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();
        switch (command) {
            case CONNECT -> authenticate(accessor);
            case SUBSCRIBE, SEND -> authorizeDestination(accessor);
            default -> { /* other frames pass through */ }
        }
        return message;
    }

    private void authenticate(StompHeaderAccessor accessor) {
        String token = firstNativeHeader(accessor, "Authorization");
        if (token != null && token.startsWith("Bearer ")) {
            token = token.substring(7);
        }
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("Missing JWT on STOMP CONNECT");
        }
        final Claims claims;
        try {
            claims = jwtService.parse(token);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Invalid JWT on STOMP CONNECT");
        }
        Long userId = Long.valueOf(claims.getSubject());
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown user on STOMP CONNECT"));

        AuthUser principal = new AuthUser(user.getId(), user.getUsername(),
                user.getDisplayName(), user.getAvatarColor());
        UsernamePasswordAuthenticationToken auth =
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
        accessor.setUser(auth);
    }

    private void authorizeDestination(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null) {
            return;
        }
        Matcher m = WB_DESTINATION.matcher(destination);
        if (!m.matches()) {
            // Non-whiteboard destinations are not gated here.
            return;
        }
        Long whiteboardId = Long.valueOf(m.group(1));
        String action = m.group(2); // trailing segment for /app frames, null/"" for /topic subscribe
        AuthUser principal = currentPrincipal(accessor);
        if (principal == null) {
            throw new IllegalArgumentException("Unauthenticated STOMP frame");
        }

        // Membership is the baseline requirement for any whiteboard destination:
        // subscribing to the topic, cursor movement, and join/leave presence.
        if (!whiteboardService.canAccessWhiteboard(principal.getId(), whiteboardId)) {
            throw new IllegalArgumentException(
                    "User " + principal.getId() + " is not a member of whiteboard " + whiteboardId);
        }

        // Mutating operation frames must additionally hold write privileges, so a
        // VIEWER cannot broadcast canvas/mindmap changes to other clients even by
        // sending frames directly (bypassing the frontend).
        if (isOperationAction(action)
                && !whiteboardService.canWriteWhiteboard(principal.getId(), whiteboardId)) {
            throw new IllegalArgumentException(
                    "User " + principal.getId() + " has no write access to whiteboard " + whiteboardId);
        }
    }

    /** True when the destination action is the mutating operation channel ({@code .../op}). */
    private boolean isOperationAction(String action) {
        return "op".equals(action);
    }

    private AuthUser currentPrincipal(StompHeaderAccessor accessor) {
        if (accessor.getUser() instanceof UsernamePasswordAuthenticationToken auth
                && auth.getPrincipal() instanceof AuthUser au) {
            return au;
        }
        return null;
    }

    private String firstNativeHeader(StompHeaderAccessor accessor, String name) {
        var values = accessor.getNativeHeader(name);
        return (values != null && !values.isEmpty()) ? values.get(0) : null;
    }
}
