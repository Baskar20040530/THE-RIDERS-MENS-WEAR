package com.elitewear.pos.controller;

import com.elitewear.pos.entity.Employee;
import com.elitewear.pos.entity.Attendance;
import com.elitewear.pos.repository.EmployeeRepository;
import com.elitewear.pos.repository.AttendanceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/employees")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
@PreAuthorize("hasRole('ADMIN')")
public class EmployeeController {

    private final EmployeeRepository employeeRepository;
    private final AttendanceRepository attendanceRepository;

    @GetMapping
    public List<Employee> getAllEmployees() {
        return employeeRepository.findAll();
    }

    @PostMapping
    public Employee createEmployee(@RequestBody Employee employee) {
        if (employee.getStatus() == null) employee.setStatus("ACTIVE");
        if (employee.getDateOfJoining() == null) employee.setDateOfJoining(LocalDate.now());
        return employeeRepository.save(employee);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Employee> updateEmployee(@PathVariable Integer id, @RequestBody Employee details) {
        return employeeRepository.findById(id)
                .map(employee -> {
                    employee.setName(details.getName());
                    employee.setPhone(details.getPhone());
                    employee.setEmail(details.getEmail());
                    employee.setAddress(details.getAddress());
                    employee.setSalary(details.getSalary());
                    employee.setDesignation(details.getDesignation());
                    employee.setStatus(details.getStatus());
                    return ResponseEntity.ok(employeeRepository.save(employee));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteEmployee(@PathVariable Integer id) {
        return employeeRepository.findById(id)
                .map(emp -> {
                    employeeRepository.delete(emp);
                    return ResponseEntity.ok().build();
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/attendance")
    public List<Attendance> getAttendance(@RequestParam(value = "date", required = false) String dateStr) {
        LocalDate date = dateStr != null ? LocalDate.parse(dateStr) : LocalDate.now();
        return attendanceRepository.findByDate(date);
    }

    @PostMapping("/attendance")
    public ResponseEntity<?> markAttendance(@RequestBody Attendance attendance) {
        if (attendance.getDate() == null) attendance.setDate(LocalDate.now());
        if (attendance.getEmployee() == null || attendance.getEmployee().getId() == null) {
            return ResponseEntity.badRequest().body("Employee ID is required for attendance.");
        }
        Employee emp = employeeRepository.findById(attendance.getEmployee().getId()).orElse(null);
        if (emp == null) {
            return ResponseEntity.badRequest().body("Employee not found.");
        }
        Attendance record = attendanceRepository
                .findByEmployeeIdAndDate(emp.getId(), attendance.getDate())
                .orElseGet(() -> Attendance.builder().employee(emp).date(attendance.getDate()).build());
        record.setCheckIn(attendance.getCheckIn());
        record.setCheckOut(attendance.getCheckOut());
        record.setStatus(attendance.getStatus() != null ? attendance.getStatus() : "PRESENT");
        return ResponseEntity.ok(attendanceRepository.save(record));
    }
}
