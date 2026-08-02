package com.whiteboard.service;

import com.whiteboard.dto.SpaceDtos;
import com.whiteboard.entity.SpaceMember;
import com.whiteboard.entity.User;
import com.whiteboard.entity.WhiteboardSpace;
import com.whiteboard.exception.ForbiddenException;
import com.whiteboard.exception.ResourceNotFoundException;
import com.whiteboard.repository.SpaceMemberRepository;
import com.whiteboard.repository.SpaceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
public class SpaceService {

    private final SpaceRepository spaceRepository;
    private final SpaceMemberRepository memberRepository;
    private final AuthService authService;

    public SpaceService(SpaceRepository spaceRepository,
                        SpaceMemberRepository memberRepository,
                        AuthService authService) {
        this.spaceRepository = spaceRepository;
        this.memberRepository = memberRepository;
        this.authService = authService;
    }

    @Transactional
    public SpaceDtos.SpaceDto createSpace(Long userId, SpaceDtos.CreateSpaceRequest req) {
        WhiteboardSpace space = WhiteboardSpace.builder()
                .name(req.name())
                .description(req.description())
                .ownerId(userId)
                .build();
        space = spaceRepository.save(space);
        SpaceMember owner = SpaceMember.builder()
                .spaceId(space.getId())
                .userId(userId)
                .role("owner")
                .build();
        memberRepository.save(owner);
        return toDto(space);
    }

    @Transactional(readOnly = true)
    public List<SpaceDtos.SpaceDto> listSpaces(Long userId, String keyword) {
        List<WhiteboardSpace> spaces = (keyword == null || keyword.isBlank())
                ? spaceRepository.findSpacesForUser(userId)
                : spaceRepository.searchSpacesForUser(userId, keyword.trim());
        List<SpaceDtos.SpaceDto> result = new ArrayList<>();
        for (WhiteboardSpace s : spaces) {
            result.add(toDto(s));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public SpaceDtos.SpaceDetailDto getSpace(Long userId, Long spaceId) {
        WhiteboardSpace space = getOwnedOrMemberSpace(userId, spaceId);
        List<SpaceDtos.MemberDto> members = new ArrayList<>();
        for (SpaceMember m : memberRepository.findBySpaceId(spaceId)) {
            User u = authService.getById(m.getUserId());
            members.add(new SpaceDtos.MemberDto(
                    m.getId(), u.getId(), u.getUsername(), u.getDisplayName(),
                    u.getAvatarColor(), m.getRole(), m.getCreatedAt()));
        }
        return new SpaceDtos.SpaceDetailDto(toDto(space), members);
    }

    @Transactional
    public SpaceDtos.SpaceDto updateSpace(Long userId, Long spaceId, SpaceDtos.UpdateSpaceRequest req) {
        WhiteboardSpace space = getSpaceEntity(spaceId);
        if (!space.getOwnerId().equals(userId)) {
            throw new ForbiddenException("Only the owner can update this space");
        }
        if (req.name() != null) space.setName(req.name());
        if (req.description() != null) space.setDescription(req.description());
        return toDto(spaceRepository.save(space));
    }

    @Transactional
    public void deleteSpace(Long userId, Long spaceId) {
        WhiteboardSpace space = getSpaceEntity(spaceId);
        if (!space.getOwnerId().equals(userId)) {
            throw new ForbiddenException("Only the owner can delete this space");
        }
        spaceRepository.delete(space);
    }

    @Transactional
    public SpaceDtos.MemberDto inviteMember(Long userId, Long spaceId, SpaceDtos.InviteMemberRequest req) {
        WhiteboardSpace space = getSpaceEntity(spaceId);
        if (!space.getOwnerId().equals(userId)) {
            throw new ForbiddenException("Only the owner can invite members");
        }
        User invitee = authService.findByUsernameOrEmail(req.usernameOrEmail());
        if (memberRepository.existsBySpaceIdAndUserId(spaceId, invitee.getId())) {
            throw new IllegalArgumentException("User is already a member");
        }
        String role = (req.role() == null || req.role().isBlank()) ? "editor" : req.role();
        SpaceMember member = SpaceMember.builder()
                .spaceId(spaceId)
                .userId(invitee.getId())
                .role(role)
                .build();
        member = memberRepository.save(member);
        return new SpaceDtos.MemberDto(
                member.getId(), invitee.getId(), invitee.getUsername(),
                invitee.getDisplayName(), invitee.getAvatarColor(),
                member.getRole(), member.getCreatedAt());
    }

    @Transactional
    public void removeMember(Long userId, Long spaceId, Long memberUserId) {
        WhiteboardSpace space = getSpaceEntity(spaceId);
        if (!space.getOwnerId().equals(userId) && !userId.equals(memberUserId)) {
            throw new ForbiddenException("Not allowed to remove this member");
        }
        if (space.getOwnerId().equals(memberUserId)) {
            throw new IllegalArgumentException("Cannot remove the owner");
        }
        memberRepository.deleteBySpaceIdAndUserId(spaceId, memberUserId);
    }

    public WhiteboardSpace getOwnedOrMemberSpace(Long userId, Long spaceId) {
        WhiteboardSpace space = getSpaceEntity(spaceId);
        if (space.getOwnerId().equals(userId)) return space;
        if (memberRepository.existsBySpaceIdAndUserId(spaceId, userId)) return space;
        throw new ForbiddenException("You do not have access to this space");
    }

    public WhiteboardSpace getSpaceEntity(Long spaceId) {
        return spaceRepository.findById(spaceId)
                .orElseThrow(() -> new ResourceNotFoundException("Space not found"));
    }

    private SpaceDtos.SpaceDto toDto(WhiteboardSpace s) {
        return new SpaceDtos.SpaceDto(s.getId(), s.getName(), s.getDescription(),
                s.getOwnerId(), s.getCreatedAt(), s.getUpdatedAt());
    }
}
