package com.whiteboard.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whiteboard.dto.OperationLogDto;
import com.whiteboard.model.OperationLog;
import com.whiteboard.model.User;
import com.whiteboard.model.Whiteboard;
import com.whiteboard.repository.OperationLogRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class OperationService {

    private final OperationLogRepository operationLogRepository;
    private final AccessService accessService;
    private final ObjectMapper objectMapper;

    public OperationService(OperationLogRepository operationLogRepository,
                            AccessService accessService,
                            ObjectMapper objectMapper) {
        this.operationLogRepository = operationLogRepository;
        this.accessService = accessService;
        this.objectMapper = objectMapper;
    }

    /** 操作日志按时间倒序，limit 默认 100 */
    @Transactional(readOnly = true)
    public List<OperationLogDto> list(Long whiteboardId, Integer limit) {
        User current = accessService.currentUser();
        accessService.requireWhiteboardMember(whiteboardId, current.getId());
        int size = (limit == null || limit <= 0) ? 100 : limit;
        return operationLogRepository
                .findByWhiteboardIdOrderByCreatedAtDesc(whiteboardId, PageRequest.of(0, size))
                .stream()
                .map(this::toDto)
                .toList();
    }

    /** 写入操作日志（WebSocket 操作落库） */
    @Transactional
    public void log(Whiteboard whiteboard, User user, String opType, String payloadJson) {
        OperationLog log = new OperationLog();
        log.setWhiteboard(whiteboard);
        log.setUser(user);
        log.setOpType(opType);
        log.setPayload(payloadJson == null ? "{}" : payloadJson);
        operationLogRepository.save(log);
    }

    private JsonNode parseJson(String json) {
        try {
            return json == null ? null : objectMapper.readTree(json);
        } catch (Exception e) {
            return null;
        }
    }

    private OperationLogDto toDto(OperationLog log) {
        return new OperationLogDto(log.getId(), log.getOpType(), parseJson(log.getPayload()),
                log.getUser().getUsername(), log.getCreatedAt());
    }
}
