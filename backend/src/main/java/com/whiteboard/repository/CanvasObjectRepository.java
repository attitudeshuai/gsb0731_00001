package com.whiteboard.repository;

import com.whiteboard.entity.CanvasObject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CanvasObjectRepository extends JpaRepository<CanvasObject, Long> {

    @Query("SELECT c FROM CanvasObject c WHERE c.whiteboardId = :whiteboardId ORDER BY c.zIndex ASC")
    List<CanvasObject> findByWhiteboardIdOrdered(@Param("whiteboardId") Long whiteboardId);

    void deleteByWhiteboardId(Long whiteboardId);
}
