package com.elitewear.pos.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import javax.sql.DataSource;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BackupRestoreService {

    private final DataSource dataSource;

    public String generateBackupSql() throws Exception {
        StringBuilder sql = new StringBuilder();
        sql.append("-- EliteWear POS Database Backup SQL\n");
        sql.append("SET FOREIGN_KEY_CHECKS = 0;\n\n");

        try (Connection conn = dataSource.getConnection()) {
            DatabaseMetaData metaData = conn.getMetaData();
            String catalog = conn.getCatalog();
            
            // Get all user tables
            List<String> tables = new ArrayList<>();
            try (ResultSet rs = metaData.getTables(catalog, null, "%", new String[]{"TABLE"})) {
                while (rs.next()) {
                    String tableName = rs.getString("TABLE_NAME");
                    // Exclude any system or internal tables if any
                    tables.add(tableName);
                }
            }

            for (String table : tables) {
                String safeTable = table.replace("`", "``");
                sql.append("-- Table: ").append(safeTable).append("\n");

                // Get CREATE TABLE DDL
                try (Statement stmt = conn.createStatement();
                     ResultSet rs = stmt.executeQuery("SHOW CREATE TABLE `" + safeTable + "`")) {
                    if (rs.next()) {
                        String createTableDdl = rs.getString(2);
                        sql.append("DROP TABLE IF EXISTS `").append(safeTable).append("`;\n");
                        sql.append(createTableDdl).append(";\n\n");
                    }
                }

                // Get table insert data
                try (Statement stmt = conn.createStatement();
                     ResultSet rs = stmt.executeQuery("SELECT * FROM `" + safeTable + "`")) {
                    ResultSetMetaData rsMeta = rs.getMetaData();
                    int colCount = rsMeta.getColumnCount();

                    while (rs.next()) {
                        sql.append("INSERT INTO `").append(safeTable).append("` VALUES (");
                        for (int i = 1; i <= colCount; i++) {
                            Object val = rs.getObject(i);
                            if (val == null) {
                                sql.append("NULL");
                            } else if (val instanceof Number || val instanceof Boolean) {
                                sql.append(val);
                            } else {
                                // Escape single quotes in string/date
                                String escaped = val.toString().replace("'", "''").replace("\\", "\\\\");
                                sql.append("'").append(escaped).append("'");
                            }
                            if (i < colCount) {
                                sql.append(", ");
                            }
                        }
                        sql.append(");\n");
                    }
                    sql.append("\n");
                }
            }
        }

        sql.append("SET FOREIGN_KEY_CHECKS = 1;\n");
        return sql.toString();
    }

    public void restoreFromSql(String sqlContent) throws Exception {
        try (Connection conn = dataSource.getConnection()) {
            conn.setAutoCommit(false);
            try (Statement stmt = conn.createStatement()) {
                // Split statement block by semicolon + newline or carriage return
                String[] queries = sqlContent.split(";\\r?\\n");
                for (String q : queries) {
                    String trimmed = q.trim();
                    if (!trimmed.isEmpty() && !trimmed.startsWith("--")) {
                        try {
                            stmt.execute(trimmed);
                        } catch (SQLException e) {
                            // Rollback on any failure
                            conn.rollback();
                            throw new RuntimeException("Error executing statement during restore: " + trimmed + " | Error: " + e.getMessage(), e);
                        }
                    }
                }
                conn.commit();
            } catch (Exception e) {
                conn.rollback();
                throw e;
            } finally {
                conn.setAutoCommit(true);
            }
        }
    }
}
