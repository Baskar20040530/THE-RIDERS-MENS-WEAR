package com.elitewear.pos.controller;

import com.elitewear.pos.config.ClientIpUtil;
import com.elitewear.pos.config.JwtTokenProvider;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import com.elitewear.pos.dto.LoginRequest;
import com.elitewear.pos.dto.LoginResponse;
import com.elitewear.pos.dto.RegisterRequest;
import com.elitewear.pos.entity.AuditLog;
import com.elitewear.pos.entity.Role;
import com.elitewear.pos.entity.User;
import com.elitewear.pos.repository.AuditLogRepository;
import com.elitewear.pos.repository.RoleRepository;
import com.elitewear.pos.repository.UserRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider tokenProvider;
    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    @PostMapping("/login")
    public ResponseEntity<?> authenticateUser(@Valid @RequestBody LoginRequest loginRequest, HttpServletRequest request) {
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            loginRequest.getUsername(),
                            loginRequest.getPassword()
                    )
            );
        } catch (org.springframework.security.core.AuthenticationException ex) {
            Map<String, String> error = new HashMap<>();
            error.put("message", "Invalid username or password");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error);
        }

        SecurityContextHolder.getContext().setAuthentication(authentication);
        User user = (User) authentication.getPrincipal();

        String jwt = tokenProvider.generateToken(user.getUsername(), user.getRole().getName());

        // Audit Log Entry
        auditLogRepository.save(AuditLog.builder()
                .user(user)
                .action("LOGIN")
                .targetModule("Authentication")
                .details("User logged in successfully")
                .ipAddress(ClientIpUtil.resolveClientIp(request))
                .build());

        return ResponseEntity.ok(LoginResponse.builder()
                .token(jwt)
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .role(user.getRole().getName())
                .build());
    }

    @PostMapping("/register")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> registerUser(@Valid @RequestBody RegisterRequest registerRequest,
                                          Authentication authentication,
                                          HttpServletRequest request) {
        if (userRepository.findByUsername(registerRequest.getUsername()).isPresent()) {
            Map<String, String> error = new HashMap<>();
            error.put("message", "Username is already taken. Please choose another.");
            return ResponseEntity.status(HttpStatus.CONFLICT).body(error);
        }

        // Always create new staff accounts with the lowest-privilege role (ROLE_CASHIER)
        Role defaultRole = roleRepository.findByName("ROLE_CASHIER")
                .orElseThrow(() -> new RuntimeException("Default role not found"));

        User newUser = User.builder()
                .username(registerRequest.getUsername())
                .email(registerRequest.getEmail())
                .password(passwordEncoder.encode(registerRequest.getPassword()))
                .phone(registerRequest.getPhone())
                .role(defaultRole)
                .status("ACTIVE")
                .build();

        User savedUser = userRepository.save(newUser);
        User actingAdmin = (authentication != null && authentication.getPrincipal() instanceof User u) ? u : null;

        auditLogRepository.save(AuditLog.builder()
                .user(actingAdmin != null ? actingAdmin : savedUser)
                .action("REGISTER")
                .targetModule("Authentication")
                .details("Admin registered new user: " + savedUser.getUsername() + " (" + defaultRole.getName() + ")")
                .ipAddress(ClientIpUtil.resolveClientIp(request))
                .build());

        Map<String, Object> response = new HashMap<>();
        response.put("id", savedUser.getId());
        response.put("username", savedUser.getUsername());
        response.put("email", savedUser.getEmail());
        response.put("role", savedUser.getRole().getName());
        response.put("status", savedUser.getStatus());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated"));
        }
        Map<String, Object> details = new HashMap<>();
        details.put("id", user.getId());
        details.put("username", user.getUsername());
        details.put("email", user.getEmail());
        details.put("role", user.getRole().getName());
        details.put("status", user.getStatus());
        return ResponseEntity.ok(details);
    }
}
