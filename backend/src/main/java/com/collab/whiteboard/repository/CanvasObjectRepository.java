package com.collab.whiteboard.repository;

import com.collab.whiteboard.entity.CanvasObject;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CanvasObjectRepository extends JpaRepository<CanvasObject, Long> {
    List<CanvasObject> findByWhiteboardIdOrderByLayerIndexAsc(Long whiteboardId);
    Optional<CanvasObject> findByWhiteboardIdAndObjectUid(Long whiteboardId, String objectUid);
    void deleteByWhiteboardIdAndObjectUid(Long whiteboardId, String objectUid);
}
