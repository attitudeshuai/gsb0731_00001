package com.whiteboard.repository;

import com.whiteboard.entity.OperationLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OperationLogRepository extends JpaRepository<OperationLog, Long> {
    List<OperationLog> findByWhiteboardIdOrderByVersionDesc(Long whiteboardId, Pageable pageable);
    long countByWhiteboardId(Long whiteboardId);
}
