package com.whiteboard.repository;

import com.whiteboard.model.SpaceMember;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SpaceMemberRepository extends JpaRepository<SpaceMember, Long> {

    boolean existsBySpaceIdAndUserId(Long spaceId, Long userId);

    Optional<SpaceMember> findBySpaceIdAndUserId(Long spaceId, Long userId);

    List<SpaceMember> findBySpaceId(Long spaceId);
}
