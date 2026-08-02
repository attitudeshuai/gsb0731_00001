package com.whiteboard.repository;

import com.whiteboard.entity.SpaceMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SpaceMemberRepository extends JpaRepository<SpaceMember, Long> {

    List<SpaceMember> findBySpaceId(Long spaceId);

    Optional<SpaceMember> findByUserIdAndSpaceId(Long userId, Long spaceId);

    void deleteBySpaceIdAndUserId(Long spaceId, Long userId);

    long countBySpaceId(Long spaceId);
}
