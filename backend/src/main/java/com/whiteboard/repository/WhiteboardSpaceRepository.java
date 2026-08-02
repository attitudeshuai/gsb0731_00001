package com.whiteboard.repository;

import com.whiteboard.entity.WhiteboardSpace;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WhiteboardSpaceRepository extends JpaRepository<WhiteboardSpace, Long> {

    List<WhiteboardSpace> findByOwnerId(Long ownerId);

    @Query("SELECT s FROM WhiteboardSpace s JOIN SpaceMember m ON s.id = m.spaceId WHERE m.userId = :userId")
    List<WhiteboardSpace> findByMembersUserId(@Param("userId") Long userId);
}
