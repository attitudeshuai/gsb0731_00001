package com.whiteboard.repository;

import com.whiteboard.entity.CanvasObject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CanvasObjectRepository extends JpaRepository<CanvasObject, Long> {

    @Query("select c from CanvasObject c where c.whiteboardId = :whiteboardId order by c.zIndex asc")
    List<CanvasObject> findByWhiteboardIdOrdered(@Param("whiteboardId") Long whiteboardId);

    Optional<CanvasObject> findByWhiteboardIdAndObjectId(Long whiteboardId, String objectId);

    void deleteByWhiteboardIdAndObjectId(Long whiteboardId, String objectId);
}
