package com.whiteboard.service;

import com.whiteboard.dto.MemberDto;
import com.whiteboard.dto.SpaceCreateRequest;
import com.whiteboard.dto.SpaceDto;
import com.whiteboard.exception.ApiException;
import com.whiteboard.model.SpaceMember;
import com.whiteboard.model.User;
import com.whiteboard.model.WhiteboardSpace;
import com.whiteboard.repository.SpaceMemberRepository;
import com.whiteboard.repository.UserRepository;
import com.whiteboard.repository.WhiteboardSpaceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SpaceService {

    private final WhiteboardSpaceRepository spaceRepository;
    private final SpaceMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final AccessService accessService;

    public SpaceService(WhiteboardSpaceRepository spaceRepository,
                        SpaceMemberRepository memberRepository,
                        UserRepository userRepository,
                        AccessService accessService) {
        this.spaceRepository = spaceRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.accessService = accessService;
    }

    /** 当前用户加入的空间列表，keyword 对 name 不区分大小写模糊搜索 */
    @Transactional(readOnly = true)
    public List<SpaceDto> list(String keyword) {
        User current = accessService.currentUser();
        String kw = (keyword == null || keyword.isBlank()) ? null : keyword.trim();
        return spaceRepository.findByMember(current.getId(), kw).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public SpaceDto create(SpaceCreateRequest request) {
        User current = accessService.currentUser();
        WhiteboardSpace space = new WhiteboardSpace();
        space.setName(request.name());
        space.setOwner(current);
        spaceRepository.save(space);
        // 创建者自动成为 OWNER 成员
        SpaceMember member = new SpaceMember();
        member.setSpace(space);
        member.setUser(current);
        member.setRole(SpaceMember.ROLE_OWNER);
        memberRepository.save(member);
        return toDto(space);
    }

    @Transactional(readOnly = true)
    public SpaceDto detail(Long spaceId) {
        User current = accessService.currentUser();
        WhiteboardSpace space = accessService.requireSpace(spaceId);
        accessService.requireSpaceMember(spaceId, current.getId());
        return toDto(space);
    }

    @Transactional
    public void delete(Long spaceId) {
        User current = accessService.currentUser();
        accessService.requireSpace(spaceId);
        accessService.requireSpaceOwner(spaceId, current.getId());
        spaceRepository.deleteById(spaceId);
    }

    @Transactional(readOnly = true)
    public List<MemberDto> members(Long spaceId) {
        User current = accessService.currentUser();
        accessService.requireSpace(spaceId);
        accessService.requireSpaceMember(spaceId, current.getId());
        return memberRepository.findBySpaceId(spaceId).stream()
                .map(m -> new MemberDto(m.getUser().getId(), m.getUser().getUsername(),
                        m.getUser().getEmail(), m.getRole(), m.getJoinedAt()))
                .toList();
    }

    @Transactional
    public MemberDto invite(Long spaceId, String username) {
        User current = accessService.currentUser();
        WhiteboardSpace space = accessService.requireSpace(spaceId);
        accessService.requireSpaceMember(spaceId, current.getId());
        User target = userRepository.findByUsername(username)
                .orElseThrow(() -> ApiException.notFound("用户不存在"));
        if (memberRepository.existsBySpaceIdAndUserId(spaceId, target.getId())) {
            throw ApiException.conflict("该用户已是空间成员");
        }
        SpaceMember member = new SpaceMember();
        member.setSpace(space);
        member.setUser(target);
        member.setRole(SpaceMember.ROLE_EDITOR);
        memberRepository.save(member);
        return new MemberDto(target.getId(), target.getUsername(), target.getEmail(),
                member.getRole(), member.getJoinedAt());
    }

    @Transactional
    public void removeMember(Long spaceId, Long userId) {
        User current = accessService.currentUser();
        accessService.requireSpace(spaceId);
        accessService.requireSpaceOwner(spaceId, current.getId());
        SpaceMember target = memberRepository.findBySpaceIdAndUserId(spaceId, userId)
                .orElseThrow(() -> ApiException.notFound("该用户不是空间成员"));
        if (SpaceMember.ROLE_OWNER.equals(target.getRole())) {
            throw ApiException.badRequest("不能移除空间所有者");
        }
        memberRepository.delete(target);
    }

    private SpaceDto toDto(WhiteboardSpace space) {
        return new SpaceDto(space.getId(), space.getName(),
                space.getOwner().getId(), space.getOwner().getUsername(),
                space.getCreatedAt(), space.getUpdatedAt());
    }
}
