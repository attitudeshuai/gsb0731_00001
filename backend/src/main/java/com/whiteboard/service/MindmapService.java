package com.whiteboard.service;

import com.whiteboard.entity.MindmapNode;
import com.whiteboard.exception.ResourceNotFoundException;
import com.whiteboard.repository.MindmapNodeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class MindmapService {

    private final MindmapNodeRepository nodeRepository;

    @Transactional
    public MindmapNode createNode(MindmapNode node) {
        if (node.getCollapsed() == null) {
            node.setCollapsed(false);
        }
        return nodeRepository.save(node);
    }

    @Transactional(readOnly = true)
    public List<MindmapNode> getNodesByWhiteboard(Long whiteboardId) {
        return nodeRepository.findByWhiteboardId(whiteboardId);
    }

    @Transactional(readOnly = true)
    public List<MindmapNode> getChildNodes(Long parentId) {
        return nodeRepository.findByParentId(parentId);
    }

    @Transactional
    public MindmapNode updateNode(Long id, MindmapNode updated) {
        MindmapNode node = nodeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("MindmapNode", id));

        if (updated.getNodeData() != null) {
            node.setNodeData(updated.getNodeData());
        }
        if (updated.getParentId() != null) {
            node.setParentId(updated.getParentId());
        }
        if (updated.getPositionX() != null) {
            node.setPositionX(updated.getPositionX());
        }
        if (updated.getPositionY() != null) {
            node.setPositionY(updated.getPositionY());
        }
        if (updated.getCollapsed() != null) {
            node.setCollapsed(updated.getCollapsed());
        }

        return nodeRepository.save(node);
    }

    @Transactional
    public void deleteNode(Long id) {
        MindmapNode node = nodeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("MindmapNode", id));
        deleteChildrenRecursive(id);
        nodeRepository.delete(node);
    }

    private void deleteChildrenRecursive(Long parentId) {
        List<MindmapNode> children = nodeRepository.findByParentId(parentId);
        for (MindmapNode child : children) {
            deleteChildrenRecursive(child.getId());
            nodeRepository.delete(child);
        }
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getTreeStructure(Long whiteboardId) {
        List<MindmapNode> allNodes = nodeRepository.findByWhiteboardId(whiteboardId);
        Map<Long, List<MindmapNode>> childrenMap = new HashMap<>();
        List<MindmapNode> roots = new ArrayList<>();

        for (MindmapNode node : allNodes) {
            if (node.getParentId() == null) {
                roots.add(node);
            } else {
                childrenMap.computeIfAbsent(node.getParentId(), k -> new ArrayList<>()).add(node);
            }
        }

        List<Map<String, Object>> tree = new ArrayList<>();
        for (MindmapNode root : roots) {
            tree.add(buildNodeTree(root, childrenMap));
        }
        return tree;
    }

    private Map<String, Object> buildNodeTree(MindmapNode node, Map<Long, List<MindmapNode>> childrenMap) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", node.getId());
        map.put("whiteboardId", node.getWhiteboardId());
        map.put("parentId", node.getParentId());
        map.put("nodeData", node.getNodeData());
        map.put("positionX", node.getPositionX());
        map.put("positionY", node.getPositionY());
        map.put("collapsed", node.getCollapsed());
        map.put("createdAt", node.getCreatedAt());
        map.put("updatedAt", node.getUpdatedAt());

        List<MindmapNode> children = childrenMap.getOrDefault(node.getId(), List.of());
        List<Map<String, Object>> childTrees = new ArrayList<>();
        for (MindmapNode child : children) {
            childTrees.add(buildNodeTree(child, childrenMap));
        }
        map.put("children", childTrees);
        return map;
    }
}
