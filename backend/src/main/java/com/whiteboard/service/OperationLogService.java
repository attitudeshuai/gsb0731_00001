package com.whiteboard.service;

import com.whiteboard.dto.OperationLogResponse;
import com.whiteboard.entity.OperationLog;
import com.whiteboard.entity.User;
import com.whiteboard.repository.OperationLogRepository;
import com.whiteboard.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class OperationLogService {

    private final OperationLogRepository operationLogRepository;
    private final UserRepository userRepository;

    @Transactional
    public OperationLog recordOperation(Long whiteboardId, Long userId,
                                        String operationType, String operationData) {
        OperationLog log = OperationLog.builder()
                .whiteboardId(whiteboardId)
                .userId(userId)
                .operationType(operationType)
                .operationData(operationData)
                .timestamp(Instant.now())
                .build();
        return operationLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public List<OperationLog> getOperationHistory(Long whiteboardId) {
        return operationLogRepository.findByWhiteboardIdOrderByTimestampDesc(whiteboardId);
    }

    @Transactional(readOnly = true)
    public List<OperationLogResponse> getOperationHistoryWithUsername(Long whiteboardId) {
        List<OperationLog> logs = operationLogRepository.findByWhiteboardIdOrderByTimestampDesc(whiteboardId);
        List<OperationLogResponse> result = new ArrayList<>();
        for (OperationLog log : logs) {
            String username = userRepository.findById(log.getUserId())
                    .map(User::getUsername)
                    .orElse(null);
            result.add(OperationLogResponse.builder()
                    .id(log.getId())
                    .whiteboardId(log.getWhiteboardId())
                    .userId(log.getUserId())
                    .username(username)
                    .action(log.getOperationType())
                    .details(log.getOperationData())
                    .timestamp(log.getTimestamp())
                    .build());
        }
        return result;
    }
}
