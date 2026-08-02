package com.collab.whiteboard.service;

import com.collab.whiteboard.dto.SpaceDtos.*;
import com.collab.whiteboard.entity.SpaceMember;
import com.collab.whiteboard.entity.User;
import com.collab.whiteboard.entity.WhiteboardSpace;
import com.collab.whiteboard.repository.SpaceMemberRepository;
import com.collab.whiteboard.repository.UserRepository;
import com.collab.whiteboard.repository.WhiteboardSpaceRepository;
import com.collab.whiteboard.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class SpaceService {

    public static final String ROLE_OWNER = "OWNER";
    public static final String ROLE_EDITOR = "EDITOR";
    public static final String ROLE_VIEWER = "VIEWER";

    private final WhiteboardSpaceRepository spaceRepository;
    private final SpaceMemberRepository memberRepository;
    private final UserRepository userRepository;

    public SpaceService(WhiteboardSpaceRepository spaceRepository,
                        SpaceMemberRepository memberRepository,
                        UserRepository userRepository) {
        this.spaceRepository = spaceRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public SpaceView create(Long userId, CreateSpaceRequest req) {
        WhiteboardSpace space = new WhiteboardSpace();
        space.setName(req.name());
        space.setDescription(req.description());
        space.setOwnerId(userId);
        spaceRepository.save(space);

        SpaceMember owner = new SpaceMember();
        owner.setSpaceId(space.getId());
        owner.setUserId(userId);
        owner.setRole(ROLE_OWNER);
        memberRepository.save(owner);

        return toView(space, ROLE_OWNER);
    }

    @Transactional(readOnly = true)
    public List<SpaceView> listForUser(Long userId, String search) {
        List<SpaceMember> memberships = memberRepository.findByUserId(userId);
        List<SpaceView> result = new ArrayList<>();
        for (SpaceMember m : memberships) {
            spaceRepository.findById(m.getSpaceId()).ifPresent(space -> {
                if (search == null || search.isBlank()
                        || space.getName().toLowerCase().contains(search.toLowerCase())) {
                    result.add(toView(space, m.getRole()));
                }
            });
        }
        return result;
    }

    @Transactional(readOnly = true)
    public SpaceView get(Long userId, Long spaceId) {
        SpaceMember m = requireMember(userId, spaceId);
        WhiteboardSpace space = requireSpace(spaceId);
        return toView(space, m.getRole());
    }

    @Transactional
    public SpaceView update(Long userId, Long spaceId, UpdateSpaceRequest req) {
        SpaceMember m = requireMember(userId, spaceId);
        requireEditor(m);
        WhiteboardSpace space = requireSpace(spaceId);
        space.setName(req.name());
        space.setDescription(req.description());
        spaceRepository.save(space);
        return toView(space, m.getRole());
    }

    @Transactional
    public void delete(Long userId, Long spaceId) {
        WhiteboardSpace space = requireSpace(spaceId);
        if (!space.getOwnerId().equals(userId)) {
            throw ApiException.forbidden("Only the owner can delete the space");
        }
        spaceRepository.delete(space);
    }

    // ----- Members -----

    @Transactional(readOnly = true)
    public List<MemberView> listMembers(Long userId, Long spaceId) {
        requireMember(userId, spaceId);
        List<SpaceMember> members = memberRepository.findBySpaceId(spaceId);
        Map<Long, User> users = userRepository.findAllById(
                        members.stream().map(SpaceMember::getUserId).toList())
                .stream().collect(Collectors.toMap(User::getId, u -> u));
        return members.stream().map(m -> {
            User u = users.get(m.getUserId());
            return new MemberView(m.getId(), m.getUserId(),
                    u != null ? u.getUsername() : "unknown",
                    u != null ? u.getDisplayName() : "unknown",
                    u != null ? u.getAvatarColor() : "#868E96",
                    m.getRole(), m.getJoinedAt());
        }).toList();
    }

    @Transactional
    public MemberView invite(Long userId, Long spaceId, InviteMemberRequest req) {
        SpaceMember requester = requireMember(userId, spaceId);
        if (!ROLE_OWNER.equals(requester.getRole())) {
            throw ApiException.forbidden("Only the owner can invite members");
        }
        User target = userRepository.findById(req.userId())
                .orElseThrow(() -> ApiException.notFound("User not found"));
        if (memberRepository.existsBySpaceIdAndUserId(spaceId, req.userId())) {
            throw ApiException.conflict("User is already a member");
        }
        String role = normalizeRole(req.role());
        SpaceMember m = new SpaceMember();
        m.setSpaceId(spaceId);
        m.setUserId(target.getId());
        m.setRole(role);
        memberRepository.save(m);
        return new MemberView(m.getId(), target.getId(), target.getUsername(),
                target.getDisplayName(), target.getAvatarColor(), role, m.getJoinedAt());
    }

    @Transactional
    public void updateMemberRole(Long userId, Long spaceId, Long memberUserId, UpdateMemberRequest req) {
        SpaceMember requester = requireMember(userId, spaceId);
        if (!ROLE_OWNER.equals(requester.getRole())) {
            throw ApiException.forbidden("Only the owner can change roles");
        }
        SpaceMember target = memberRepository.findBySpaceIdAndUserId(spaceId, memberUserId)
                .orElseThrow(() -> ApiException.notFound("Member not found"));
        if (ROLE_OWNER.equals(target.getRole())) {
            throw ApiException.badRequest("Cannot change the owner's role");
        }
        target.setRole(normalizeRole(req.role()));
        memberRepository.save(target);
    }

    @Transactional
    public void removeMember(Long userId, Long spaceId, Long memberUserId) {
        SpaceMember requester = requireMember(userId, spaceId);
        SpaceMember target = memberRepository.findBySpaceIdAndUserId(spaceId, memberUserId)
                .orElseThrow(() -> ApiException.notFound("Member not found"));
        boolean isOwner = ROLE_OWNER.equals(requester.getRole());
        boolean removingSelf = userId.equals(memberUserId);
        if (!isOwner && !removingSelf) {
            throw ApiException.forbidden("Only the owner can remove other members");
        }
        if (ROLE_OWNER.equals(target.getRole())) {
            throw ApiException.badRequest("The owner cannot be removed");
        }
        memberRepository.delete(target);
    }

    // ----- Helpers -----

    public SpaceMember requireMember(Long userId, Long spaceId) {
        return memberRepository.findBySpaceIdAndUserId(spaceId, userId)
                .orElseThrow(() -> ApiException.forbidden("You are not a member of this space"));
    }

    /** Ensures the user is a member with write privileges (not a VIEWER). */
    public SpaceMember requireWriteMember(Long userId, Long spaceId) {
        SpaceMember m = requireMember(userId, spaceId);
        requireEditor(m);
        return m;
    }

    /** Non-throwing membership check, used by the realtime authorization layer. */
    @Transactional(readOnly = true)
    public boolean isMember(Long userId, Long spaceId) {
        return memberRepository.existsBySpaceIdAndUserId(spaceId, userId);
    }

    /**
     * Non-throwing write-capability check, used by the realtime authorization
     * layer: the user must be a member whose role is not VIEWER.
     */
    @Transactional(readOnly = true)
    public boolean canWrite(Long userId, Long spaceId) {
        return memberRepository.findBySpaceIdAndUserId(spaceId, userId)
                .map(m -> !ROLE_VIEWER.equals(m.getRole()))
                .orElse(false);
    }

    private void requireEditor(SpaceMember m) {
        if (ROLE_VIEWER.equals(m.getRole())) {
            throw ApiException.forbidden("Viewers cannot modify this space");
        }
    }

    private WhiteboardSpace requireSpace(Long spaceId) {
        return spaceRepository.findById(spaceId)
                .orElseThrow(() -> ApiException.notFound("Space not found"));
    }

    private String normalizeRole(String role) {
        String r = role == null ? "" : role.trim().toUpperCase();
        if (!r.equals(ROLE_EDITOR) && !r.equals(ROLE_VIEWER)) {
            throw ApiException.badRequest("Role must be EDITOR or VIEWER");
        }
        return r;
    }

    private SpaceView toView(WhiteboardSpace s, String role) {
        return new SpaceView(s.getId(), s.getName(), s.getDescription(),
                s.getOwnerId(), role, s.getCreatedAt(), s.getUpdatedAt());
    }
}
