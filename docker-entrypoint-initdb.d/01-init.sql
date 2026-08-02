-- =====================================================================
-- Real-time Collaborative Whiteboard & Mind Map — Schema Initialization
-- All DATETIME fields are stored in UTC (server timezone forced to +00:00).
-- Canvas object payloads are stored as JSON.
-- =====================================================================

SET time_zone = '+00:00';

CREATE DATABASE IF NOT EXISTS collab_whiteboard
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE collab_whiteboard;

-- ---------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    username      VARCHAR(64)  NOT NULL,
    email         VARCHAR(128) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name  VARCHAR(128) NOT NULL,
    avatar_color  VARCHAR(16)  NOT NULL DEFAULT '#4C6EF5',
    created_at    DATETIME     NOT NULL,
    updated_at    DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_username (username),
    UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- whiteboard_spaces
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS whiteboard_spaces (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(128) NOT NULL,
    description VARCHAR(512) NULL,
    owner_id    BIGINT       NOT NULL,
    created_at  DATETIME     NOT NULL,
    updated_at  DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_spaces_owner (owner_id),
    CONSTRAINT fk_spaces_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- space_members
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS space_members (
    id        BIGINT      NOT NULL AUTO_INCREMENT,
    space_id  BIGINT      NOT NULL,
    user_id   BIGINT      NOT NULL,
    role      VARCHAR(16) NOT NULL DEFAULT 'EDITOR', -- OWNER / EDITOR / VIEWER
    joined_at DATETIME    NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_member (space_id, user_id),
    KEY idx_member_user (user_id),
    CONSTRAINT fk_member_space FOREIGN KEY (space_id) REFERENCES whiteboard_spaces (id) ON DELETE CASCADE,
    CONSTRAINT fk_member_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- whiteboards (belong to a space)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS whiteboards (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    space_id    BIGINT       NOT NULL,
    title       VARCHAR(128) NOT NULL,
    background  VARCHAR(16)  NOT NULL DEFAULT '#FFFFFF',
    created_at  DATETIME     NOT NULL,
    updated_at  DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_wb_space (space_id),
    CONSTRAINT fk_wb_space FOREIGN KEY (space_id) REFERENCES whiteboard_spaces (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- canvas_objects (shapes / brush / text / sticky note / mindmap node)
-- data column stores full object as JSON.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS canvas_objects (
    id           BIGINT      NOT NULL AUTO_INCREMENT,
    whiteboard_id BIGINT     NOT NULL,
    object_uid   VARCHAR(64) NOT NULL,   -- client-generated stable id
    type         VARCHAR(32) NOT NULL,   -- RECT / CIRCLE / ARROW / LINE / PATH / TEXT / STICKY / MINDMAP_NODE / IMAGE
    layer_index  INT         NOT NULL DEFAULT 0,
    locked       TINYINT(1)  NOT NULL DEFAULT 0,
    hidden       TINYINT(1)  NOT NULL DEFAULT 0,
    data         JSON        NOT NULL,   -- serialized fabric object props
    created_by   BIGINT      NULL,
    created_at   DATETIME    NOT NULL,
    updated_at   DATETIME    NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_object_uid (whiteboard_id, object_uid),
    KEY idx_obj_wb (whiteboard_id),
    CONSTRAINT fk_obj_wb FOREIGN KEY (whiteboard_id) REFERENCES whiteboards (id) ON DELETE CASCADE,
    CONSTRAINT fk_obj_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- mindmap_nodes (tree relationships)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mindmap_nodes (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    whiteboard_id BIGINT      NOT NULL,
    node_uid      VARCHAR(64) NOT NULL,
    parent_uid    VARCHAR(64) NULL,
    text          VARCHAR(512) NOT NULL DEFAULT '',
    collapsed     TINYINT(1)  NOT NULL DEFAULT 0,
    layout        VARCHAR(16) NOT NULL DEFAULT 'TREE', -- TREE / FISHBONE
    style         JSON        NULL,
    order_index   INT         NOT NULL DEFAULT 0,
    created_at    DATETIME    NOT NULL,
    updated_at    DATETIME    NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_node_uid (whiteboard_id, node_uid),
    KEY idx_node_wb (whiteboard_id),
    KEY idx_node_parent (whiteboard_id, parent_uid),
    CONSTRAINT fk_node_wb FOREIGN KEY (whiteboard_id) REFERENCES whiteboards (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- operation_logs (undo/redo + history replay)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS operation_logs (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    whiteboard_id BIGINT      NOT NULL,
    user_id       BIGINT      NULL,
    seq           BIGINT      NOT NULL,   -- monotonically increasing per whiteboard
    op_type       VARCHAR(32) NOT NULL,   -- ADD / UPDATE / DELETE / etc.
    payload       JSON        NOT NULL,   -- before/after snapshot for reversibility
    created_at    DATETIME    NOT NULL,
    PRIMARY KEY (id),
    KEY idx_log_wb_seq (whiteboard_id, seq),
    CONSTRAINT fk_log_wb FOREIGN KEY (whiteboard_id) REFERENCES whiteboards (id) ON DELETE CASCADE,
    CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
