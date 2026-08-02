package com.whiteboard.service;

import com.whiteboard.dto.WhiteboardDto;
import com.whiteboard.dto.WhiteboardRequest;
import com.whiteboard.model.User;
import com.whiteboard.model.Whiteboard;
import com.whiteboard.model.WhiteboardSpace;
import com.whiteboard.repository.WhiteboardRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class WhiteboardService {

    private final WhiteboardRepository whiteboardRepository;
    private final AccessService accessService;

    public WhiteboardService(WhiteboardRepository whiteboardRepository, AccessService accessService) {
        this.whiteboardRepository = whiteboardRepository;
        this.accessService = accessService;
    }

    @Transactional(readOnly = true)
    public List<WhiteboardDto> list(Long spaceId) {
        User current = accessService.currentUser();
        accessService.requireSpace(spaceId);
        accessService.requireSpaceMember(spaceId, current.getId());
        return whiteboardRepository.findBySpaceIdOrderByCreatedAtAsc(spaceId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public WhiteboardDto create(Long spaceId, WhiteboardRequest request) {
        User current = accessService.currentUser();
        WhiteboardSpace space = accessService.requireSpace(spaceId);
        accessService.requireSpaceMember(spaceId, current.getId());
        Whiteboard whiteboard = new Whiteboard();
        whiteboard.setSpace(space);
        whiteboard.setTitle(request.title());
        whiteboard.setCreatedBy(current);
        whiteboardRepository.save(whiteboard);
        return toDto(whiteboard);
    }

    @Transactional(readOnly = true)
    public WhiteboardDto detail(Long whiteboardId) {
        User current = accessService.currentUser();
        return toDto(accessService.requireWhiteboardMember(whiteboardId, current.getId()));
    }

    @Transactional
    public WhiteboardDto rename(Long whiteboardId, WhiteboardRequest request) {
        User current = accessService.currentUser();
        Whiteboard whiteboard = accessService.requireWhiteboardMember(whiteboardId, current.getId());
        whiteboard.setTitle(request.title());
        whiteboardRepository.save(whiteboard);
        return toDto(whiteboard);
    }

    @Transactional
    public void delete(Long whiteboardId) {
        User current = accessService.currentUser();
        Whiteboard whiteboard = accessService.requireWhiteboardMember(whiteboardId, current.getId());
        whiteboardRepository.delete(whiteboard);
    }

    private WhiteboardDto toDto(Whiteboard whiteboard) {
        return new WhiteboardDto(whiteboard.getId(), whiteboard.getSpace().getId(), whiteboard.getTitle(),
                whiteboard.getCreatedBy().getId(), whiteboard.getCreatedBy().getUsername(),
                whiteboard.getCreatedAt(), whiteboard.getUpdatedAt());
    }
}
