package com.pulse.auth;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth/otp")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/request")
    public AuthService.OtpRequestResponse requestOtp(@RequestBody OtpRequestBody body) {
        return authService.requestOtp(body != null ? body.phone() : null);
    }

    @PostMapping("/verify")
    public AuthService.OtpVerifyResponse verifyOtp(@RequestBody OtpVerifyBody body) {
        return authService.verifyOtp(
                body != null ? body.phone() : null,
                body != null ? body.code() : null);
    }

    public record OtpRequestBody(String phone) {}

    public record OtpVerifyBody(String phone, String code) {}
}
