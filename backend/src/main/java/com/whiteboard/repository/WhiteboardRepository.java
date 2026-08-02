package com.whiteboard.repository;

import com.whiteboard.entity.Whiteboard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WhiteboardRepository extends JpaRepository<Whiteboard, Long> {

    List<Whiteboard> findBySpaceId(Long spaceId);
}
