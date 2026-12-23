package com.elitewear.pos.controller;

import com.elitewear.pos.entity.Expense;
import com.elitewear.pos.repository.ExpenseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/expenses")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
@PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
public class ExpenseController {

    private final ExpenseRepository expenseRepository;

    @GetMapping
    public List<Expense> getAllExpenses() {
        return expenseRepository.findAll();
    }

    @PostMapping
    public Expense createExpense(@RequestBody Expense expense) {
        if (expense.getExpenseDate() == null) {
            expense.setExpenseDate(java.time.LocalDate.now());
        }
        return expenseRepository.save(expense);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Expense> updateExpense(@PathVariable Integer id, @RequestBody Expense details) {
        return expenseRepository.findById(id)
                .map(expense -> {
                    expense.setCategory(details.getCategory());
                    expense.setAmount(details.getAmount());
                    expense.setDescription(details.getDescription());
                    expense.setPaymentMethod(details.getPaymentMethod());
                    expense.setVendor(details.getVendor());
                    expense.setExpenseDate(details.getExpenseDate());
                    return ResponseEntity.ok(expenseRepository.save(expense));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteExpense(@PathVariable Integer id) {
        return expenseRepository.findById(id)
                .map(exp -> {
                    expenseRepository.delete(exp);
                    return ResponseEntity.ok().build();
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
