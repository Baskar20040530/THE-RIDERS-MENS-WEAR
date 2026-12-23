package com.elitewear.pos.controller;

import com.elitewear.pos.entity.Setting;
import com.elitewear.pos.repository.SettingRepository;
import com.elitewear.pos.service.BackupRestoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
@PreAuthorize("hasRole('ADMIN')")
public class SettingController {

    private final SettingRepository settingRepository;
    private final BackupRestoreService backupRestoreService;

    @GetMapping
    public List<Setting> getAllSettings() {
        return settingRepository.findAll();
    }

    @PostMapping
    public Setting saveSetting(@RequestBody Setting setting) {
        return settingRepository.findBySettingKey(setting.getSettingKey())
                .map(existing -> {
                    existing.setSettingValue(setting.getSettingValue());
                    return settingRepository.save(existing);
                })
                .orElseGet(() -> settingRepository.save(setting));
    }

    @PutMapping
    public List<Setting> saveAllSettings(@RequestBody List<Setting> settings) {
        for (Setting s : settings) {
            saveSetting(s);
        }
        return settingRepository.findAll();
    }

    // -------------------------------------------------------------------------
    // DATABASE BACKUP & RESTORE
    // -------------------------------------------------------------------------
    @GetMapping("/backup")
    public ResponseEntity<byte[]> backupDatabase() {
        try {
            String sql = backupRestoreService.generateBackupSql();
            byte[] sqlBytes = sql.getBytes(StandardCharsets.UTF_8);
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.TEXT_PLAIN);
            headers.setContentDispositionFormData("attachment", "elitewear-pos-backup.sql");
            return ResponseEntity.ok().headers(headers).body(sqlBytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PostMapping("/restore")
    public ResponseEntity<?> restoreDatabase(@RequestParam("file") MultipartFile file) {
        try {
            String sqlContent = new String(file.getBytes(), StandardCharsets.UTF_8);
            backupRestoreService.restoreFromSql(sqlContent);
            return ResponseEntity.ok("Database schema and dataset restored successfully!");
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Failed to restore database from file: " + e.getMessage());
        }
    }
}
