package com.whiteboard.repository;

import com.whiteboard.model.WhiteboardSpace;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface WhiteboardSpaceRepository extends JpaRepository<WhiteboardSpace, Long> {

    /** 查询某用户加入的空间，支持按名称不区分大小写模糊搜索 */
    @Query("select s from WhiteboardSpace s join SpaceMember m on m.space.id = s.id "
            + "where m.user.id = :userId "
            + "and (:keyword is null or lower(s.name) like lower(concat('%', :keyword, '%'))) "
            + "order by s.createdAt desc")
    List<WhiteboardSpace> findByMember(@Param("userId") Long userId, @Param("keyword") String keyword);
}
