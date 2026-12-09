package com.example.demo.service;

import com.example.demo.model.Transaction;
import com.example.demo.model.User;
import com.example.demo.model.Wallet;
import com.example.demo.repository.TransactionRepository;
import com.example.demo.repository.TuitionRepository;
import com.example.demo.repository.UserRepository;
import com.example.demo.repository.WalletRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

@Service
public class WalletService {
    private final WalletRepository walletRepository;
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;
    private final TuitionRepository tuitionRepository;

    public WalletService(TuitionRepository tuitionRepository, UserRepository userRepository, TransactionRepository transactionRepository, WalletRepository walletRepository) {
        this.tuitionRepository = tuitionRepository;
        this.userRepository = userRepository;
        this.transactionRepository = transactionRepository;
        this.walletRepository = walletRepository;
    }


    public boolean createWallet(Long userId) {
        Optional<User> optionalUser = userRepository.findById(userId);
        if (optionalUser.isPresent()) {
            if (walletRepository.findByUser_UserId(userId).isPresent()) {
                return false;
            }

            User user = optionalUser.get();
            Wallet newWallet = new Wallet(user, 0.0);
            walletRepository.save(newWallet);
            return true;
        }
        return false;
    }


    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    public boolean addBalance(Long userId, Double amount) {
        if (amount == null || amount <= 0) {
            return false;
        }
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);

        if (optionalWallet.isPresent()) {
            Wallet wallet = optionalWallet.get();
            wallet.setBalance(round2(wallet.getBalance() + amount));
            walletRepository.save(wallet);
            Transaction transaction = new Transaction(wallet, LocalDateTime.now(), "شحن رصيد يدوي بواسطة قسم المالية", "إيداع", round2(amount));
            transactionRepository.save(transaction);
            return true;
        }
        return false;
    }

    public boolean deductBalance(Long userId, Double amount) {
        if (amount == null || amount <= 0) {
            return false;
        }
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);
        if (optionalWallet.isPresent()) {
            Wallet wallet = optionalWallet.get();
            if (wallet.getBalance() >= amount) {
                wallet.setBalance(round2(wallet.getBalance() - amount));
                walletRepository.save(wallet);
                Transaction transaction = new Transaction(wallet, LocalDateTime.now(), "عملية خصم لحجز خدمة", "خصم", round2(amount));
                transactionRepository.save(transaction);
                return true;
            } else {
                return false;
            }
        }
        return false;
    }

    public List<Transaction> getTransactionHistory(Long userId) {
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);

        if (optionalWallet.isPresent()) {
            Long walletId = optionalWallet.get().getWalletId();
            return transactionRepository.findByWallet_WalletId(walletId);
        }
        return Collections.emptyList();
    }

    public double getBalance(Long userId) {
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);
        if (optionalWallet.isEmpty()) {
            throw new RuntimeException("المحفظه غير موجوده");
        }
        return optionalWallet.get().getBalance();
    }


    public boolean refundBalance(Long userId, Double amount) {
        if (amount == null || amount <= 0) {
            return false;
        }
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);

        if (optionalWallet.isPresent()) {
            Wallet wallet = optionalWallet.get();
            wallet.setBalance(round2(wallet.getBalance() + amount));
            walletRepository.save(wallet);
            Transaction transaction = new Transaction(wallet, LocalDateTime.now(), "استرداد الغاء حجز", "استرداد", round2(amount));
            transactionRepository.save(transaction);
            return true;
        }
        return false;
    }

    public boolean creditTutorEarnings(Long userId, Double amount) {
        if (amount == null || amount <= 0) {
            return false;
        }
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);

        if (optionalWallet.isPresent()) {
            Wallet wallet = optionalWallet.get();
            wallet.setBalance(round2(wallet.getBalance() + amount));
            walletRepository.save(wallet);
            Transaction transaction = new Transaction(wallet, LocalDateTime.now(), "أرباح حصة تقوية", "أرباح", round2(amount));
            transactionRepository.save(transaction);
            return true;
        }
        return false;
    }

    public boolean reverseTutorEarnings(Long userId, Double amount) {
        if (amount == null || amount <= 0) {
            return false;
        }
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);

        if (optionalWallet.isPresent()) {
            Wallet wallet = optionalWallet.get();
            if (wallet.getBalance() >= amount) {
                wallet.setBalance(round2(wallet.getBalance() - amount));
                walletRepository.save(wallet);
                Transaction transaction = new Transaction(wallet, LocalDateTime.now(), "إلغاء أرباح حصة ملغاة", "خصم", round2(amount));
                transactionRepository.save(transaction);
                return true;
            }
        }
        return false;
    }

    public boolean payTuition(Long userId, Double amount) {
        if (amount == null || amount <= 0) {
            return false;
        }
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);
        if (optionalWallet.isPresent()) {
            Wallet wallet = optionalWallet.get();
            if (wallet.getBalance() >= amount) {
                wallet.setBalance(round2(wallet.getBalance() - amount));
                walletRepository.save(wallet);
                Transaction transaction = new Transaction(wallet, LocalDateTime.now(), "عملية خصم لسداد رسوم الجامعه", "خصم", round2(amount));
                transactionRepository.save(transaction);
                return true;
            } else {
                return false;
            }
        }
        return false;
    }


    public boolean rewardSmartSwap(Long userId, Double amount) {
        if (amount == null || amount <= 0) {
            return false;
        }
        Optional<Wallet> optionalWallet = walletRepository.findByUser_UserId(userId);

        if (optionalWallet.isPresent()) {
            Wallet wallet = optionalWallet.get();
            wallet.setBalance(round2(wallet.getBalance() + amount));
            walletRepository.save(wallet);
            Transaction transaction = new Transaction(wallet, LocalDateTime.now(), "مكافأة التبادل الذكي", "مكافأة", round2(amount));
            transactionRepository.save(transaction);
            return true;
        }
        return false;
    }


}