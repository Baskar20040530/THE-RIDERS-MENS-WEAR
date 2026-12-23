package com.elitewear.pos.repository;

import com.elitewear.pos.entity.ReturnItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ReturnItemRepository extends JpaRepository<ReturnItem, Integer> {
    List<ReturnItem> findByReturnId(Integer returnId);
}
