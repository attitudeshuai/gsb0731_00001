package com.collab.whiteboard.entity;

import io.hypersistence.utils.hibernate.type.json.JsonType;
import jakarta.persistence.*;
import org.hibernate.annotations.Type;

import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "mindmap_nodes",
        uniqueConstraints = @UniqueConstraint(name = "uk_node_uid", columnNames = {"whiteboard_id", "node_uid"}))
public class MindmapNode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "whiteboard_id", nullable = false)
    private Long whiteboardId;

    @Column(name = "node_uid", nullable = false, length = 64)
    private String nodeUid;

    @Column(name = "parent_uid", length = 64)
    private String parentUid;

    @Column(nullable = false, length = 512)
    private String text = "";

    @Column(nullable = false)
    private Boolean collapsed = false;

    @Column(nullable = false, length = 16)
    private String layout = "TREE"; // TREE / FISHBONE

    @Type(JsonType.class)
    @Column(columnDefinition = "json")
    private Map<String, Object> style;

    @Column(name = "order_index", nullable = false)
    private Integer orderIndex = 0;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getWhiteboardId() { return whiteboardId; }
    public void setWhiteboardId(Long whiteboardId) { this.whiteboardId = whiteboardId; }
    public String getNodeUid() { return nodeUid; }
    public void setNodeUid(String nodeUid) { this.nodeUid = nodeUid; }
    public String getParentUid() { return parentUid; }
    public void setParentUid(String parentUid) { this.parentUid = parentUid; }
    public String getText() { return text; }
    public void setText(String text) { this.text = text; }
    public Boolean getCollapsed() { return collapsed; }
    public void setCollapsed(Boolean collapsed) { this.collapsed = collapsed; }
    public String getLayout() { return layout; }
    public void setLayout(String layout) { this.layout = layout; }
    public Map<String, Object> getStyle() { return style; }
    public void setStyle(Map<String, Object> style) { this.style = style; }
    public Integer getOrderIndex() { return orderIndex; }
    public void setOrderIndex(Integer orderIndex) { this.orderIndex = orderIndex; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
