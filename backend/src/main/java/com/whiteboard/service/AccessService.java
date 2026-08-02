package com.whiteboard.service;

import com.whiteboard.config.SecurityUtils;
import com.whiteboard.exception.ApiException;
import com.whiteboard.model.SpaceMember;
import com.whiteboard.model.User;
import com.whiteboard.model.Whiteboard;
import com.whiteboard.model.WhiteboardSpace;
import com.whiteboard.repository.SpaceMemberRepository;
import com.whiteboard.repository.UserRepository;
import com.whiteboard.repository.WhiteboardRepository;
import com.whiteboard.repository.WhiteboardSpaceRepository;
import org.springframework.stereotype.Service;

/**
 * 统一的当前用户解析与成员/权限校验。
 */
@Service
public class AccessService {

    private final UserRepository userRepository;
    private final WhiteboardSpaceRepository spaceRepository;
    private final SpaceMemberRepository memberRepository;
    private final WhiteboardRepository whiteboardRepository;

    public AccessService(UserRepository userRepository,
                         WhiteboardSpaceRepository spaceRepository,
                         SpaceMemberRepository memberRepository,
                         WhiteboardRepository whiteboardRepository) {
        this.userRepository = userRepository;
        this.spaceRepository = spaceRepository;
        this.memberRepository = memberRepository;
        this.whiteboardRepository = whiteboardRepository;
    }

    /** 当前登录用户（REST 场景，从 SecurityContext 取 username） */
    public User currentUser() {
        return userRepository.findByUsername(SecurityUtils.currentUsername())
                .orElseThrow(() -> ApiException.unauthorized("用户不存在或登录已过期"));
    }

    public User requireUserByUsername(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> ApiException.unauthorized("用户不存在或登录已过期"));
    }

    public WhiteboardSpace requireSpace(Long spaceId) {
        return spaceRepository.findById(spaceId)
                .orElseThrow(() -> ApiException.notFound("空间不存在"));
    }

    /** 校验用户是空间成员，返回成员记录；不是成员抛 403 */
    public SpaceMember requireSpaceMember(Long spaceId, Long userId) {
        return memberRepository.findBySpaceIdAndUserId(spaceId, userId)
                .orElseThrow(() -> ApiException.forbidden("不是该空间成员，无权访问"));
    }

    /** 校验用户是空间 OWNER */
    public SpaceMember requireSpaceOwner(Long spaceId, Long userId) {
        SpaceMember member = requireSpaceMember(spaceId, userId);
        if (!SpaceMember.ROLE_OWNER.equals(member.getRole())) {
            throw ApiException.forbidden("仅空间所有者可执行此操作");
        }
        return member;
    }

    /** 校验白板存在且用户是其所属空间的成员，返回白板 */
    public Whiteboard requireWhiteboardMember(Long whiteboardId, Long userId) {
        Whiteboard whiteboard = whiteboardRepository.findById(whiteboardId)
                .orElseThrow(() -> ApiException.notFound("白板不存在"));
        requireSpaceMember(whiteboard.getSpace().getId(), userId);
        return whiteboard;
    }
}
