-- 实时协作白板系统数据库初始化脚本
-- 所有时间字段统一按 UTC 存储（由应用层以 Instant/UTC 写入）

CREATE DATABASE IF NOT EXISTS whiteboard
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE whiteboard;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id            BIGINT       PRIMARY KEY AUTO_INCREMENT,
  username      VARCHAR(50)  NOT NULL,
  email         VARCHAR(100) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  created_at    DATETIME(6)  NOT NULL,
  updated_at    DATETIME(6)  NOT NULL,
  UNIQUE KEY uk_users_username (username),
  UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 白板空间表
CREATE TABLE IF NOT EXISTS whiteboard_spaces (
  id         BIGINT       PRIMARY KEY AUTO_INCREMENT,
  name       VARCHAR(100) NOT NULL,
  owner_id   BIGINT       NOT NULL,
  created_at DATETIME(6)  NOT NULL,
  updated_at DATETIME(6)  NOT NULL,
  CONSTRAINT fk_space_owner FOREIGN KEY (owner_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 空间成员关系表
CREATE TABLE IF NOT EXISTS space_members (
  id        BIGINT      PRIMARY KEY AUTO_INCREMENT,
  space_id  BIGINT      NOT NULL,
  user_id   BIGINT      NOT NULL,
  role      VARCHAR(20) NOT NULL DEFAULT 'EDITOR',
  joined_at DATETIME(6) NOT NULL,
  UNIQUE KEY uk_space_user (space_id, user_id),
  CONSTRAINT fk_member_space FOREIGN KEY (space_id) REFERENCES whiteboard_spaces (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 白板表（属于某个空间）
CREATE TABLE IF NOT EXISTS whiteboards (
  id         BIGINT       PRIMARY KEY AUTO_INCREMENT,
  space_id   BIGINT       NOT NULL,
  title      VARCHAR(200) NOT NULL,
  created_by BIGINT       NOT NULL,
  created_at DATETIME(6)  NOT NULL,
  updated_at DATETIME(6)  NOT NULL,
  CONSTRAINT fk_wb_space FOREIGN KEY (space_id) REFERENCES whiteboard_spaces (id) ON DELETE CASCADE,
  CONSTRAINT fk_wb_creator FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 画布对象表（图形/画笔/文本/便签，JSON 序列化存储）
CREATE TABLE IF NOT EXISTS canvas_objects (
  id            BIGINT      PRIMARY KEY AUTO_INCREMENT,
  whiteboard_id BIGINT      NOT NULL,
  object_uid    VARCHAR(64) NOT NULL,
  type          VARCHAR(30) NOT NULL,
  payload       JSON        NOT NULL,
  z_index       INT         NOT NULL DEFAULT 0,
  locked        TINYINT(1)  NOT NULL DEFAULT 0,
  hidden        TINYINT(1)  NOT NULL DEFAULT 0,
  version       BIGINT      NOT NULL DEFAULT 1,
  field_versions JSON       NULL,
  created_at    DATETIME(6) NOT NULL,
  updated_at    DATETIME(6) NOT NULL,
  UNIQUE KEY uk_wb_obj (whiteboard_id, object_uid),
  CONSTRAINT fk_obj_wb FOREIGN KEY (whiteboard_id) REFERENCES whiteboards (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 思维导图节点关系表
CREATE TABLE IF NOT EXISTS mindmap_nodes (
  id            BIGINT       PRIMARY KEY AUTO_INCREMENT,
  whiteboard_id BIGINT       NOT NULL,
  node_uid      VARCHAR(64)  NOT NULL,
  parent_uid    VARCHAR(64)  NULL,
  content       VARCHAR(500) NOT NULL DEFAULT '',
  style         JSON         NULL,
  collapsed     TINYINT(1)   NOT NULL DEFAULT 0,
  sort_order    INT          NOT NULL DEFAULT 0,
  created_at    DATETIME(6)  NOT NULL,
  updated_at    DATETIME(6)  NOT NULL,
  UNIQUE KEY uk_wb_node (whiteboard_id, node_uid),
  CONSTRAINT fk_node_wb FOREIGN KEY (whiteboard_id) REFERENCES whiteboards (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 操作日志（用于撤销/重做和历史回放）
CREATE TABLE IF NOT EXISTS operation_logs (
  id            BIGINT      PRIMARY KEY AUTO_INCREMENT,
  whiteboard_id BIGINT      NOT NULL,
  user_id       BIGINT      NOT NULL,
  op_type       VARCHAR(30) NOT NULL,
  payload       JSON        NOT NULL,
  created_at    DATETIME(6) NOT NULL,
  KEY idx_wb_created (whiteboard_id, created_at),
  CONSTRAINT fk_op_wb FOREIGN KEY (whiteboard_id) REFERENCES whiteboards (id) ON DELETE CASCADE,
  CONSTRAINT fk_op_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
