package com.whiteboard.service;

import com.whiteboard.dto.CanvasObjectRequest;
import com.whiteboard.dto.CanvasObjectResponse;
import com.whiteboard.entity.CanvasObject;
import com.whiteboard.exception.ResourceNotFoundException;
import com.whiteboard.repository.CanvasObjectRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class CanvasObjectService {

    private final CanvasObjectRepository canvasObjectRepository;

    @Transactional
    public CanvasObjectResponse saveObject(Long whiteboardId, CanvasObjectRequest request, Long userId) {
        CanvasObject obj = CanvasObject.builder()
                .whiteboardId(whiteboardId)
                .objectType(request.getObjectType())
                .objectData(request.getObjectData())
                .zIndex(request.getZIndex() != null ? request.getZIndex() : 0)
                .locked(false)
                .visible(true)
                .createdBy(userId)
                .build();
        obj = canvasObjectRepository.save(obj);
        return toResponse(obj);
    }

    @Transactional(readOnly = true)
    public List<CanvasObjectResponse> getObjectsByWhiteboard(Long whiteboardId) {
        return canvasObjectRepository.findByWhiteboardIdOrdered(whiteboardId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CanvasObjectResponse updateObject(Long id, CanvasObjectRequest request) {
        CanvasObject obj = canvasObjectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("CanvasObject", id));

        if (request.getObjectType() != null) {
            obj.setObjectType(request.getObjectType());
        }
        if (request.getObjectData() != null) {
            obj.setObjectData(request.getObjectData());
        }
        if (request.getZIndex() != null) {
            obj.setZIndex(request.getZIndex());
        }

        obj = canvasObjectRepository.save(obj);
        return toResponse(obj);
    }

    @Transactional
    public void deleteObject(Long id) {
        CanvasObject obj = canvasObjectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("CanvasObject", id));
        canvasObjectRepository.delete(obj);
    }

    @Transactional
    public List<CanvasObjectResponse> reorderObjects(Long whiteboardId, Map<Long, Integer> orderMap) {
        List<CanvasObject> objects = canvasObjectRepository.findByWhiteboardIdOrdered(whiteboardId);
        for (CanvasObject obj : objects) {
            Integer newIndex = orderMap.get(obj.getId());
            if (newIndex != null) {
                obj.setZIndex(newIndex);
            }
        }
        objects = canvasObjectRepository.saveAll(objects);
        return objects.stream().map(this::toResponse).toList();
    }

    private CanvasObjectResponse toResponse(CanvasObject obj) {
        return CanvasObjectResponse.builder()
                .id(obj.getId())
                .whiteboardId(obj.getWhiteboardId())
                .objectType(obj.getObjectType())
                .objectData(obj.getObjectData())
                .zIndex(obj.getZIndex())
                .locked(obj.getLocked())
                .visible(obj.getVisible())
                .createdBy(obj.getCreatedBy())
                .createdAt(obj.getCreatedAt())
                .updatedAt(obj.getUpdatedAt())
                .build();
    }
}
