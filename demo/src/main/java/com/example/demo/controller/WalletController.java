package com.example.demo.controller;

import com.example.demo.service.WalletService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/wallet")
public class WalletController {
    private final WalletService walletService;

    public WalletController(WalletService walletService) {
        this.walletService = walletService;
    }


    @PostMapping("/{userId}/add")

    public ResponseEntity<String> addBalance(@PathVariable Long userId, @RequestParam Double amount) {
        if (walletService.addBalance(userId, amount)) {
            return ResponseEntity.ok("\u20C1" + "تم شحن " + amount);
        } else {
            return ResponseEntity.badRequest().body("لم يتم العثور محفظة لهذا الطالب");
        }

    }

    @PostMapping("/{userId}/deduct")
    public ResponseEntity<String> deductBalance(@PathVariable Long userId, @RequestParam Double amount) {
        if (walletService.deductBalance(userId, amount)) {
            return ResponseEntity.ok("\u20C1" + "تم خصم " + amount);
        } else {
            return ResponseEntity.badRequest().body("رصيدك لا يكفي لأتمام هذه العملية أو لايوجد محفظة");
        }

    }

    @PostMapping("/{userId}/create")
    public ResponseEntity<String> createWallet(@PathVariable Long userId) {
        if (walletService.createWallet(userId)) {
            return ResponseEntity.ok("تم انشاء المحفظة الرقمية بنجاح");
        } else {
            return ResponseEntity.badRequest().body("الطالب غير موجودأو يمتلك محفظة مسبقاً");
        }
    }

    @GetMapping("/{userId}/transactions")
    public ResponseEntity<?> getTransactionHistory(@PathVariable Long userId) {
        var transactions = walletService.getTransactionHistory(userId);

        return ResponseEntity.ok(transactions);
    }

    @GetMapping("/{userId}/balance")
    public ResponseEntity<?> getBalance(@PathVariable Long userId) {
        try {
            double balance = walletService.getBalance(userId);
            return ResponseEntity.ok(balance);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

}

