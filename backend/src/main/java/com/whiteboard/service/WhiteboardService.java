package com.whiteboard.service;

import com.whiteboard.dto.WhiteboardRequest;
import com.whiteboard.dto.WhiteboardResponse;
import com.whiteboard.entity.Whiteboard;
import com.whiteboard.exception.ResourceNotFoundException;
import com.whiteboard.repository.WhiteboardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class WhiteboardService {

    private final WhiteboardRepository whiteboardRepository;

    @Transactional
    public WhiteboardResponse createWhiteboard(Long spaceId, WhiteboardRequest request, Long userId) {
        Whiteboard whiteboard = Whiteboard.builder()
                .spaceId(spaceId)
                .title(request.getTitle())
                .content("{}")
                .createdBy(userId)
                .build();
        whiteboard = whiteboardRepository.save(whiteboard);
        return toResponse(whiteboard);
    }

    @Transactional(readOnly = true)
    public List<WhiteboardResponse> getWhiteboardsBySpace(Long spaceId) {
        return whiteboardRepository.findBySpaceId(spaceId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public Whiteboard getWhiteboardEntityById(Long id) {
        return whiteboardRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Whiteboard", id));
    }

    @Transactional(readOnly = true)
    public WhiteboardResponse getWhiteboardById(Long id) {
        return toResponse(getWhiteboardEntityById(id));
    }

    @Transactional
    public WhiteboardResponse updateWhiteboardContent(Long id, String content, Long userId) {
        Whiteboard whiteboard = getWhiteboardEntityById(id);
        whiteboard.setContent(content);
        whiteboard = whiteboardRepository.save(whiteboard);
        return toResponse(whiteboard);
    }

    @Transactional
    public WhiteboardResponse updateWhiteboardTitle(Long id, WhiteboardRequest request, Long userId) {
        Whiteboard whiteboard = getWhiteboardEntityById(id);
        whiteboard.setTitle(request.getTitle());
        whiteboard = whiteboardRepository.save(whiteboard);
        return toResponse(whiteboard);
    }

    @Transactional
    public void deleteWhiteboard(Long id) {
        Whiteboard whiteboard = getWhiteboardEntityById(id);
        whiteboardRepository.delete(whiteboard);
    }

    private WhiteboardResponse toResponse(Whiteboard whiteboard) {
        return WhiteboardResponse.builder()
                .id(whiteboard.getId())
                .spaceId(whiteboard.getSpaceId())
                .title(whiteboard.getTitle())
                .content(whiteboard.getContent())
                .createdBy(whiteboard.getCreatedBy())
                .createdAt(whiteboard.getCreatedAt())
                .updatedAt(whiteboard.getUpdatedAt())
                .build();
    }
}
