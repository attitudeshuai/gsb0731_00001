package com.whiteboard.websocket;

import com.whiteboard.dto.CollabDtos;
import com.whiteboard.entity.User;
import com.whiteboard.service.AuthService;
import com.whiteboard.service.WhiteboardService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.Instant;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

@Controller
public class CollabController {

    private final SimpMessagingTemplate messaging;
    private final PresenceRegistry presence;
    private final AuthService authService;
    private final WhiteboardService whiteboardService;

    public CollabController(SimpMessagingTemplate messaging,
                            PresenceRegistry presence,
                            AuthService authService,
                            WhiteboardService whiteboardService) {
        this.messaging = messaging;
        this.presence = presence;
        this.authService = authService;
        this.whiteboardService = whiteboardService;
    }

    @MessageMapping("/board/{boardId}/cursor")
    public void cursor(@DestinationVariable Long boardId,
                       @Payload CollabDtos.CursorMessage msg,
                       SimpMessageHeaderAccessor accessor) {
        Long userId = resolveUserId(accessor);
        if (userId == null) return;
        User user = authService.getById(userId);
        CollabDtos.CursorMessage out = new CollabDtos.CursorMessage(
                userId, user.getUsername(), user.getAvatarColor(), msg.x(), msg.y(), boardId);
        messaging.convertAndSend("/topic/board." + boardId + ".cursor", out);
    }

    @MessageMapping("/board/{boardId}/operation")
    public void operation(@DestinationVariable Long boardId,
                          @Payload CollabDtos.OperationMessage msg,
                          SimpMessageHeaderAccessor accessor) {
        Long userId = resolveUserId(accessor);
        if (userId == null) return;
        User user = authService.getById(userId);
        try {
            whiteboardService.applyRemoteOperation(userId, boardId, msg.opType(),
                    msg.objectId(), msg.payload());
        } catch (Exception ignored) {
            // Persistence failures must not block real-time broadcasting
        }
        CollabDtos.OperationMessage out = new CollabDtos.OperationMessage(
                msg.opType(), msg.objectId(), msg.payload(),
                msg.version(), userId, user.getUsername(), Instant.now());
        messaging.convertAndSend("/topic/board." + boardId + ".operation", out);
    }

    @MessageMapping("/board/{boardId}/join")
    public void join(@DestinationVariable Long boardId, SimpMessageHeaderAccessor accessor) {
        Long userId = resolveUserId(accessor);
        if (userId == null) return;
        User user = authService.getById(userId);
        presence.join(boardId, userId);

        messaging.convertAndSend("/topic/board." + boardId + ".presence",
                new CollabDtos.PresenceMessage(userId, user.getUsername(),
                        user.getAvatarColor(), "online"));

        Set<Map<String, Object>> roster = new HashSet<>();
        for (Long uid : presence.getUsers(boardId)) {
            User u = authService.getById(uid);
            roster.add(Map.of(
                    "userId", u.getId(),
                    "username", u.getUsername(),
                    "color", u.getAvatarColor()));
        }
        messaging.convertAndSend("/topic/board." + boardId + ".roster", roster);
    }

    @MessageMapping("/board/{boardId}/leave")
    public void leave(@DestinationVariable Long boardId, SimpMessageHeaderAccessor accessor) {
        Long userId = resolveUserId(accessor);
        if (userId == null) return;
        User user = authService.getById(userId);
        presence.leave(boardId, userId);
        messaging.convertAndSend("/topic/board." + boardId + ".presence",
                new CollabDtos.PresenceMessage(userId, user.getUsername(),
                        user.getAvatarColor(), "offline"));
    }

    private Long resolveUserId(SimpMessageHeaderAccessor accessor) {
        Principal principal = accessor.getUser();
        if (principal != null && principal.getName() != null) {
            try {
                return Long.valueOf(principal.getName());
            } catch (NumberFormatException ignored) {
                // fall through
            }
        }
        Map<String, Object> sessionAttrs = accessor.getSessionAttributes();
        if (sessionAttrs != null) {
            Object id = sessionAttrs.get("userId");
            if (id instanceof Long l) return l;
        }
        return null;
    }
}
