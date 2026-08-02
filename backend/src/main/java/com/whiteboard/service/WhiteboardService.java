package com.whiteboard.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whiteboard.dto.WhiteboardDtos;
import com.whiteboard.entity.*;
import com.whiteboard.exception.ResourceNotFoundException;
import com.whiteboard.repository.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
public class WhiteboardService {

    private final WhiteboardRepository boardRepository;
    private final CanvasObjectRepository canvasRepository;
    private final MindmapNodeRepository mindmapRepository;
    private final OperationLogRepository logRepository;
    private final SpaceService spaceService;
    private final ObjectMapper objectMapper;

    public WhiteboardService(WhiteboardRepository boardRepository,
                             CanvasObjectRepository canvasRepository,
                             MindmapNodeRepository mindmapRepository,
                             OperationLogRepository logRepository,
                             SpaceService spaceService,
                             ObjectMapper objectMapper) {
        this.boardRepository = boardRepository;
        this.canvasRepository = canvasRepository;
        this.mindmapRepository = mindmapRepository;
        this.logRepository = logRepository;
        this.spaceService = spaceService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public WhiteboardDtos.BoardDto createBoard(Long userId, Long spaceId, WhiteboardDtos.CreateBoardRequest req) {
        spaceService.getOwnedOrMemberSpace(userId, spaceId);
        Whiteboard board = Whiteboard.builder()
                .spaceId(spaceId)
                .title(req.title())
                .version(0L)
                .createdBy(userId)
                .build();
        board = boardRepository.save(board);
        return toBoardDto(board);
    }

    @Transactional(readOnly = true)
    public List<WhiteboardDtos.BoardDto> listBoards(Long userId, Long spaceId) {
        spaceService.getOwnedOrMemberSpace(userId, spaceId);
        List<WhiteboardDtos.BoardDto> result = new ArrayList<>();
        for (Whiteboard b : boardRepository.findBySpaceIdOrderByUpdatedAtDesc(spaceId)) {
            result.add(toBoardDto(b));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public WhiteboardDtos.BoardDto getBoard(Long userId, Long boardId) {
        Whiteboard board = getAccessibleBoard(userId, boardId);
        return toBoardDto(board);
    }

    @Transactional
    public WhiteboardDtos.BoardDto updateBoard(Long userId, Long boardId, WhiteboardDtos.UpdateBoardRequest req) {
        Whiteboard board = getAccessibleBoard(userId, boardId);
        if (req.title() != null) board.setTitle(req.title());
        if (req.thumbnail() != null) board.setThumbnail(req.thumbnail());
        return toBoardDto(boardRepository.save(board));
    }

    @Transactional
    public void deleteBoard(Long userId, Long boardId) {
        Whiteboard board = getAccessibleBoard(userId, boardId);
        boardRepository.delete(board);
    }

    @Transactional(readOnly = true)
    public WhiteboardDtos.CanvasSnapshotDto getSnapshot(Long userId, Long boardId) {
        getAccessibleBoard(userId, boardId);
        List<WhiteboardDtos.CanvasObjectDto> objects = new ArrayList<>();
        for (CanvasObject o : canvasRepository.findByWhiteboardIdOrdered(boardId)) {
            objects.add(toObjectDto(o));
        }
        List<WhiteboardDtos.MindmapNodeDto> nodes = new ArrayList<>();
        for (MindmapNode n : mindmapRepository.findByWhiteboardIdOrderBySortOrderAsc(boardId)) {
            nodes.add(toNodeDto(n));
        }
        Whiteboard board = boardRepository.findById(boardId).orElseThrow();
        return new WhiteboardDtos.CanvasSnapshotDto(board.getId(), board.getVersion(), objects, nodes);
    }

    @Transactional
    public WhiteboardDtos.CanvasObjectDto upsertObject(Long userId, Long boardId,
                                                       WhiteboardDtos.UpsertObjectRequest req) {
        Whiteboard board = getAccessibleBoard(userId, boardId);
        CanvasObject obj = canvasRepository.findByWhiteboardIdAndObjectId(boardId, req.objectId())
                .orElseGet(() -> CanvasObject.builder()
                        .whiteboardId(boardId)
                        .objectId(req.objectId())
                        .createdBy(userId)
                        .build());
        obj.setObjectType(req.objectType());
        obj.setDataJson(toJson(req.data()));
        if (req.zIndex() != null) obj.setZIndex(req.zIndex());
        if (req.locked() != null) obj.setLocked(req.locked());
        if (req.visible() != null) obj.setVisible(req.visible());
        obj = canvasRepository.save(obj);
        incrementVersion(board);
        return toObjectDto(obj);
    }

    @Transactional
    public void deleteObject(Long userId, Long boardId, String objectId) {
        getAccessibleBoard(userId, boardId);
        canvasRepository.deleteByWhiteboardIdAndObjectId(boardId, objectId);
        Whiteboard board = boardRepository.findById(boardId).orElseThrow();
        incrementVersion(board);
    }

    @Transactional
    public WhiteboardDtos.MindmapNodeDto upsertNode(Long userId, Long boardId,
                                                    WhiteboardDtos.UpsertNodeRequest req) {
        Whiteboard board = getAccessibleBoard(userId, boardId);
        MindmapNode node = mindmapRepository.findByWhiteboardIdAndNodeId(boardId, req.nodeId())
                .orElseGet(() -> MindmapNode.builder()
                        .whiteboardId(boardId)
                        .nodeId(req.nodeId())
                        .build());
        node.setParentId(req.parentId());
        node.setTitle(req.title());
        if (req.layout() != null) node.setLayout(req.layout());
        if (req.collapsed() != null) node.setCollapsed(req.collapsed());
        if (req.sortOrder() != null) node.setSortOrder(req.sortOrder());
        node = mindmapRepository.save(node);
        incrementVersion(board);
        return toNodeDto(node);
    }

    @Transactional
    public void deleteNode(Long userId, Long boardId, String nodeId) {
        getAccessibleBoard(userId, boardId);
        mindmapRepository.deleteByWhiteboardIdAndNodeId(boardId, nodeId);
        Whiteboard board = boardRepository.findById(boardId).orElseThrow();
        incrementVersion(board);
    }

    @Transactional
    public void applyRemoteOperation(Long userId, Long boardId, String opType,
                                     String objectId, Object payload) {
        Whiteboard board = getAccessibleBoard(userId, boardId);
        String payloadJson = toJson(payload);
        OperationLog log = OperationLog.builder()
                .whiteboardId(boardId)
                .userId(userId)
                .opType(opType)
                .objectId(objectId)
                .payloadJson(payloadJson)
                .version(board.getVersion() + 1)
                .build();
        logRepository.save(log);
        incrementVersion(board);
    }

    @Transactional(readOnly = true)
    public List<Object> getHistory(Long userId, Long boardId, int limit) {
        getAccessibleBoard(userId, boardId);
        List<Object> result = new ArrayList<>();
        for (OperationLog l : logRepository.findByWhiteboardIdOrderByVersionDesc(boardId,
                PageRequest.of(0, Math.min(limit, 200)))) {
            result.add(new HistoryEntry(l.getVersion(), l.getOpType(), l.getObjectId(),
                    fromJson(l.getPayloadJson()), l.getUserId(), l.getCreatedAt()));
        }
        return result;
    }

    public record HistoryEntry(Long version, String opType, String objectId,
                               Object payload, Long userId, java.time.Instant createdAt) {}

    Whiteboard getAccessibleBoard(Long userId, Long boardId) {
        Whiteboard board = boardRepository.findById(boardId)
                .orElseThrow(() -> new ResourceNotFoundException("Whiteboard not found"));
        spaceService.getOwnedOrMemberSpace(userId, board.getSpaceId());
        return board;
    }

    private void incrementVersion(Whiteboard board) {
        board.setVersion(board.getVersion() + 1);
        boardRepository.save(board);
    }

    private String toJson(Object o) {
        if (o == null) return "{}";
        if (o instanceof String s) return s;
        try {
            return objectMapper.writeValueAsString(o);
        } catch (JsonProcessingException e) {
            throw new RuntimeException("Failed to serialize object", e);
        }
    }

    private Object fromJson(String json) {
        if (json == null) return null;
        try {
            return objectMapper.readValue(json, Object.class);
        } catch (JsonProcessingException e) {
            return json;
        }
    }

    private WhiteboardDtos.BoardDto toBoardDto(Whiteboard b) {
        return new WhiteboardDtos.BoardDto(b.getId(), b.getSpaceId(), b.getTitle(),
                b.getThumbnail(), b.getVersion(), b.getCreatedBy(), b.getCreatedAt(), b.getUpdatedAt());
    }

    private WhiteboardDtos.CanvasObjectDto toObjectDto(CanvasObject o) {
        return new WhiteboardDtos.CanvasObjectDto(o.getId(), o.getObjectId(), o.getObjectType(),
                fromJson(o.getDataJson()), o.getZIndex(), o.getLocked(), o.getVisible(),
                o.getCreatedAt(), o.getUpdatedAt());
    }

    private WhiteboardDtos.MindmapNodeDto toNodeDto(MindmapNode n) {
        return new WhiteboardDtos.MindmapNodeDto(n.getNodeId(), n.getParentId(), n.getTitle(),
                n.getLayout(), n.getCollapsed(), n.getSortOrder(), n.getUpdatedAt());
    }
}
