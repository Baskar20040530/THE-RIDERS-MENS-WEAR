package com.elitewear.pos.repository;

import com.elitewear.pos.entity.Setting;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface SettingRepository extends JpaRepository<Setting, Integer> {
    Optional<Setting> findBySettingKey(String settingKey);
}
