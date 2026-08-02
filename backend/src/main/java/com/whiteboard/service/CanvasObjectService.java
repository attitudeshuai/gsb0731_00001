package com.whiteboard.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.whiteboard.dto.CanvasObjectDto;
import com.whiteboard.dto.CanvasObjectRequest;
import com.whiteboard.dto.UpsertResult;
import com.whiteboard.exception.ApiException;
import com.whiteboard.model.CanvasObject;
import com.whiteboard.model.User;
import com.whiteboard.model.Whiteboard;
import com.whiteboard.repository.CanvasObjectRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 画布对象读写。
 * 冲突解决（简化 OT）：
 * - 每个对象有单调递增的 version（服务端权威），每次被接受的修改 +1；
 * - 每个 payload 字段维护「字段版本向量」fieldVersions：该字段最后一次被修改时的对象版本；
 * - 写入携带 baseVersion（客户端基于的版本）。对 changedFields 中的每个字段：
 *   若 fieldVersions[f] <= baseVersion，则自客户端基准以来无人改过该字段，接受写入；
 *   否则该字段已有更新的修改，拒绝本次写入（字段级后写获胜，以服务端接受顺序为准）；
 * - baseVersion 为 null 视为强制覆盖（兼容旧客户端/管理接口）。
 */
@Service
public class CanvasObjectService {

    private final CanvasObjectRepository canvasObjectRepository;
    private final AccessService accessService;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;

    public CanvasObjectService(CanvasObjectRepository canvasObjectRepository,
                               AccessService accessService,
                               ObjectMapper objectMapper,
                               PlatformTransactionManager transactionManager) {
        this.canvasObjectRepository = canvasObjectRepository;
        this.accessService = accessService;
        this.objectMapper = objectMapper;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    /** 全部画布对象按 zIndex 升序，payload 以 JSON 返回 */
    @Transactional(readOnly = true)
    public List<CanvasObjectDto> list(Long whiteboardId) {
        User current = accessService.currentUser();
        accessService.requireWhiteboardMember(whiteboardId, current.getId());
        return canvasObjectRepository.findByWhiteboardIdOrderByZIndexAsc(whiteboardId).stream()
                .map(this::toDto)
                .toList();
    }

    /** 按 objectUid upsert（REST 场景，需鉴权校验成员） */
    public CanvasObjectDto upsert(Long whiteboardId, CanvasObjectRequest request) {
        User current = accessService.currentUser();
        Whiteboard whiteboard = accessService.requireWhiteboardMember(whiteboardId, current.getId());
        return toDto(upsertOne(whiteboard, request).object());
    }

    /**
     * 供 REST 与 WebSocket 复用的 upsert 核心逻辑。
     * 独立事务执行；若与并发请求同时插入同一 objectUid（如 WS 与 REST 兜底并发），
     * 捕获唯一键冲突后重试（此时行已存在，走字段级合并分支）。
     */
    public UpsertResult upsertOne(Whiteboard whiteboard, CanvasObjectRequest request) {
        if (request.objectUid() == null || request.objectUid().isBlank()) {
            throw ApiException.badRequest("objectUid 不能为空");
        }
        try {
            return transactionTemplate.execute(status -> upsertInternal(whiteboard, request));
        } catch (DataIntegrityViolationException e) {
            return transactionTemplate.execute(status -> upsertInternal(whiteboard, request));
        }
    }

    private UpsertResult upsertInternal(Whiteboard whiteboard, CanvasObjectRequest request) {
        CanvasObject existing = canvasObjectRepository
                .findByWhiteboardIdAndObjectUid(whiteboard.getId(), request.objectUid())
                .orElse(null);
        if (existing == null) {
            // 新建：版本从 1 开始，payload 全部字段视为本次变更
            CanvasObject created = new CanvasObject();
            created.setWhiteboard(whiteboard);
            created.setObjectUid(request.objectUid());
            if (request.type() == null) {
                throw ApiException.badRequest("type 不能为空");
            }
            if (request.payload() == null || request.payload().isNull() || !request.payload().isObject()) {
                throw ApiException.badRequest("payload 不能为空");
            }
            created.setType(request.type());
            created.setPayload(request.payload().toString());
            applyMeta(created, request);
            created.setVersion(1L);
            List<String> fields = fieldNames(request.payload());
            Map<String, Long> fv = new LinkedHashMap<>();
            for (String f : fields) {
                fv.put(f, 1L);
            }
            created.setFieldVersions(writeJson(fv));
            return new UpsertResult(canvasObjectRepository.saveAndFlush(created), fields, List.of());
        }
        UpsertResult result = mergeInto(existing, request);
        // saveAndFlush：让唯一键冲突在事务内抛出，以便上层捕获重试
        canvasObjectRepository.saveAndFlush(existing);
        return result;
    }

    /** 版本校验 + 字段级合并，返回被接受/被拒绝的字段清单 */
    private UpsertResult mergeInto(CanvasObject object, CanvasObjectRequest request) {
        long currentVersion = object.getVersion() == null ? 1L : object.getVersion();
        long nextVersion = currentVersion + 1;
        Long baseVersion = request.baseVersion();

        ObjectNode serverPayload = parseObject(object.getPayload());
        Map<String, Long> fv = parseFieldVersions(object.getFieldVersions());

        List<String> fields = (request.changedFields() != null && !request.changedFields().isEmpty())
                ? request.changedFields()
                : (request.payload() != null && request.payload().isObject()
                        ? fieldNames(request.payload())
                        : List.of());

        List<String> accepted = new ArrayList<>();
        List<String> dropped = new ArrayList<>();
        if (request.payload() != null && request.payload().isObject()) {
            for (String f : fields) {
                JsonNode value = request.payload().get(f);
                if (value == null) {
                    continue; // changedFields 声明了但 payload 未携带该字段，忽略
                }
                long fieldVer = fv.getOrDefault(f, 0L);
                if (baseVersion == null || fieldVer <= baseVersion) {
                    // 自客户端基准版本以来该字段无人修改（或强制覆盖），接受
                    serverPayload.set(f, value);
                    fv.put(f, nextVersion);
                    accepted.add(f);
                } else {
                    // 该字段已有更新的修改：字段级后写获胜，拒绝本次写入
                    dropped.add(f);
                }
            }
        }

        object.setPayload(serverPayload.toString());
        object.setFieldVersions(writeJson(fv));
        object.setVersion(nextVersion);
        if (request.type() != null) {
            object.setType(request.type());
        }
        applyMeta(object, request);
        return new UpsertResult(object, accepted, dropped);
    }

    @Transactional
    public CanvasObjectDto update(Long whiteboardId, String objectUid, CanvasObjectRequest request) {
        User current = accessService.currentUser();
        accessService.requireWhiteboardMember(whiteboardId, current.getId());
        CanvasObject object = canvasObjectRepository.findByWhiteboardIdAndObjectUid(whiteboardId, objectUid)
                .orElseThrow(() -> ApiException.notFound("画布对象不存在"));
        UpsertResult result = mergeInto(object, request);
        canvasObjectRepository.save(object);
        return toDto(result.object());
    }

    @Transactional
    public void delete(Long whiteboardId, String objectUid) {
        User current = accessService.currentUser();
        accessService.requireWhiteboardMember(whiteboardId, current.getId());
        canvasObjectRepository.findByWhiteboardIdAndObjectUid(whiteboardId, objectUid)
                .orElseThrow(() -> ApiException.notFound("画布对象不存在"));
        canvasObjectRepository.deleteByWhiteboardIdAndObjectUid(whiteboardId, objectUid);
    }

    /** 元数据（zIndex/locked/hidden）为对象级属性，粗粒度覆盖 */
    private void applyMeta(CanvasObject object, CanvasObjectRequest request) {
        if (request.zIndex() != null) {
            object.setZIndex(request.zIndex());
        }
        if (request.locked() != null) {
            object.setLocked(request.locked());
        }
        if (request.hidden() != null) {
            object.setHidden(request.hidden());
        }
    }

    private List<String> fieldNames(JsonNode node) {
        List<String> names = new ArrayList<>();
        node.fieldNames().forEachRemaining(names::add);
        return names;
    }

    private ObjectNode parseObject(String json) {
        try {
            JsonNode node = objectMapper.readTree(json);
            if (node != null && node.isObject()) {
                return (ObjectNode) node;
            }
        } catch (Exception ignored) {
        }
        return objectMapper.createObjectNode();
    }

    private Map<String, Long> parseFieldVersions(String json) {
        Map<String, Long> fv = new LinkedHashMap<>();
        try {
            JsonNode node = objectMapper.readTree(json);
            if (node != null && node.isObject()) {
                node.fields().forEachRemaining(e -> fv.put(e.getKey(), e.getValue().asLong(0L)));
            }
        } catch (Exception ignored) {
        }
        return fv;
    }

    private String writeJson(Map<String, Long> fv) {
        try {
            return objectMapper.writeValueAsString(fv);
        } catch (Exception e) {
            return "{}";
        }
    }

    private JsonNode parseJson(String json) {
        try {
            return json == null ? null : objectMapper.readTree(json);
        } catch (Exception e) {
            return null;
        }
    }

    private CanvasObjectDto toDto(CanvasObject object) {
        return new CanvasObjectDto(object.getId(), object.getObjectUid(), object.getType(),
                parseJson(object.getPayload()), object.getZIndex(), object.getLocked(), object.getHidden(),
                object.getVersion(),
                object.getCreatedAt(), object.getUpdatedAt());
    }
}
