# 实时协作白板与思维导图系统

一个支持多人实时协作的在线白板与思维导图系统。用户可以在白板上自由绘制图形、创建思维导图节点、添加便签，多个用户可同时编辑同一块白板，所有操作通过 WebSocket (STOMP) 实时同步，并支持导出为 PNG / SVG / PDF。

> 需求与约束详见 [`README.md`](./README.md)（原始需求文档）。本文件为工程实现说明。

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Vue 3 (Composition API) + TypeScript + Vite + Pinia + Vue Router |
| 画布渲染 | HTML5 Canvas + Fabric.js |
| 实时通信 | 原生 WebSocket + STOMP (`@stomp/stompjs`)，**未使用 Socket.IO** |
| 后端 | Java 17 + Spring Boot 3.3 + Maven |
| 数据库 | MySQL 8.0 |
| 持久层 | Spring Data JPA (Hibernate) + Hypersistence Utils (JSON 列) |
| 认证 | JWT (jjwt) + Spring Security（无状态） |
| 部署 | Docker + docker-compose（多阶段构建 + Nginx 托管） |

## 关键约束落实情况

- ✅ 前端全部使用 **Composition API**（`<script setup>`），无 Options API。
- ✅ 实时通信使用 **原生 WebSocket + STOMP**，前端 `webSocketFactory: () => new WebSocket(url)`，后端 `registry.addEndpoint("/ws")` 未启用 SockJS。
- ✅ 后端 API 遵循 **RESTful** 规范（资源化 URL、标准 HTTP 方法与状态码）。
- ✅ 画布对象采用 **JSON 序列化存储**（`canvas_objects.data`、`mindmap_nodes.style`、`operation_logs.payload` 均为 MySQL `JSON` 列）。
- ✅ 所有日期时间字段以 **UTC** 存储（JVM 时区强制 UTC、Hibernate `jdbc.time_zone=UTC`、MySQL `default-time-zone=+00:00`、实体使用 `Instant`）。

## 目录结构

```
project-root/
├── README.md                     # 原始需求文档
├── SETUP.md                      # 本文件：工程说明
├── docker-compose.yml            # 根级编排：mysql / backend / frontend
├── Dockerfile.backend            # 后端多阶段构建（Maven -> JRE）
├── Dockerfile.frontend           # 前端多阶段构建（Node -> Nginx）
├── nginx/default.conf            # 前端 Nginx：SPA + /api 与 /ws 反向代理
├── docker-entrypoint-initdb.d/
│   └── 01-init.sql               # MySQL 自动建库建表（UTC / JSON）
├── .dockerignore
├── .gitignore
├── .env.example                  # 环境变量样例
├── backend/                      # Spring Boot 应用
│   ├── pom.xml
│   └── src/main/java/com/collab/whiteboard/
│       ├── config/               # 安全 / JWT / WebSocket 配置
│       ├── controller/           # REST + STOMP 控制器
│       ├── dto/                  # 请求/响应 DTO
│       ├── entity/               # JPA 实体
│       ├── repository/           # Spring Data 仓库
│       ├── security/             # JWT 过滤器与工具
│       ├── service/              # 业务逻辑
│       └── web/                  # 全局异常处理
└── frontend/                     # Vue 3 应用
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── api/                  # axios 客户端 + STOMP 封装
        ├── components/           # AppHeader / MindmapPanel
        ├── composables/          # canvasEngine（Fabric 画布引擎）
        ├── stores/               # Pinia 状态
        ├── views/                # 登录/注册/空间/白板编辑
        ├── router/               # 路由与守卫
        └── utils/                # 导出器与格式化
```

## 一键启动（推荐）

前置条件：安装 Docker 与 Docker Compose。

```bash
cp .env.example .env      # 按需修改密码与 JWT 密钥
docker-compose up -d      # 构建并启动 mysql / backend / frontend
```

启动后访问：**http://localhost:8080**

服务说明：
- `mysql`：数据持久化到 named volume `mysql_data`，通过 `01-init.sql` 自动建库建表，不对宿主机暴露端口。
- `backend`：Spring Boot，多阶段构建，容器内 `8081` 端口，仅在内部网络暴露。
- `frontend`：Nginx 托管构建产物，映射到宿主机 `8080`；`/api` 与 `/ws` 反向代理到 `backend`。

> 除前端 `8080` 外，服务间均通过 Docker 内部网络 `collab_net` 通信，不额外暴露端口。

## 本地开发

### 后端

```bash
cd backend
# 需要本地 MySQL（或先 docker-compose up -d mysql）
mvn spring-boot:run
```

默认连接 `jdbc:mysql://localhost:3306/collab_whiteboard`，可用环境变量覆盖：
`SPRING_DATASOURCE_URL` / `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD` /
`APP_JWT_SECRET` / `APP_JWT_EXPIRATION_MS`。

### 前端

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173，已配置 /api 与 /ws 代理到 8081
```

## REST API 概览

所有业务接口需携带 `Authorization: Bearer <token>`（`/api/auth/*` 除外）。

| 方法 & 路径 | 说明 |
|-------------|------|
| `POST /api/auth/register` | 注册并返回 JWT |
| `POST /api/auth/login` | 登录并返回 JWT |
| `GET /api/users/me` | 当前用户 |
| `GET /api/users/search?q=` | 搜索用户（用于邀请） |
| `GET /api/spaces?search=` | 我的空间列表（可搜索） |
| `POST /api/spaces` | 创建空间 |
| `GET/PUT/DELETE /api/spaces/{id}` | 空间详情 / 更新 / 删除 |
| `GET/POST /api/spaces/{id}/members` | 成员列表 / 邀请 |
| `PUT/DELETE /api/spaces/{id}/members/{userId}` | 改角色 / 移除 |
| `GET/POST /api/spaces/{id}/whiteboards` | 空间下白板列表 / 新建 |
| `GET/PUT/DELETE /api/whiteboards/{id}` | 白板详情 / 更新 / 删除 |
| `GET /api/whiteboards/{id}/objects` | 画布对象列表 |
| `PUT /api/whiteboards/{id}/objects/{uid}` | 新增或更新画布对象（JSON） |
| `DELETE /api/whiteboards/{id}/objects/{uid}` | 删除画布对象 |
| `GET /api/whiteboards/{id}/nodes` | 思维导图节点列表 |
| `PUT /api/whiteboards/{id}/nodes/{uid}` | 新增或更新节点 |
| `DELETE /api/whiteboards/{id}/nodes/{uid}` | 删除节点（含子树） |
| `GET /api/whiteboards/{id}/operations` | 操作历史时间线 |

## 实时协作（WebSocket / STOMP）

- 端点：`ws(s)://<host>/ws`（原生 WebSocket）。
- 订阅：`/topic/whiteboard/{id}` 接收该白板的所有广播事件。
- 发送：
  - `/app/whiteboard/{id}/join` / `/leave` —— 在线状态（在线用户列表）
  - `/app/whiteboard/{id}/cursor` —— 光标位置实时广播
  - `/app/whiteboard/{id}/op` —— 画布/思维导图操作广播（`OBJECT_UPSERT` / `OBJECT_DELETE` / `MINDMAP_UPDATE`）

### 鉴权与授权

STOMP 通道由 `StompAuthChannelInterceptor` 统一守卫（`configureClientInboundChannel` 注册到入站通道）：

- **CONNECT**：校验 STOMP `Authorization: Bearer <jwt>` 连接头，解析并加载用户，将服务端认证得到的 `AuthUser`（含 id / 昵称 / 头像色）绑定到会话；无有效令牌的连接被拒绝。前端通过 `connectHeaders` 携带 JWT（WebSocket 升级请求无法自定义头，故鉴权放在 CONNECT 帧）。
- **SUBSCRIBE / SEND**：对 `/(topic|app)/whiteboard/{id}` 目的地，校验当前用户是否为该白板所属空间成员；非成员无法订阅房间或推送任何帧。
- **操作帧额外校验写权限**：对 `SEND /app/whiteboard/{id}/op`（承载 `OBJECT_UPSERT` / `OBJECT_DELETE` / `MINDMAP_UPDATE`）在成员校验之上再校验 `canWriteWhiteboard`，**VIEWER 的操作帧在 broker 处直接拒绝**，无法被盖章广播给其他人；而订阅、光标（`cursor`）、进出房间（`join`/`leave`）等非变更帧对任意成员放行。
- **广播身份以服务端为准**：`CollaborationController` 的 `userId` / `username` / `avatarColor` 全部取自会话 `Principal`，不再采信客户端 payload 自报字段。

> HTTP 层的 `/ws` 握手仍为 `permitAll`（浏览器无法在 WS 升级请求上设置鉴权头），真正的身份校验在 STOMP CONNECT 帧完成。

### 角色与权限（OWNER / EDITOR / VIEWER）

- 空间信息、白板增删改、画布对象与思维导图节点的**所有写接口**统一经 `requireWriteMember` / `requireWriteAccess` 校验，**VIEWER 被拒绝**（403）。只读接口（列表/详情/历史）仍允许成员访问。
- 前端在白板编辑器中根据当前用户在该空间的角色计算 `canEdit`：VIEWER 隐藏画布工具栏与思维导图的增删改入口、禁用画布交互（`CanvasEngine.setReadOnly`，仅保留缩放/平移浏览）、屏蔽键盘快捷键，并显示「只读」标识。

冲突解决采用简化策略：以对象 `uid` 为粒度进行 last-write-wins 合并（每个对象独立 upsert），配合服务端操作日志用于历史回放。

## 功能模块对照

| 需求模块 | 实现位置 |
|----------|----------|
| 用户与空间管理 | `AuthController` / `SpaceController` / `SpacesView` / `SpaceDetailView` |
| 白板画布（画笔/图形/文本/变换/图层/缩放平移/撤销重做） | `canvasEngine.ts` / `WhiteboardView.vue` |
| 思维导图（增删/折叠/层级/样式/树形·鱼骨布局） | `MindmapPanel.vue` / `MindmapNode` 实体 |
| 便签（彩色卡片/拖拽/文本） | `canvasEngine.buildSticky` + 便签工具 |
| 实时协作（光标/广播/在线列表/历史时间线） | `CollaborationController` / `PresenceService` / `socket.ts` |
| 导出 PNG / SVG / PDF | `utils/exporters.ts` |

## 备注

- 撤销/重做在客户端基于 Fabric JSON 快照栈实现，服务端 `operation_logs` 用于跨会话历史回放。
- 便签的 Markdown 渲染依赖已引入 `marked`，可在便签详情中进一步扩展富文本预览。
