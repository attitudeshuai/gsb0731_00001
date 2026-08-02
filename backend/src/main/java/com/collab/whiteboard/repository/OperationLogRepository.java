package com.collab.whiteboard.repository;

import com.collab.whiteboard.entity.OperationLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface OperationLogRepository extends JpaRepository<OperationLog, Long> {
    List<OperationLog> findByWhiteboardIdOrderBySeqAsc(Long whiteboardId);

    @Query("select coalesce(max(o.seq), 0) from OperationLog o where o.whiteboardId = :wbId")
    long findMaxSeq(@Param("wbId") Long whiteboardId);
}
