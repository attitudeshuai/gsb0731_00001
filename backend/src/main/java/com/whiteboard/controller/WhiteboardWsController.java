package com.whiteboard.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whiteboard.dto.CanvasObjectRequest;
import com.whiteboard.dto.CursorMessage;
import com.whiteboard.dto.MindmapNodeRequest;
import com.whiteboard.dto.UpsertResult;
import com.whiteboard.dto.WsOpMessage;
import com.whiteboard.model.User;
import com.whiteboard.model.Whiteboard;
import com.whiteboard.repository.CanvasObjectRepository;
import com.whiteboard.repository.SpaceMemberRepository;
import com.whiteboard.repository.UserRepository;
import com.whiteboard.repository.WhiteboardRepository;
import com.whiteboard.service.CanvasObjectService;
import com.whiteboard.service.MindmapService;
import com.whiteboard.service.OperationService;
import com.whiteboard.service.PresenceRegistry;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 白板实时协作 STOMP 消息处理。
 */
@Controller
public class WhiteboardWsController {

    private final SimpMessagingTemplate messagingTemplate;
    private final CanvasObjectService canvasObjectService;
    private final MindmapService mindmapService;
    private final OperationService operationService;
    private final PresenceRegistry presenceRegistry;
    private final WhiteboardRepository whiteboardRepository;
    private final UserRepository userRepository;
    private final SpaceMemberRepository memberRepository;
    private final CanvasObjectRepository canvasObjectRepository;
    private final ObjectMapper objectMapper;

    public WhiteboardWsController(SimpMessagingTemplate messagingTemplate,
                                  CanvasObjectService canvasObjectService,
                                  MindmapService mindmapService,
                                  OperationService operationService,
                                  PresenceRegistry presenceRegistry,
                                  WhiteboardRepository whiteboardRepository,
                                  UserRepository userRepository,
                                  SpaceMemberRepository memberRepository,
                                  CanvasObjectRepository canvasObjectRepository,
                                  ObjectMapper objectMapper) {
        this.messagingTemplate = messagingTemplate;
        this.canvasObjectService = canvasObjectService;
        this.mindmapService = mindmapService;
        this.operationService = operationService;
        this.presenceRegistry = presenceRegistry;
        this.whiteboardRepository = whiteboardRepository;
        this.userRepository = userRepository;
        this.memberRepository = memberRepository;
        this.canvasObjectRepository = canvasObjectRepository;
        this.objectMapper = objectMapper;
    }

    /**
     * 协作操作：{opType, data}。
     * OBJECT_* 同步落库 canvas_objects；MINDMAP_CHANGED 批量 upsert mindmap_nodes；
     * 全部类型写入 operation_logs 并广播到 /topic/whiteboard.{id}.ops。
     */
    @MessageMapping("/whiteboard/{id}/op")
    public void op(@DestinationVariable("id") Long whiteboardId,
                   @Payload WsOpMessage message,
                   Principal principal) {
        if (principal == null || message.opType() == null) {
            return;
        }
        String username = principal.getName();
        User user = userRepository.findByUsername(username).orElse(null);
        Whiteboard whiteboard = whiteboardRepository.findById(whiteboardId).orElse(null);
        if (user == null || whiteboard == null) {
            return;
        }
        // 非空间成员直接忽略
        if (!memberRepository.existsBySpaceIdAndUserId(whiteboard.getSpace().getId(), user.getId())) {
            return;
        }

        String opType = message.opType();
        JsonNode data = message.data();
        try {
            switch (opType) {
                case "OBJECT_ADDED", "OBJECT_UPDATED" -> {
                    CanvasObjectRequest request = objectMapper.treeToValue(data, CanvasObjectRequest.class);
                    UpsertResult result = canvasObjectService.upsertOne(whiteboard, request);
                    // 广播服务端合并后的权威数据（含版本号与字段接受/拒绝清单）
                    data = buildObjectData(result);
                }
                case "OBJECT_REMOVED" -> {
                    if (data != null && data.hasNonNull("objectUid")) {
                        canvasObjectRepository.deleteByWhiteboardIdAndObjectUid(
                                whiteboardId, data.get("objectUid").asText());
                    }
                }
                case "MINDMAP_CHANGED" -> {
                    if (data != null && data.isArray()) {
                        for (JsonNode node : data) {
                            MindmapNodeRequest request = objectMapper.treeToValue(node, MindmapNodeRequest.class);
                            mindmapService.upsertOne(whiteboard, request);
                        }
                    }
                }
                case "UNDO", "REDO" -> {
                    // 仅记录日志并广播
                }
                default -> {
                    // 未知操作类型仅记录日志并广播
                }
            }
        } catch (Exception e) {
            // 数据格式错误，忽略本次操作
            return;
        }

        // 写操作日志
        operationService.log(whiteboard, user, opType, data == null ? "{}" : data.toString());

        // 广播操作信封
        Map<String, Object> envelope = new LinkedHashMap<>();
        envelope.put("type", "OP");
        envelope.put("opType", opType);
        envelope.put("data", data);
        envelope.put("username", username);
        envelope.put("timestamp", Instant.now().toString());
        messagingTemplate.convertAndSend("/topic/whiteboard." + whiteboardId + ".ops", envelope);
    }

    /** 光标位置广播（不落库） */
    @MessageMapping("/whiteboard/{id}/cursor")
    public void cursor(@DestinationVariable("id") Long whiteboardId,
                       @Payload CursorMessage cursor,
                       Principal principal) {
        if (principal == null) {
            return;
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("username", principal.getName());
        payload.put("x", cursor.x());
        payload.put("y", cursor.y());
        messagingTemplate.convertAndSend("/topic/whiteboard." + whiteboardId + ".cursors", payload);
    }

    /** 加入白板：登记在线状态并广播在线列表 */
    @MessageMapping("/whiteboard/{id}/join")
    public void join(@DestinationVariable("id") Long whiteboardId,
                     SimpMessageHeaderAccessor headerAccessor,
                     Principal principal) {
        if (principal == null || headerAccessor.getSessionId() == null) {
            return;
        }
        List<String> users = presenceRegistry.join(whiteboardId, headerAccessor.getSessionId(), principal.getName());
        broadcastPresence(whiteboardId, users);
    }

    /** 构造对象操作广播数据：{objectUid,type,payload,zIndex,locked,hidden,version,changedFields,droppedFields} */
    private JsonNode buildObjectData(UpsertResult result) {
        var node = objectMapper.createObjectNode();
        var object = result.object();
        node.put("objectUid", object.getObjectUid());
        node.put("type", object.getType());
        try {
            node.set("payload", objectMapper.readTree(object.getPayload()));
        } catch (Exception e) {
            node.set("payload", objectMapper.createObjectNode());
        }
        node.put("zIndex", object.getZIndex());
        node.put("locked", object.getLocked());
        node.put("hidden", object.getHidden());
        node.put("version", object.getVersion());
        node.set("changedFields", objectMapper.valueToTree(result.changedFields()));
        node.set("droppedFields", objectMapper.valueToTree(result.droppedFields()));
        return node;
    }

    /** 广播在线列表到 /topic/whiteboard.{id}.presence */
    public void broadcastPresence(Long whiteboardId, List<String> users) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "PRESENCE");
        payload.put("users", users);
        messagingTemplate.convertAndSend("/topic/whiteboard." + whiteboardId + ".presence", payload);
    }
}
