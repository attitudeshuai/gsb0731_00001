package com.whiteboard.repository;

import com.whiteboard.entity.MindmapNode;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MindmapNodeRepository extends JpaRepository<MindmapNode, Long> {

    List<MindmapNode> findByWhiteboardId(Long whiteboardId);

    List<MindmapNode> findByParentId(Long parentId);
}
