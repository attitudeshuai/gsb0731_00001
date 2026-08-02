-- ============================================
-- Whiteboard Collaboration System - Database Init
-- MySQL 8.0
-- All datetime fields stored in UTC
-- ============================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE DATABASE IF NOT EXISTS `whiteboard`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `whiteboard`;

-- -------------------------------------------
-- users
-- -------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `email` VARCHAR(100) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `display_name` VARCHAR(100) DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_username` (`username`),
  UNIQUE KEY `uk_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------
-- whiteboard_spaces
-- -------------------------------------------
CREATE TABLE IF NOT EXISTS `whiteboard_spaces` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `description` VARCHAR(500) DEFAULT NULL,
  `owner_id` BIGINT NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_spaces_owner` (`owner_id`),
  CONSTRAINT `fk_spaces_owner` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------
-- space_members
-- -------------------------------------------
CREATE TABLE IF NOT EXISTS `space_members` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `space_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `role` VARCHAR(20) NOT NULL,
  `joined_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_space_user` (`space_id`, `user_id`),
  KEY `idx_members_user` (`user_id`),
  CONSTRAINT `fk_members_space` FOREIGN KEY (`space_id`) REFERENCES `whiteboard_spaces` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_members_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------
-- whiteboards
-- -------------------------------------------
CREATE TABLE IF NOT EXISTS `whiteboards` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `space_id` BIGINT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `content` LONGTEXT DEFAULT NULL,
  `created_by` BIGINT NOT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_whiteboards_space` (`space_id`),
  KEY `idx_whiteboards_creator` (`created_by`),
  CONSTRAINT `fk_whiteboards_space` FOREIGN KEY (`space_id`) REFERENCES `whiteboard_spaces` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_whiteboards_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------
-- canvas_objects
-- -------------------------------------------
CREATE TABLE IF NOT EXISTS `canvas_objects` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `whiteboard_id` BIGINT NOT NULL,
  `object_type` VARCHAR(30) NOT NULL,
  `object_data` LONGTEXT DEFAULT NULL,
  `z_index` INT DEFAULT 0,
  `locked` TINYINT(1) NOT NULL DEFAULT 0,
  `visible` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by` BIGINT DEFAULT NULL,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_canvas_whiteboard` (`whiteboard_id`),
  KEY `idx_canvas_zindex` (`whiteboard_id`, `z_index`),
  CONSTRAINT `fk_canvas_whiteboard` FOREIGN KEY (`whiteboard_id`) REFERENCES `whiteboards` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_canvas_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------
-- mindmap_nodes
-- -------------------------------------------
CREATE TABLE IF NOT EXISTS `mindmap_nodes` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `whiteboard_id` BIGINT NOT NULL,
  `parent_id` BIGINT DEFAULT NULL,
  `node_data` LONGTEXT DEFAULT NULL,
  `position_x` DOUBLE DEFAULT NULL,
  `position_y` DOUBLE DEFAULT NULL,
  `collapsed` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_mindmap_whiteboard` (`whiteboard_id`),
  KEY `idx_mindmap_parent` (`parent_id`),
  CONSTRAINT `fk_mindmap_whiteboard` FOREIGN KEY (`whiteboard_id`) REFERENCES `whiteboards` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mindmap_parent` FOREIGN KEY (`parent_id`) REFERENCES `mindmap_nodes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------
-- operation_logs
-- -------------------------------------------
CREATE TABLE IF NOT EXISTS `operation_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `whiteboard_id` BIGINT NOT NULL,
  `user_id` BIGINT NOT NULL,
  `operation_type` VARCHAR(50) NOT NULL,
  `operation_data` LONGTEXT DEFAULT NULL,
  `timestamp` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_oplog_whiteboard` (`whiteboard_id`, `timestamp`),
  KEY `idx_oplog_user` (`user_id`),
  CONSTRAINT `fk_oplog_whiteboard` FOREIGN KEY (`whiteboard_id`) REFERENCES `whiteboards` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_oplog_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
