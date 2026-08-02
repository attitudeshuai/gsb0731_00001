package com.whiteboard.repository;

import com.whiteboard.entity.MindmapNode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MindmapNodeRepository extends JpaRepository<MindmapNode, Long> {
    List<MindmapNode> findByWhiteboardIdOrderBySortOrderAsc(Long whiteboardId);
    Optional<MindmapNode> findByWhiteboardIdAndNodeId(Long whiteboardId, String nodeId);
    List<MindmapNode> findByWhiteboardIdAndParentId(Long whiteboardId, String parentId);
    void deleteByWhiteboardIdAndNodeId(Long whiteboardId, String nodeId);
}
