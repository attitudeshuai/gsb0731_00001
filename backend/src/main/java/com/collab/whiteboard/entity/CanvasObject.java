package com.collab.whiteboard.entity;

import io.hypersistence.utils.hibernate.type.json.JsonType;
import jakarta.persistence.*;
import org.hibernate.annotations.Type;

import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "canvas_objects",
        uniqueConstraints = @UniqueConstraint(name = "uk_object_uid", columnNames = {"whiteboard_id", "object_uid"}))
public class CanvasObject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "whiteboard_id", nullable = false)
    private Long whiteboardId;

    @Column(name = "object_uid", nullable = false, length = 64)
    private String objectUid;

    @Column(nullable = false, length = 32)
    private String type;

    @Column(name = "layer_index", nullable = false)
    private Integer layerIndex = 0;

    @Column(nullable = false)
    private Boolean locked = false;

    @Column(nullable = false)
    private Boolean hidden = false;

    /** Full serialized object properties stored as MySQL JSON. */
    @Type(JsonType.class)
    @Column(columnDefinition = "json", nullable = false)
    private Map<String, Object> data;

    @Column(name = "created_by")
    private Long createdBy;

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
    public String getObjectUid() { return objectUid; }
    public void setObjectUid(String objectUid) { this.objectUid = objectUid; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public Integer getLayerIndex() { return layerIndex; }
    public void setLayerIndex(Integer layerIndex) { this.layerIndex = layerIndex; }
    public Boolean getLocked() { return locked; }
    public void setLocked(Boolean locked) { this.locked = locked; }
    public Boolean getHidden() { return hidden; }
    public void setHidden(Boolean hidden) { this.hidden = hidden; }
    public Map<String, Object> getData() { return data; }
    public void setData(Map<String, Object> data) { this.data = data; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
