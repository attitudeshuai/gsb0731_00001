package com.whiteboard.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whiteboard.dto.CursorMessage;
import com.whiteboard.dto.OperationMessage;
import com.whiteboard.dto.UserPresence;
import com.whiteboard.entity.Whiteboard;
import com.whiteboard.exception.ResourceNotFoundException;
import com.whiteboard.repository.SpaceMemberRepository;
import com.whiteboard.repository.WhiteboardRepository;
import com.whiteboard.service.OperationLogService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Controller;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Controller
@RequiredArgsConstructor
@Slf4j
public class WhiteboardWebSocketController {

    private final SimpMessagingTemplate messagingTemplate;
    private final OperationLogService operationLogService;
    private final ObjectMapper objectMapper;
    private final WhiteboardRepository whiteboardRepository;
    private final SpaceMemberRepository spaceMemberRepository;

    private final Map<Long, Map<Long, UserPresence>> presenceMap = new ConcurrentHashMap<>();

    @MessageMapping("/whiteboard/{id}/operation")
    public void handleOperation(@DestinationVariable Long id,
                                @Payload OperationMessage message,
                                SimpMessageHeaderAccessor headerAccessor) {
        Long userId = getUserIdFromSession(headerAccessor);
        String username = getUsernameFromSession(headerAccessor);

        validateMembership(id, userId);

        message.setWhiteboardId(id);
        message.setUserId(userId);
        message.setUsername(username);
        if (message.getTimestamp() == null) {
            message.setTimestamp(Instant.now());
        }

        if ("full-sync-request".equals(message.getType())) {
            log.info("Full-sync-request received for whiteboard {} by user {}", id, userId);
        } else {
            try {
                String opData = resolveOperationData(message);
                operationLogService.recordOperation(id, userId, message.getType(), opData);
            } catch (Exception e) {
                log.error("Failed to record operation", e);
            }
        }

        messagingTemplate.convertAndSend("/topic/whiteboard/" + id, message);
    }

    @MessageMapping("/whiteboard/{id}/cursor")
    public void handleCursor(@DestinationVariable Long id,
                             @Payload CursorMessage message,
                             SimpMessageHeaderAccessor headerAccessor) {
        Long userId = getUserIdFromSession(headerAccessor);
        String username = getUsernameFromSession(headerAccessor);

        validateMembership(id, userId);

        message.setWhiteboardId(id);
        message.setUserId(userId);
        message.setUsername(username);

        messagingTemplate.convertAndSend("/topic/whiteboard/" + id + "/cursor", message);
    }

    @MessageMapping("/whiteboard/{id}/presence")
    public void handlePresence(@DestinationVariable Long id,
                               @Payload UserPresence presence,
                               SimpMessageHeaderAccessor headerAccessor) {
        Long userId = getUserIdFromSession(headerAccessor);
        String username = getUsernameFromSession(headerAccessor);

        validateMembership(id, userId);

        presence.setWhiteboardId(id);
        presence.setUserId(userId);
        presence.setUsername(username);
        presence.setDisplayName(username);
        if (presence.getJoinedAt() == null) {
            presence.setJoinedAt(Instant.now());
        }

        if (headerAccessor.getSessionAttributes() != null) {
            headerAccessor.getSessionAttributes().put("whiteboardId", id);
            headerAccessor.getSessionAttributes().put("userId", userId);
        }

        presenceMap.computeIfAbsent(id, k -> new ConcurrentHashMap<>())
                .put(userId, presence);

        broadcastPresence(id);
    }

    @MessageMapping("/whiteboard/{id}/leave")
    public void handleLeave(@DestinationVariable Long id,
                            @Payload UserPresence presence) {
        removeUser(id, presence.getUserId());
        broadcastPresence(id);
    }

    @EventListener
    public void handleSessionDisconnect(SessionDisconnectEvent event) {
        SimpMessageHeaderAccessor headerAccessor = SimpMessageHeaderAccessor.wrap(event.getMessage());
        Map<String, Object> sessionAttributes = headerAccessor.getSessionAttributes();
        if (sessionAttributes == null) {
            return;
        }
        Object whiteboardIdObj = sessionAttributes.get("whiteboardId");
        Object userIdObj = sessionAttributes.get("userId");
        if (whiteboardIdObj instanceof Long whiteboardId && userIdObj instanceof Long userId) {
            removeUser(whiteboardId, userId);
            broadcastPresence(whiteboardId);
        }
    }

    private void validateMembership(Long whiteboardId, Long userId) {
        Whiteboard wb = whiteboardRepository.findById(whiteboardId)
                .orElseThrow(() -> new ResourceNotFoundException("Whiteboard", whiteboardId));
        if (!spaceMemberRepository.findByUserIdAndSpaceId(userId, wb.getSpaceId()).isPresent()) {
            throw new AccessDeniedException("User is not a member of this whiteboard's space");
        }
    }

    private Long getUserIdFromSession(SimpMessageHeaderAccessor headerAccessor) {
        Map<String, Object> attrs = headerAccessor.getSessionAttributes();
        if (attrs != null && attrs.get("userId") instanceof Long userId) {
            return userId;
        }
        throw new AccessDeniedException("User not authenticated");
    }

    private String getUsernameFromSession(SimpMessageHeaderAccessor headerAccessor) {
        Map<String, Object> attrs = headerAccessor.getSessionAttributes();
        if (attrs != null && attrs.get("username") instanceof String username) {
            return username;
        }
        throw new AccessDeniedException("User not authenticated");
    }

    private void removeUser(Long whiteboardId, Long userId) {
        Map<Long, UserPresence> users = presenceMap.get(whiteboardId);
        if (users != null && userId != null) {
            users.remove(userId);
        }
    }

    private void broadcastPresence(Long whiteboardId) {
        Map<Long, UserPresence> users = presenceMap.get(whiteboardId);
        List<UserPresence> list = users != null ? new ArrayList<>(users.values()) : List.of();
        messagingTemplate.convertAndSend("/topic/whiteboard/" + whiteboardId + "/presence", list);
    }

    private String resolveOperationData(OperationMessage message) {
        if (message.getObjectId() != null) {
            return message.getObjectId();
        }
        if (message.getObject() != null) {
            try {
                return objectMapper.writeValueAsString(message.getObject());
            } catch (JsonProcessingException e) {
                log.warn("Failed to serialize object to JSON", e);
            }
        }
        return null;
    }
}
