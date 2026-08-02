-- Whiteboard database initialization script
-- All timestamp columns use UTC (DATETIME stored as UTC by the application)

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE DATABASE IF NOT EXISTS whiteboard
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE whiteboard;

CREATE TABLE IF NOT EXISTS users (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  username      VARCHAR(64)  NOT NULL,
  email         VARCHAR(128) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name  VARCHAR(128) NULL,
  avatar_color  VARCHAR(16)  NOT NULL DEFAULT '#4f46e5',
  created_at    DATETIME(3)  NOT NULL,
  updated_at    DATETIME(3)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_users_username (username),
  UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS whiteboard_spaces (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  name        VARCHAR(128) NOT NULL,
  description VARCHAR(512) NULL,
  owner_id    BIGINT       NOT NULL,
  created_at  DATETIME(3)  NOT NULL,
  updated_at  DATETIME(3)  NOT NULL,
  PRIMARY KEY (id),
  KEY idx_spaces_owner (owner_id),
  CONSTRAINT fk_spaces_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS space_members (
  id         BIGINT      NOT NULL AUTO_INCREMENT,
  space_id   BIGINT      NOT NULL,
  user_id    BIGINT      NOT NULL,
  role       VARCHAR(16) NOT NULL DEFAULT 'editor',
  created_at DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_space_user (space_id, user_id),
  KEY idx_member_user (user_id),
  CONSTRAINT fk_member_space FOREIGN KEY (space_id) REFERENCES whiteboard_spaces(id) ON DELETE CASCADE,
  CONSTRAINT fk_member_user  FOREIGN KEY (user_id)  REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS whiteboards (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  space_id    BIGINT       NOT NULL,
  title       VARCHAR(255) NOT NULL,
  thumbnail   TEXT         NULL,
  version     BIGINT       NOT NULL DEFAULT 0,
  created_by  BIGINT       NOT NULL,
  created_at  DATETIME(3)  NOT NULL,
  updated_at  DATETIME(3)  NOT NULL,
  PRIMARY KEY (id),
  KEY idx_board_space (space_id),
  CONSTRAINT fk_board_space FOREIGN KEY (space_id) REFERENCES whiteboard_spaces(id) ON DELETE CASCADE,
  CONSTRAINT fk_board_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS canvas_objects (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  whiteboard_id BIGINT     NOT NULL,
  object_id   VARCHAR(64)  NOT NULL,
  object_type VARCHAR(32)  NOT NULL,
  data_json   LONGTEXT     NOT NULL,
  z_index     INT          NOT NULL DEFAULT 0,
  locked      TINYINT(1)   NOT NULL DEFAULT 0,
  visible     TINYINT(1)   NOT NULL DEFAULT 1,
  created_by  BIGINT       NULL,
  created_at  DATETIME(3)  NOT NULL,
  updated_at  DATETIME(3)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_board_object (whiteboard_id, object_id),
  KEY idx_canvas_board (whiteboard_id),
  CONSTRAINT fk_canvas_board FOREIGN KEY (whiteboard_id) REFERENCES whiteboards(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mindmap_nodes (
  id            BIGINT      NOT NULL AUTO_INCREMENT,
  whiteboard_id BIGINT      NOT NULL,
  node_id       VARCHAR(64) NOT NULL,
  parent_id     VARCHAR(64) NULL,
  title         VARCHAR(512) NOT NULL,
  layout        VARCHAR(16) NOT NULL DEFAULT 'tree',
  collapsed     TINYINT(1)  NOT NULL DEFAULT 0,
  sort_order    INT         NOT NULL DEFAULT 0,
  created_at    DATETIME(3) NOT NULL,
  updated_at    DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_mindmap_node (whiteboard_id, node_id),
  KEY idx_mindmap_board (whiteboard_id),
  CONSTRAINT fk_mindmap_board FOREIGN KEY (whiteboard_id) REFERENCES whiteboards(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS operation_logs (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  whiteboard_id BIGINT       NOT NULL,
  user_id       BIGINT       NULL,
  op_type       VARCHAR(32)  NOT NULL,
  object_id     VARCHAR(64)  NULL,
  payload_json  LONGTEXT     NULL,
  version       BIGINT       NOT NULL,
  created_at    DATETIME(3)  NOT NULL,
  PRIMARY KEY (id),
  KEY idx_ops_board (whiteboard_id, version),
  CONSTRAINT fk_ops_board FOREIGN KEY (whiteboard_id) REFERENCES whiteboards(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
