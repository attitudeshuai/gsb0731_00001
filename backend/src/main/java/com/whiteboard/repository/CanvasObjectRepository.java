package com.whiteboard.repository;

import com.whiteboard.model.CanvasObject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CanvasObjectRepository extends JpaRepository<CanvasObject, Long> {

    // 显式 JPQL：避免派生查询对 "ZIndex"（前两字符均大写）的属性路径解析问题
    @Query("select o from CanvasObject o where o.whiteboard.id = :whiteboardId order by o.zIndex asc")
    List<CanvasObject> findByWhiteboardIdOrderByZIndexAsc(@Param("whiteboardId") Long whiteboardId);

    Optional<CanvasObject> findByWhiteboardIdAndObjectUid(Long whiteboardId, String objectUid);

    void deleteByWhiteboardIdAndObjectUid(Long whiteboardId, String objectUid);
}
