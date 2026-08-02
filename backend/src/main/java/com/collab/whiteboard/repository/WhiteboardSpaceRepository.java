package com.collab.whiteboard.repository;

import com.collab.whiteboard.entity.WhiteboardSpace;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WhiteboardSpaceRepository extends JpaRepository<WhiteboardSpace, Long> {
    List<WhiteboardSpace> findByNameContainingIgnoreCase(String name);
}
