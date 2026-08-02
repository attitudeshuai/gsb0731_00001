package com.collab.whiteboard.config;

import com.collab.whiteboard.dto.RealtimeMessage;
import com.collab.whiteboard.service.PresenceService;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Cleans up presence when a STOMP session disconnects and notifies the room.
 */
@Component
public class WebSocketEventListener {

    private final PresenceService presenceService;
    private final SimpMessagingTemplate messagingTemplate;

    public WebSocketEventListener(PresenceService presenceService,
                                  SimpMessagingTemplate messagingTemplate) {
        this.presenceService = presenceService;
        this.messagingTemplate = messagingTemplate;
    }

    @EventListener
    public void onDisconnect(SessionDisconnectEvent event) {
        String sessionId = event.getSessionId();
        Long whiteboardId = presenceService.onDisconnect(sessionId);
        if (whiteboardId != null) {
            List<PresenceService.Presence> users = presenceService.usersOf(whiteboardId);
            RealtimeMessage msg = new RealtimeMessage("USERS", whiteboardId, null, null, null,
                    Map.of("users", users), Instant.now().toEpochMilli());
            messagingTemplate.convertAndSend("/topic/whiteboard/" + whiteboardId, msg);
        }
    }
}
