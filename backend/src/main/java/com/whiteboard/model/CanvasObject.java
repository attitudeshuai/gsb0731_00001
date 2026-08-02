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
@Table(name = "canvas_objects",
        uniqueConstraints = @UniqueConstraint(columnNames = {"whiteboard_id", "object_uid"}))
public class CanvasObject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "whiteboard_id", nullable = false)
    private Whiteboard whiteboard;

    @Column(name = "object_uid", nullable = false)
    private String objectUid;

    @Column(name = "type", nullable = false)
    private String type;

    /** 画布对象原始 JSON 串，DB 为 JSON 列 */
    @Column(name = "payload", nullable = false, columnDefinition = "json")
    private String payload;

    @Column(name = "z_index", nullable = false)
    private Integer zIndex = 0;

    @Column(name = "locked", nullable = false)
    private Boolean locked = false;

    @Column(name = "hidden", nullable = false)
    private Boolean hidden = false;

    /** 乐观锁版本号：每次被服务端接受的修改 +1 */
    @Column(name = "version", nullable = false)
    private Long version = 1L;

    /** 字段级版本向量：payload 字段名 → 最后修改该字段时的对象版本，JSON 存储 */
    @Column(name = "field_versions", columnDefinition = "json")
    private String fieldVersions;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.zIndex == null) this.zIndex = 0;
        if (this.locked == null) this.locked = false;
        if (this.hidden == null) this.hidden = false;
        if (this.version == null) this.version = 1L;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
