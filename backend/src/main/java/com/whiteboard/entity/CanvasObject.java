package com.whiteboard.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;

@Entity
@Table(name = "canvas_objects",
        uniqueConstraints = @UniqueConstraint(name = "uk_board_object", columnNames = {"whiteboard_id", "object_id"}))
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CanvasObject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "whiteboard_id", nullable = false)
    private Long whiteboardId;

    @Column(name = "object_id", nullable = false, length = 64)
    private String objectId;

    @Column(name = "object_type", nullable = false, length = 32)
    private String objectType;

    @Column(name = "data_json", nullable = false, columnDefinition = "LONGTEXT")
    private String dataJson;

    @Column(name = "z_index", nullable = false)
    @Builder.Default
    private Integer zIndex = 0;

    @Column(nullable = false)
    @Builder.Default
    private Boolean locked = false;

    @Column(nullable = false)
    @Builder.Default
    private Boolean visible = true;

    @Column(name = "created_by")
    private Long createdBy;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
