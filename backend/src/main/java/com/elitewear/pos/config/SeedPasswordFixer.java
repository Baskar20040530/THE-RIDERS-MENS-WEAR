package com.elitewear.pos.config;

import com.elitewear.pos.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * One-time safety check: ensures the default seed accounts (admin, manager, cashier)
 * have a valid BCrypt hash matching "password123". Leaves any custom registered users untouched.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class SeedPasswordFixer implements CommandLineRunner {

    private static final Set<String> SEED_USERS = Set.of("admin", "manager", "cashier");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.seed.fix-default-passwords:true}")
    private boolean fixDefaultPasswords;

    @Override
    public void run(String... args) {
        if (!fixDefaultPasswords) {
            return;
        }
        String correctPassword = "password123";
        userRepository.findAll().forEach(user -> {
            if (SEED_USERS.contains(user.getUsername())
                    && !passwordEncoder.matches(correctPassword, user.getPassword())) {
                user.setPassword(passwordEncoder.encode(correctPassword));
                userRepository.save(user);
                log.info("[SeedFix] Repaired BCrypt hash for seed user: {}", user.getUsername());
            }
        });
    }
}
