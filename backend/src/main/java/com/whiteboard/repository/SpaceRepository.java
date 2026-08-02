package com.whiteboard.repository;

import com.whiteboard.entity.WhiteboardSpace;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface SpaceRepository extends JpaRepository<WhiteboardSpace, Long> {

    @Query("select s from WhiteboardSpace s where s.ownerId = :userId " +
            "or s.id in (select m.spaceId from SpaceMember m where m.userId = :userId) " +
            "order by s.updatedAt desc")
    List<WhiteboardSpace> findSpacesForUser(@Param("userId") Long userId);

    @Query("select s from WhiteboardSpace s where (s.ownerId = :userId " +
            "or s.id in (select m.spaceId from SpaceMember m where m.userId = :userId)) " +
            "and lower(s.name) like lower(concat('%', :keyword, '%')) order by s.updatedAt desc")
    List<WhiteboardSpace> searchSpacesForUser(@Param("userId") Long userId, @Param("keyword") String keyword);
}
