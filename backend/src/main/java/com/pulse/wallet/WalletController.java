package com.pulse.wallet;

import com.pulse.auth.AuthService;
import com.pulse.auth.User;
import com.pulse.config.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/wallet")
public class WalletController {

    private final AuthService authService;
    private final WalletService walletService;

    public WalletController(AuthService authService, WalletService walletService) {
        this.authService = authService;
        this.walletService = walletService;
    }

    @GetMapping
    public WalletResponse getWallet(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireUser(authHeader);
        return new WalletResponse(user.getBalance());
    }

    @GetMapping("/transactions")
    public List<WalletTransaction> getTransactions(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = authService.requireUser(authHeader);
        return walletService.getTransactions(user.getId());
    }

    @PostMapping("/topups")
    public WalletResponse topUp(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody AmountRequest body) {
        User user = authService.requireUser(authHeader);
        if (body == null || body.amount() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Top-up amount must be greater than 0");
        }
        user.credit(body.amount());
        int updatedBalance = user.getBalance();
        walletService.recordTopUp(user.getId(), body.amount(), updatedBalance);
        return new WalletResponse(updatedBalance);
    }

    @PostMapping("/withdrawals")
    public WalletResponse withdraw(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody AmountRequest body) {
        User user = authService.requireUser(authHeader);
        if (body == null || body.amount() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Withdrawal amount must be greater than 0");
        }
        if (!user.tryDebit(body.amount())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient balance for withdrawal");
        }
        int updatedBalance = user.getBalance();
        walletService.recordWithdrawal(user.getId(), body.amount(), updatedBalance);
        return new WalletResponse(updatedBalance);
    }

    public record AmountRequest(int amount) {}

    public record WalletResponse(int balance) {}
}
