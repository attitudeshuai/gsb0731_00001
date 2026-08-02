package com.whiteboard.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whiteboard.dto.MindmapNodeDto;
import com.whiteboard.dto.MindmapNodeRequest;
import com.whiteboard.exception.ApiException;
import com.whiteboard.model.MindmapNode;
import com.whiteboard.model.User;
import com.whiteboard.model.Whiteboard;
import com.whiteboard.repository.MindmapNodeRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class MindmapService {

    private final MindmapNodeRepository mindmapNodeRepository;
    private final AccessService accessService;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;

    public MindmapService(MindmapNodeRepository mindmapNodeRepository,
                          AccessService accessService,
                          ObjectMapper objectMapper,
                          PlatformTransactionManager transactionManager) {
        this.mindmapNodeRepository = mindmapNodeRepository;
        this.accessService = accessService;
        this.objectMapper = objectMapper;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Transactional(readOnly = true)
    public List<MindmapNodeDto> list(Long whiteboardId) {
        User current = accessService.currentUser();
        accessService.requireWhiteboardMember(whiteboardId, current.getId());
        return mindmapNodeRepository.findByWhiteboardIdOrderBySortOrderAsc(whiteboardId).stream()
                .map(this::toDto)
                .toList();
    }

    /** 按 nodeUid upsert（REST 场景） */
    public MindmapNodeDto upsert(Long whiteboardId, MindmapNodeRequest request) {
        User current = accessService.currentUser();
        Whiteboard whiteboard = accessService.requireWhiteboardMember(whiteboardId, current.getId());
        return toDto(upsertOne(whiteboard, request));
    }

    /**
     * 供 REST 与 WebSocket 复用的 upsert 核心逻辑。
     * 独立事务执行；并发插入同一 nodeUid 时捕获唯一键冲突并退化为更新。
     */
    public MindmapNode upsertOne(Whiteboard whiteboard, MindmapNodeRequest request) {
        if (request.nodeUid() == null || request.nodeUid().isBlank()) {
            throw ApiException.badRequest("nodeUid 不能为空");
        }
        try {
            return transactionTemplate.execute(status -> upsertInternal(whiteboard, request));
        } catch (DataIntegrityViolationException e) {
            return transactionTemplate.execute(status -> {
                MindmapNode existing = mindmapNodeRepository
                        .findByWhiteboardIdAndNodeUid(whiteboard.getId(), request.nodeUid())
                        .orElseThrow(() -> e);
                apply(existing, request);
                return mindmapNodeRepository.save(existing);
            });
        }
    }

    private MindmapNode upsertInternal(Whiteboard whiteboard, MindmapNodeRequest request) {
        MindmapNode node = mindmapNodeRepository
                .findByWhiteboardIdAndNodeUid(whiteboard.getId(), request.nodeUid())
                .orElseGet(() -> {
                    MindmapNode created = new MindmapNode();
                    created.setWhiteboard(whiteboard);
                    created.setNodeUid(request.nodeUid());
                    return created;
                });
        apply(node, request);
        // saveAndFlush：让唯一键冲突在事务内抛出，以便上层捕获重试
        return mindmapNodeRepository.saveAndFlush(node);
    }

    @Transactional
    public MindmapNodeDto update(Long whiteboardId, String nodeUid, MindmapNodeRequest request) {
        User current = accessService.currentUser();
        accessService.requireWhiteboardMember(whiteboardId, current.getId());
        MindmapNode node = mindmapNodeRepository.findByWhiteboardIdAndNodeUid(whiteboardId, nodeUid)
                .orElseThrow(() -> ApiException.notFound("思维导图节点不存在"));
        apply(node, request);
        mindmapNodeRepository.save(node);
        return toDto(node);
    }

    /** 删除节点并级联删除所有子孙节点 */
    @Transactional
    public void deleteWithDescendants(Long whiteboardId, String nodeUid) {
        User current = accessService.currentUser();
        accessService.requireWhiteboardMember(whiteboardId, current.getId());
        mindmapNodeRepository.findByWhiteboardIdAndNodeUid(whiteboardId, nodeUid)
                .orElseThrow(() -> ApiException.notFound("思维导图节点不存在"));

        List<MindmapNode> all = mindmapNodeRepository.findByWhiteboardId(whiteboardId);
        // 广度优先收集自身及全部子孙 uid
        Set<String> toDelete = new HashSet<>();
        Deque<String> queue = new ArrayDeque<>();
        toDelete.add(nodeUid);
        queue.add(nodeUid);
        while (!queue.isEmpty()) {
            String parent = queue.poll();
            for (MindmapNode node : all) {
                if (parent.equals(node.getParentUid()) && toDelete.add(node.getNodeUid())) {
                    queue.add(node.getNodeUid());
                }
            }
        }
        List<MindmapNode> victims = all.stream()
                .filter(n -> toDelete.contains(n.getNodeUid()))
                .toList();
        mindmapNodeRepository.deleteAll(victims);
    }

    private void apply(MindmapNode node, MindmapNodeRequest request) {
        if (request.parentUid() != null) {
            node.setParentUid(request.parentUid());
        }
        if (request.content() != null) {
            node.setContent(request.content());
        }
        if (request.style() != null) {
            node.setStyle(request.style().isNull() ? null : request.style().toString());
        }
        if (request.collapsed() != null) {
            node.setCollapsed(request.collapsed());
        }
        if (request.sortOrder() != null) {
            node.setSortOrder(request.sortOrder());
        }
    }

    private JsonNode parseJson(String json) {
        try {
            return json == null ? null : objectMapper.readTree(json);
        } catch (Exception e) {
            return null;
        }
    }

    private MindmapNodeDto toDto(MindmapNode node) {
        return new MindmapNodeDto(node.getId(), node.getNodeUid(), node.getParentUid(), node.getContent(),
                parseJson(node.getStyle()), node.getCollapsed(), node.getSortOrder(),
                node.getCreatedAt(), node.getUpdatedAt());
    }
}
