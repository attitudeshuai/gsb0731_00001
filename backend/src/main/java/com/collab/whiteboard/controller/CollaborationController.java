package com.collab.whiteboard.controller;

import com.collab.whiteboard.dto.RealtimeMessage;
import com.collab.whiteboard.security.AuthUser;
import com.collab.whiteboard.service.PresenceService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.Instant;
import java.util.List;

/**
 * Handles inbound STOMP messages and broadcasts them to whiteboard subscribers.
 *
 * <p>Destinations:
 * <ul>
 *   <li>SEND {@code /app/whiteboard/{id}/cursor} -> broadcast cursor position</li>
 *   <li>SEND {@code /app/whiteboard/{id}/op} -> broadcast an object/mindmap operation</li>
 *   <li>SEND {@code /app/whiteboard/{id}/join} -> announce presence</li>
 *   <li>SEND {@code /app/whiteboard/{id}/leave} -> announce leaving</li>
 *   <li>SUBSCRIBE {@code /topic/whiteboard/{id}} -> receive all of the above</li>
 * </ul>
 *
 * <p>The user identity attached to every broadcast comes from the authenticated
 * STOMP session principal (set by {@code StompAuthChannelInterceptor}), never
 * from the client payload. Connection/subscription/send authorization — including
 * whiteboard membership — is enforced by that interceptor before these handlers run.
 */
@Controller
public class CollaborationController {

    private final SimpMessagingTemplate messagingTemplate;
    private final PresenceService presenceService;

    public CollaborationController(SimpMessagingTemplate messagingTemplate,
                                   PresenceService presenceService) {
        this.messagingTemplate = messagingTemplate;
        this.presenceService = presenceService;
    }

    private String topic(Long whiteboardId) {
        return "/topic/whiteboard/" + whiteboardId;
    }

    @MessageMapping("/whiteboard/{whiteboardId}/cursor")
    public void cursor(@DestinationVariable Long whiteboardId,
                       @Payload RealtimeMessage msg,
                       Principal principal) {
        AuthUser user = resolve(principal);
        broadcast(whiteboardId, withMeta("CURSOR", whiteboardId, user, msg.payload()));
    }

    @MessageMapping("/whiteboard/{whiteboardId}/op")
    public void operation(@DestinationVariable Long whiteboardId,
                          @Payload RealtimeMessage msg,
                          Principal principal) {
        AuthUser user = resolve(principal);
        // Rebroadcast the operation to all other clients for realtime sync.
        String type = msg.type() != null ? msg.type() : "OP";
        broadcast(whiteboardId, withMeta(type, whiteboardId, user, msg.payload()));
    }

    @MessageMapping("/whiteboard/{whiteboardId}/join")
    public void join(@DestinationVariable Long whiteboardId,
                     @Payload RealtimeMessage msg,
                     Principal principal,
                     StompHeaderAccessor accessor) {
        AuthUser user = resolve(principal);
        presenceService.join(whiteboardId, accessor.getSessionId(),
                user.getId(), user.getDisplayName(), user.getAvatarColor());
        broadcast(whiteboardId, withMeta("PRESENCE_JOIN", whiteboardId, user, msg.payload()));
        broadcastUsers(whiteboardId);
    }

    @MessageMapping("/whiteboard/{whiteboardId}/leave")
    public void leave(@DestinationVariable Long whiteboardId,
                      @Payload RealtimeMessage msg,
                      Principal principal,
                      StompHeaderAccessor accessor) {
        AuthUser user = resolve(principal);
        presenceService.leave(whiteboardId, accessor.getSessionId());
        broadcast(whiteboardId, withMeta("PRESENCE_LEAVE", whiteboardId, user, msg.payload()));
        broadcastUsers(whiteboardId);
    }

    private void broadcastUsers(Long whiteboardId) {
        List<PresenceService.Presence> users = presenceService.usersOf(whiteboardId);
        RealtimeMessage usersMsg = new RealtimeMessage("USERS", whiteboardId, null, null, null,
                java.util.Map.of("users", users), Instant.now().toEpochMilli());
        broadcast(whiteboardId, usersMsg);
    }

    private void broadcast(Long whiteboardId, RealtimeMessage msg) {
        messagingTemplate.convertAndSend(topic(whiteboardId), msg);
    }

    /** Builds an outbound message stamped with the authenticated user's identity. */
    private RealtimeMessage withMeta(String type, Long whiteboardId, AuthUser user,
                                     java.util.Map<String, Object> payload) {
        return new RealtimeMessage(type, whiteboardId, user.getId(), user.getDisplayName(),
                user.getAvatarColor(), payload, Instant.now().toEpochMilli());
    }

    private AuthUser resolve(Principal principal) {
        if (principal instanceof UsernamePasswordAuthenticationToken auth
                && auth.getPrincipal() instanceof AuthUser au) {
            return au;
        }
        // The interceptor guarantees an authenticated principal; this is defensive.
        throw new IllegalStateException("Unauthenticated STOMP session");
    }
}
