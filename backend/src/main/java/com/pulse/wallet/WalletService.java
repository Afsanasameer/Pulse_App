package com.pulse.wallet;

import org.springframework.stereotype.Service;

import java.time.Clock;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class WalletService {

    private final Clock clock;
    private final Map<String, List<WalletTransaction>> transactionsByUser = new ConcurrentHashMap<>();

    public WalletService(Clock clock) {
        this.clock = clock;
    }

    public void recordTopUp(String userId, int amount, int balanceAfter) {
        add(userId, new WalletTransaction(
                "txn-" + UUID.randomUUID().toString().substring(0, 8),
                "TOPUP",
                amount,
                balanceAfter,
                "Wallet top-up (Mock)",
                clock.instant()
        ));
    }

    public void recordWithdrawal(String userId, int amount, int balanceAfter) {
        add(userId, new WalletTransaction(
                "txn-" + UUID.randomUUID().toString().substring(0, 8),
                "WITHDRAWAL",
                -amount,
                balanceAfter,
                "Wallet withdrawal (Mock)",
                clock.instant()
        ));
    }

    public void recordCallCharge(String userId, int amount, int balanceAfter, String listenerName, long minuteNumber) {
        add(userId, new WalletTransaction(
                "txn-" + UUID.randomUUID().toString().substring(0, 8),
                "CALL_CHARGE",
                -amount,
                balanceAfter,
                "Call with " + listenerName + " (min " + minuteNumber + ")",
                clock.instant()
        ));
    }

    public List<WalletTransaction> getTransactions(String userId) {
        List<WalletTransaction> list = transactionsByUser.get(userId);
        if (list == null) {
            return List.of();
        }
        synchronized (list) {
            List<WalletTransaction> reversed = new ArrayList<>(list);
            Collections.reverse(reversed);
            return reversed;
        }
    }

    private void add(String userId, WalletTransaction txn) {
        List<WalletTransaction> list = transactionsByUser.computeIfAbsent(
                userId,
                k -> Collections.synchronizedList(new ArrayList<>())
        );
        list.add(txn);
    }
}
