package com.elitewear.pos.repository;

import com.elitewear.pos.entity.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLog, Integer> {
    List<AuditLog> findFirst50ByOrderByCreatedAtDesc();
}
