# 项目：实时协作白板与思维导图系统

## 项目概述

构建一个支持多人实时协作的在线白板与思维导图系统。用户可以在白板上自由绘制图形、创建思维导图节点、添加便签，多个用户可以同时编辑同一块白板，所有操作通过 WebSocket 实时同步。支持将白板导出为 PNG/SVG/PDF。

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Vue 3 + TypeScript + Vite + Pinia |
| 画布渲染 | HTML5 Canvas API + Fabric.js |
| 实时通信 | WebSocket (原生) |
| 后端 | Java 17 + Spring Boot 3.x + Maven |
| 数据库 | MySQL 8.0 |
| 持久层 | Spring Data JPA (Hibernate) |
| 实时通信后端 | Spring WebSocket (STOMP) |

## 核心功能模块

### 1. 用户与空间管理
- 用户注册/登录（JWT 认证）
- 创建/删除白板空间
- 空间成员邀请与管理
- 空间列表与搜索

### 2. 白板画布
- 自由画笔绘制（支持颜色、粗细、透明度）
- 基础图形库：矩形、圆形、箭头、连线
- 图形选中、拖拽、缩放、旋转
- 文本插入与编辑
- 图层管理（上移/下移/锁定/隐藏）
- 无限画布缩放与平移
- 撤销/重做

### 3. 思维导图
- 从中心节点创建思维导图
- 添加子节点/兄弟节点
- 节点折叠/展开
- 节点拖拽调整层级关系
- 节点样式（颜色、边框、字体）
- 自动布局算法（树形/鱼骨图）

### 4. 便签模块
- 创建彩色便签卡片
- 便签拖拽定位
- Markdown 内容编辑
- 便签颜色分类

### 5. 实时协作
- 多用户光标位置实时显示
- 操作广播与冲突解决（OT/CRDT 简化版）
- 在线用户列表
- 操作历史时间线

### 6. 导出功能
- 导出为 PNG
- 导出为 SVG
- 导出为 PDF

## 数据库核心表设计

```
users               - 用户表
whiteboard_spaces   - 白板空间表
space_members       - 空间成员关系表
whiteboards         - 白板表（属于某个空间）
canvas_objects      - 画布对象表（图形/画笔/文本/便签/思维导图节点）
mindmap_nodes       - 思维导图节点关系表
operation_logs      - 操作日志（用于撤销/重做和历史回放）
```

## 关键约束

- 前端必须使用 Vue 3 Composition API
- 实时通信必须使用原生 WebSocket + STOMP 协议，禁止使用 Socket.IO
- 后端 API 必须符合 RESTful 规范
- 画布对象采用 JSON 序列化存储
- 所有日期时间字段使用 UTC 存储

## Docker 要求

项目必须提供完整的 Docker 化部署方案，使用 `docker-compose.yml` 编排以下服务：

| 服务 | 说明 |
|------|------|
| `mysql` | MySQL 8.0，数据持久化到 named volume |
| `backend` | Spring Boot 应用，多阶段 Dockerfile 构建 |
| `frontend` | Vue 前端，多阶段构建 + Nginx 托管 |

### docker-compose.yml 结构要求

```
project-root/
├── docker-compose.yml          # 根级编排文件
├── Dockerfile.backend           # 后端多阶段构建
├── Dockerfile.frontend          # 前端多阶段构建
├── nginx/
│   └── default.conf             # 前端 Nginx 配置（API 代理到 backend）
└── .dockerignore
```

### 约束

- 后端 Dockerfile 必须使用多阶段构建（Maven 构建阶段 + JRE 运行阶段）
- 前端 Dockerfile 必须使用多阶段构建（Node 构建阶段 + Nginx 运行阶段）
- MySQL 初始化脚本放在 `docker-entrypoint-initdb.d/` 自动建库建表
- `docker-compose up -d` 一键启动全部服务
- 服务间通过 Docker 内部网络通信，不暴露多余端口到宿主机

## .gitignore

```gitignore
# === IDE ===
.idea/
*.iml
.vscode/
*.swp
*.swo
*~

# === Java / Maven ===
target/
*.class
*.jar
*.war
!.mvn/wrapper/maven-wrapper.jar

# === Node / Vue ===
node_modules/
dist/
.vite/
*.local

# === Environment ===
.env
.env.*
!.env.example

# === Docker ===
.dockerignore

# === OS ===
.DS_Store
Thumbs.db
desktop.ini

# === Logs ===
logs/
*.log

# === Temp ===
tmp/
temp/
*.tmp
```
