package com.whiteboard.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "mindmap_nodes",
        uniqueConstraints = @UniqueConstraint(columnNames = {"whiteboard_id", "node_uid"}))
public class MindmapNode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "whiteboard_id", nullable = false)
    private Whiteboard whiteboard;

    @Column(name = "node_uid", nullable = false)
    private String nodeUid;

    /** 父节点 uid，根节点为 null */
    @Column(name = "parent_uid")
    private String parentUid;

    @Column(name = "content")
    private String content = "";

    /** 节点样式原始 JSON 串，可为空 */
    @Column(name = "style", columnDefinition = "json")
    private String style;

    @Column(name = "collapsed", nullable = false)
    private Boolean collapsed = false;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.content == null) this.content = "";
        if (this.collapsed == null) this.collapsed = false;
        if (this.sortOrder == null) this.sortOrder = 0;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
