package com.pulse.wallet;

import java.time.Instant;

public record WalletTransaction(
        String id,
        String type,
        int amount,
        int balance_after,
        String description,
        Instant created_at
) {}
