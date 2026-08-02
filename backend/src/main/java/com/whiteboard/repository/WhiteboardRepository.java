package com.whiteboard.repository;

import com.whiteboard.entity.Whiteboard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WhiteboardRepository extends JpaRepository<Whiteboard, Long> {
    List<Whiteboard> findBySpaceIdOrderByUpdatedAtDesc(Long spaceId);
}
