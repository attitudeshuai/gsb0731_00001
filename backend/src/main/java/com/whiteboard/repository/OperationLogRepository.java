package com.whiteboard.repository;

import com.whiteboard.entity.OperationLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OperationLogRepository extends JpaRepository<OperationLog, Long> {

    List<OperationLog> findByWhiteboardIdOrderByTimestampDesc(Long whiteboardId);
}
