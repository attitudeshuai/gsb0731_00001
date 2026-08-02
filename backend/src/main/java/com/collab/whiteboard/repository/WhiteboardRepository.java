package com.collab.whiteboard.repository;

import com.collab.whiteboard.entity.Whiteboard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WhiteboardRepository extends JpaRepository<Whiteboard, Long> {
    List<Whiteboard> findBySpaceId(Long spaceId);
}
