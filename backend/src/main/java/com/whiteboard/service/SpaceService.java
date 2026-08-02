package com.whiteboard.service;

import com.whiteboard.dto.AddMemberRequest;
import com.whiteboard.dto.SpaceMemberResponse;
import com.whiteboard.dto.SpaceRequest;
import com.whiteboard.dto.SpaceResponse;
import com.whiteboard.entity.SpaceMember;
import com.whiteboard.entity.User;
import com.whiteboard.entity.WhiteboardSpace;
import com.whiteboard.exception.ResourceNotFoundException;
import com.whiteboard.exception.ValidationException;
import com.whiteboard.repository.SpaceMemberRepository;
import com.whiteboard.repository.UserRepository;
import com.whiteboard.repository.WhiteboardSpaceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class SpaceService {

    private final WhiteboardSpaceRepository spaceRepository;
    private final SpaceMemberRepository memberRepository;
    private final UserRepository userRepository;

    @Transactional
    public SpaceResponse createSpace(SpaceRequest request, Long ownerId) {
        WhiteboardSpace space = WhiteboardSpace.builder()
                .name(request.getName())
                .description(request.getDescription())
                .ownerId(ownerId)
                .build();
        space = spaceRepository.save(space);

        SpaceMember ownerMember = SpaceMember.builder()
                .spaceId(space.getId())
                .userId(ownerId)
                .role(SpaceMember.Role.OWNER)
                .build();
        memberRepository.save(ownerMember);

        return toResponse(space, 1L);
    }

    @Transactional(readOnly = true)
    public List<SpaceResponse> getSpacesForUser(Long userId) {
        List<WhiteboardSpace> owned = spaceRepository.findByOwnerId(userId);
        List<WhiteboardSpace> memberOf = spaceRepository.findByMembersUserId(userId);

        Set<Long> seen = new HashSet<>();
        List<SpaceResponse> result = new ArrayList<>();

        for (WhiteboardSpace space : owned) {
            if (seen.add(space.getId())) {
                result.add(toResponse(space, memberRepository.countBySpaceId(space.getId())));
            }
        }
        for (WhiteboardSpace space : memberOf) {
            if (seen.add(space.getId())) {
                result.add(toResponse(space, memberRepository.countBySpaceId(space.getId())));
            }
        }
        return result;
    }

    @Transactional(readOnly = true)
    public WhiteboardSpace getSpaceById(Long id) {
        return spaceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Space", id));
    }

    @Transactional(readOnly = true)
    public SpaceResponse getSpaceResponseById(Long id) {
        WhiteboardSpace space = getSpaceById(id);
        return toResponse(space, memberRepository.countBySpaceId(id));
    }

    @Transactional
    public SpaceResponse updateSpace(Long id, SpaceRequest request, Long userId) {
        WhiteboardSpace space = getSpaceById(id);
        if (!space.getOwnerId().equals(userId)) {
            throw new ValidationException("Only the owner can update this space");
        }
        space.setName(request.getName());
        space.setDescription(request.getDescription());
        space = spaceRepository.save(space);
        return toResponse(space, memberRepository.countBySpaceId(id));
    }

    @Transactional
    public void deleteSpace(Long id, Long userId) {
        WhiteboardSpace space = getSpaceById(id);
        if (!space.getOwnerId().equals(userId)) {
            throw new ValidationException("Only the owner can delete this space");
        }
        spaceRepository.delete(space);
    }

    @Transactional
    public SpaceMemberResponse addMember(Long spaceId, AddMemberRequest request) {
        getSpaceById(spaceId);
        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("User not found with username: " + request.getUsername()));

        if (memberRepository.findByUserIdAndSpaceId(user.getId(), spaceId).isPresent()) {
            throw new ValidationException("User is already a member of this space");
        }

        SpaceMember member = SpaceMember.builder()
                .spaceId(spaceId)
                .userId(user.getId())
                .role(request.getRole())
                .build();
        member = memberRepository.save(member);
        return toMemberResponse(member, user);
    }

    @Transactional
    public void removeMember(Long spaceId, Long userId) {
        getSpaceById(spaceId);
        memberRepository.findByUserIdAndSpaceId(userId, spaceId)
                .orElseThrow(() -> new ResourceNotFoundException("Membership not found"));
        memberRepository.deleteBySpaceIdAndUserId(spaceId, userId);
    }

    @Transactional(readOnly = true)
    public List<SpaceMemberResponse> getSpaceMembers(Long spaceId) {
        getSpaceById(spaceId);
        List<SpaceMember> members = memberRepository.findBySpaceId(spaceId);
        List<SpaceMemberResponse> result = new ArrayList<>();
        for (SpaceMember member : members) {
            User user = userRepository.findById(member.getUserId()).orElse(null);
            result.add(toMemberResponse(member, user));
        }
        return result;
    }

    public boolean isMember(Long spaceId, Long userId) {
        return memberRepository.findByUserIdAndSpaceId(userId, spaceId).isPresent();
    }

    private SpaceResponse toResponse(WhiteboardSpace space, Long memberCount) {
        String ownerName = userRepository.findById(space.getOwnerId())
                .map(User::getDisplayName)
                .orElse("Unknown");

        return SpaceResponse.builder()
                .id(space.getId())
                .name(space.getName())
                .description(space.getDescription())
                .ownerId(space.getOwnerId())
                .ownerName(ownerName)
                .createdAt(space.getCreatedAt())
                .memberCount(memberCount)
                .build();
    }

    private SpaceMemberResponse toMemberResponse(SpaceMember member, User user) {
        return SpaceMemberResponse.builder()
                .id(member.getId())
                .spaceId(member.getSpaceId())
                .userId(member.getUserId())
                .username(user != null ? user.getUsername() : null)
                .email(user != null ? user.getEmail() : null)
                .displayName(user != null ? user.getDisplayName() : null)
                .role(member.getRole() != null ? member.getRole().name().toLowerCase() : null)
                .joinedAt(member.getJoinedAt())
                .build();
    }
}
