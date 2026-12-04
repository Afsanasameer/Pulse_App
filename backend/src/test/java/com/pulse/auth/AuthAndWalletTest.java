package com.pulse.auth;

import com.pulse.config.ApiException;
import com.pulse.wallet.WalletController;
import com.pulse.wallet.WalletService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AuthAndWalletTest {

    private MutableClock clock;
    private AuthService authService;
    private WalletController walletController;

    @BeforeEach
    void setUp() {
        clock = new MutableClock(Instant.parse("2026-12-04T10:00:00Z"));
        authService = new AuthService(clock, true);
        walletController = new WalletController(authService, new WalletService(clock));
    }

    @Test
    void invalidOtpIsRejected() {
        authService.requestOtp("+910000000001");

        ApiException ex = assertThrows(
                ApiException.class,
                () -> authService.verifyOtp("+910000000001", "000000")
        );
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void expiredOtpIsRejected() {
        AuthService.OtpRequestResponse req = authService.requestOtp("+910000000001");
        clock.advanceSeconds(301);

        ApiException ex = assertThrows(
                ApiException.class,
                () -> authService.verifyOtp("+910000000001", req.dev_otp())
        );
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void reusedOtpIsRejected() {
        AuthService.OtpRequestResponse req = authService.requestOtp("+910000000001");
        AuthService.OtpVerifyResponse first = authService.verifyOtp("+910000000001", req.dev_otp());
        assertNotNull(first.token());

        ApiException ex = assertThrows(
                ApiException.class,
                () -> authService.verifyOtp("+910000000001", req.dev_otp())
        );
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void invalidTopUpAmountIsRejected() {
        AuthService.OtpRequestResponse req = authService.requestOtp("+910000000001");
        String token = authService.verifyOtp("+910000000001", req.dev_otp()).token();
        String authHeader = "Bearer " + token;

        ApiException zeroEx = assertThrows(
                ApiException.class,
                () -> walletController.topUp(authHeader, new WalletController.AmountRequest(0))
        );
        assertEquals(HttpStatus.BAD_REQUEST, zeroEx.getStatus());

        ApiException negEx = assertThrows(
                ApiException.class,
                () -> walletController.topUp(authHeader, new WalletController.AmountRequest(-5))
        );
        assertEquals(HttpStatus.BAD_REQUEST, negEx.getStatus());
    }

    @Test
    void withdrawalReducesBalanceAndRejectsOverdraw() {
        AuthService.OtpRequestResponse req = authService.requestOtp("+910000000001");
        String token = authService.verifyOtp("+910000000001", req.dev_otp()).token();
        String authHeader = "Bearer " + token;

        walletController.topUp(authHeader, new WalletController.AmountRequest(10));
        WalletController.WalletResponse afterWithdraw = walletController.withdraw(
                authHeader,
                new WalletController.AmountRequest(4)
        );
        assertEquals(6, afterWithdraw.balance());

        ApiException overdraw = assertThrows(
                ApiException.class,
                () -> walletController.withdraw(authHeader, new WalletController.AmountRequest(7))
        );
        assertEquals(HttpStatus.BAD_REQUEST, overdraw.getStatus());
        assertEquals(6, walletController.getWallet(authHeader).balance());
    }

    @Test
    void devOtpIsHiddenWhenDevModeDisabled() {
        AuthService prodAuth = new AuthService(clock, false);
        AuthService.OtpRequestResponse res = prodAuth.requestOtp("+910000000001");
        assertNull(res.dev_otp());
    }

    private static final class MutableClock extends Clock {
        private Instant instant;

        private MutableClock(Instant initial) {
            this.instant = initial;
        }

        void advanceSeconds(long seconds) {
            this.instant = this.instant.plusSeconds(seconds);
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return instant;
        }
    }
}
