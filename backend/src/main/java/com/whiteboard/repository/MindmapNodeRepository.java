package com.whiteboard.repository;

import com.whiteboard.model.MindmapNode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MindmapNodeRepository extends JpaRepository<MindmapNode, Long> {

    List<MindmapNode> findByWhiteboardIdOrderBySortOrderAsc(Long whiteboardId);

    List<MindmapNode> findByWhiteboardId(Long whiteboardId);

    Optional<MindmapNode> findByWhiteboardIdAndNodeUid(Long whiteboardId, String nodeUid);
}
