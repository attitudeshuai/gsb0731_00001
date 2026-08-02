package com.collab.whiteboard.repository;

import com.collab.whiteboard.entity.MindmapNode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MindmapNodeRepository extends JpaRepository<MindmapNode, Long> {
    List<MindmapNode> findByWhiteboardIdOrderByOrderIndexAsc(Long whiteboardId);
    Optional<MindmapNode> findByWhiteboardIdAndNodeUid(Long whiteboardId, String nodeUid);
    List<MindmapNode> findByWhiteboardIdAndParentUid(Long whiteboardId, String parentUid);
    void deleteByWhiteboardIdAndNodeUid(Long whiteboardId, String nodeUid);
}
