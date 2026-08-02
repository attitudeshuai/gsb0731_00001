package com.collab.whiteboard.service;

import com.collab.whiteboard.dto.WhiteboardDtos.*;
import com.collab.whiteboard.entity.*;
import com.collab.whiteboard.repository.*;
import com.collab.whiteboard.service.SpaceService;
import com.collab.whiteboard.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class WhiteboardService {

    private final WhiteboardRepository whiteboardRepository;
    private final CanvasObjectRepository canvasObjectRepository;
    private final MindmapNodeRepository mindmapNodeRepository;
    private final OperationLogRepository operationLogRepository;
    private final SpaceService spaceService;

    public WhiteboardService(WhiteboardRepository whiteboardRepository,
                             CanvasObjectRepository canvasObjectRepository,
                             MindmapNodeRepository mindmapNodeRepository,
                             OperationLogRepository operationLogRepository,
                             SpaceService spaceService) {
        this.whiteboardRepository = whiteboardRepository;
        this.canvasObjectRepository = canvasObjectRepository;
        this.mindmapNodeRepository = mindmapNodeRepository;
        this.operationLogRepository = operationLogRepository;
        this.spaceService = spaceService;
    }

    // ----- Whiteboards -----

    @Transactional
    public WhiteboardView create(Long userId, Long spaceId, CreateWhiteboardRequest req) {
        spaceService.requireWriteMember(userId, spaceId);
        Whiteboard wb = new Whiteboard();
        wb.setSpaceId(spaceId);
        wb.setTitle(req.title());
        if (req.background() != null && !req.background().isBlank()) {
            wb.setBackground(req.background());
        }
        whiteboardRepository.save(wb);
        return toView(wb);
    }

    @Transactional(readOnly = true)
    public List<WhiteboardView> listInSpace(Long userId, Long spaceId) {
        spaceService.requireMember(userId, spaceId);
        return whiteboardRepository.findBySpaceId(spaceId).stream().map(this::toView).toList();
    }

    @Transactional(readOnly = true)
    public WhiteboardView get(Long userId, Long whiteboardId) {
        Whiteboard wb = requireAccess(userId, whiteboardId);
        return toView(wb);
    }

    @Transactional
    public WhiteboardView update(Long userId, Long whiteboardId, UpdateWhiteboardRequest req) {
        Whiteboard wb = requireWriteAccess(userId, whiteboardId);
        wb.setTitle(req.title());
        if (req.background() != null && !req.background().isBlank()) {
            wb.setBackground(req.background());
        }
        whiteboardRepository.save(wb);
        return toView(wb);
    }

    @Transactional
    public void delete(Long userId, Long whiteboardId) {
        Whiteboard wb = requireWriteAccess(userId, whiteboardId);
        whiteboardRepository.delete(wb);
    }

    // ----- Canvas objects -----

    @Transactional(readOnly = true)
    public List<CanvasObjectView> listObjects(Long userId, Long whiteboardId) {
        requireAccess(userId, whiteboardId);
        return canvasObjectRepository.findByWhiteboardIdOrderByLayerIndexAsc(whiteboardId)
                .stream().map(this::toView).toList();
    }

    @Transactional
    public CanvasObjectView upsertObject(Long userId, Long whiteboardId, CanvasObjectRequest req) {
        requireWriteAccess(userId, whiteboardId);
        CanvasObject obj = canvasObjectRepository
                .findByWhiteboardIdAndObjectUid(whiteboardId, req.objectUid())
                .orElseGet(CanvasObject::new);
        boolean isNew = obj.getId() == null;
        obj.setWhiteboardId(whiteboardId);
        obj.setObjectUid(req.objectUid());
        obj.setType(req.type());
        if (req.layerIndex() != null) obj.setLayerIndex(req.layerIndex());
        if (req.locked() != null) obj.setLocked(req.locked());
        if (req.hidden() != null) obj.setHidden(req.hidden());
        obj.setData(req.data() != null ? req.data() : new HashMap<>());
        if (isNew) obj.setCreatedBy(userId);
        canvasObjectRepository.save(obj);
        touch(whiteboardId);
        recordLog(whiteboardId, userId, isNew ? "OBJECT_ADD" : "OBJECT_UPDATE",
                Map.of("objectUid", req.objectUid(), "type", req.type()));
        return toView(obj);
    }

    @Transactional
    public void deleteObject(Long userId, Long whiteboardId, String objectUid) {
        requireWriteAccess(userId, whiteboardId);
        CanvasObject obj = canvasObjectRepository
                .findByWhiteboardIdAndObjectUid(whiteboardId, objectUid)
                .orElseThrow(() -> ApiException.notFound("Canvas object not found"));
        canvasObjectRepository.delete(obj);
        touch(whiteboardId);
        recordLog(whiteboardId, userId, "OBJECT_DELETE", Map.of("objectUid", objectUid));
    }

    // ----- Mindmap nodes -----

    @Transactional(readOnly = true)
    public List<MindmapNodeView> listNodes(Long userId, Long whiteboardId) {
        requireAccess(userId, whiteboardId);
        return mindmapNodeRepository.findByWhiteboardIdOrderByOrderIndexAsc(whiteboardId)
                .stream().map(this::toView).toList();
    }

    @Transactional
    public MindmapNodeView upsertNode(Long userId, Long whiteboardId, MindmapNodeRequest req) {
        requireWriteAccess(userId, whiteboardId);
        MindmapNode node = mindmapNodeRepository
                .findByWhiteboardIdAndNodeUid(whiteboardId, req.nodeUid())
                .orElseGet(MindmapNode::new);
        boolean isNew = node.getId() == null;
        node.setWhiteboardId(whiteboardId);
        node.setNodeUid(req.nodeUid());
        node.setParentUid(req.parentUid());
        node.setText(req.text() != null ? req.text() : "");
        if (req.collapsed() != null) node.setCollapsed(req.collapsed());
        if (req.layout() != null && !req.layout().isBlank()) node.setLayout(req.layout());
        node.setStyle(req.style());
        if (req.orderIndex() != null) node.setOrderIndex(req.orderIndex());
        mindmapNodeRepository.save(node);
        touch(whiteboardId);
        recordLog(whiteboardId, userId, isNew ? "NODE_ADD" : "NODE_UPDATE",
                Map.of("nodeUid", req.nodeUid()));
        return toView(node);
    }

    @Transactional
    public void deleteNode(Long userId, Long whiteboardId, String nodeUid) {
        requireWriteAccess(userId, whiteboardId);
        // Recursively delete children first.
        deleteNodeRecursive(whiteboardId, nodeUid);
        touch(whiteboardId);
        recordLog(whiteboardId, userId, "NODE_DELETE", Map.of("nodeUid", nodeUid));
    }

    private void deleteNodeRecursive(Long whiteboardId, String nodeUid) {
        for (MindmapNode child : mindmapNodeRepository.findByWhiteboardIdAndParentUid(whiteboardId, nodeUid)) {
            deleteNodeRecursive(whiteboardId, child.getNodeUid());
        }
        mindmapNodeRepository.findByWhiteboardIdAndNodeUid(whiteboardId, nodeUid)
                .ifPresent(mindmapNodeRepository::delete);
    }

    // ----- Operation logs -----

    @Transactional(readOnly = true)
    public List<OperationLogView> listLogs(Long userId, Long whiteboardId) {
        requireAccess(userId, whiteboardId);
        return operationLogRepository.findByWhiteboardIdOrderBySeqAsc(whiteboardId)
                .stream().map(this::toView).toList();
    }

    /** Persists an operation log entry with a per-whiteboard monotonic sequence. */
    @Transactional
    public void recordLog(Long whiteboardId, Long userId, String opType, Map<String, Object> payload) {
        long seq = operationLogRepository.findMaxSeq(whiteboardId) + 1;
        OperationLog log = new OperationLog();
        log.setWhiteboardId(whiteboardId);
        log.setUserId(userId);
        log.setSeq(seq);
        log.setOpType(opType);
        log.setPayload(payload != null ? payload : new HashMap<>());
        operationLogRepository.save(log);
    }

    // ----- Access control -----

    @Transactional(readOnly = true)
    public Whiteboard requireAccess(Long userId, Long whiteboardId) {
        Whiteboard wb = whiteboardRepository.findById(whiteboardId)
                .orElseThrow(() -> ApiException.notFound("Whiteboard not found"));
        spaceService.requireMember(userId, wb.getSpaceId());
        return wb;
    }

    /**
     * Like {@link #requireAccess} but additionally rejects VIEWER members.
     * Used by every write path (canvas objects, mindmap nodes, whiteboard edits).
     */
    @Transactional(readOnly = true)
    public Whiteboard requireWriteAccess(Long userId, Long whiteboardId) {
        Whiteboard wb = whiteboardRepository.findById(whiteboardId)
                .orElseThrow(() -> ApiException.notFound("Whiteboard not found"));
        spaceService.requireWriteMember(userId, wb.getSpaceId());
        return wb;
    }

    /**
     * Non-throwing check used by the realtime authorization layer: is the user
     * a member of the space owning this whiteboard (i.e. allowed to join the room)?
     */
    @Transactional(readOnly = true)
    public boolean canAccessWhiteboard(Long userId, Long whiteboardId) {
        return whiteboardRepository.findById(whiteboardId)
                .map(wb -> spaceService.isMember(userId, wb.getSpaceId()))
                .orElse(false);
    }

    /**
     * Non-throwing check used by the realtime authorization layer: may the user
     * push mutating operations to this whiteboard (member and not a VIEWER)?
     */
    @Transactional(readOnly = true)
    public boolean canWriteWhiteboard(Long userId, Long whiteboardId) {
        return whiteboardRepository.findById(whiteboardId)
                .map(wb -> spaceService.canWrite(userId, wb.getSpaceId()))
                .orElse(false);
    }

    private void touch(Long whiteboardId) {
        whiteboardRepository.findById(whiteboardId).ifPresent(wb -> {
            wb.setTitle(wb.getTitle()); // trigger @PreUpdate
            whiteboardRepository.save(wb);
        });
    }

    // ----- Mappers -----

    private WhiteboardView toView(Whiteboard wb) {
        return new WhiteboardView(wb.getId(), wb.getSpaceId(), wb.getTitle(),
                wb.getBackground(), wb.getCreatedAt(), wb.getUpdatedAt());
    }

    private CanvasObjectView toView(CanvasObject o) {
        return new CanvasObjectView(o.getId(), o.getWhiteboardId(), o.getObjectUid(), o.getType(),
                o.getLayerIndex(), o.getLocked(), o.getHidden(), o.getData(),
                o.getCreatedBy(), o.getCreatedAt(), o.getUpdatedAt());
    }

    private MindmapNodeView toView(MindmapNode n) {
        return new MindmapNodeView(n.getId(), n.getWhiteboardId(), n.getNodeUid(), n.getParentUid(),
                n.getText(), n.getCollapsed(), n.getLayout(), n.getStyle(),
                n.getOrderIndex(), n.getCreatedAt(), n.getUpdatedAt());
    }

    private OperationLogView toView(OperationLog l) {
        return new OperationLogView(l.getId(), l.getWhiteboardId(), l.getUserId(),
                l.getSeq(), l.getOpType(), l.getPayload(), l.getCreatedAt());
    }
}
