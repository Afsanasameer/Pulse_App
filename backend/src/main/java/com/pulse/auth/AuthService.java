package com.pulse.auth;

import com.pulse.config.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {
    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final long OTP_TTL_SECONDS = 300;
    public static final String SEEDED_CALLER_PHONE = "+910000000001";

    private record OtpEntry(String code, Instant expiresAt) {}

    private final Clock clock;
    private final boolean devOtpEnabled;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, User> usersByPhone = new ConcurrentHashMap<>();
    private final Map<String, User> usersById = new ConcurrentHashMap<>();
    private final Map<String, OtpEntry> otpsByPhone = new ConcurrentHashMap<>();
    private final Map<String, String> tokensToUserId = new ConcurrentHashMap<>();

    public AuthService(Clock clock) {
        this(clock, true);
    }

    @Autowired
    public AuthService(
            Clock clock,
            @Value("${pulse.auth.dev-otp-enabled:true}") boolean devOtpEnabled) {
        this.clock = clock;
        this.devOtpEnabled = devOtpEnabled;
        User seededCaller = new User("caller-1", SEEDED_CALLER_PHONE, 0);
        usersByPhone.put(SEEDED_CALLER_PHONE, seededCaller);
        usersById.put(seededCaller.getId(), seededCaller);
    }

    public OtpRequestResponse requestOtp(String rawPhone) {
        String phone = normalizePhone(rawPhone);
        String code = String.format("%06d", random.nextInt(1_000_000));
        otpsByPhone.put(phone, new OtpEntry(code, clock.instant().plusSeconds(OTP_TTL_SECONDS)));

        if (devOtpEnabled) {
            log.info("[DEV MOCK SMS] OTP for {} is {} (expires in {}s)", phone, code, OTP_TTL_SECONDS);
            return new OtpRequestResponse("OTP generated (mock SMS)", code, OTP_TTL_SECONDS);
        }
        return new OtpRequestResponse("OTP sent", null, OTP_TTL_SECONDS);
    }

    public OtpVerifyResponse verifyOtp(String rawPhone, String code) {
        String phone = normalizePhone(rawPhone);
        if (code == null || code.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OTP code is required");
        }

        OtpEntry entry = otpsByPhone.get(phone);
        if (entry == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "No OTP requested for this phone");
        }
        if (clock.instant().isAfter(entry.expiresAt())) {
            otpsByPhone.remove(phone);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "OTP expired");
        }
        if (!entry.code().equals(code.trim())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid OTP");
        }

        otpsByPhone.remove(phone);

        User user = usersByPhone.computeIfAbsent(phone, p -> {
            User created = new User("caller-" + UUID.randomUUID().toString().substring(0, 8), p, 0);
            usersById.put(created.getId(), created);
            return created;
        });

        String token = UUID.randomUUID().toString();
        tokensToUserId.put(token, user.getId());

        return new OtpVerifyResponse(token, new UserSummary(user.getId(), user.getPhone(), user.getBalance()));
    }

    public User requireUser(String authorizationHeader) {
        if (authorizationHeader == null || !authorizationHeader.startsWith("Bearer ")) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Missing or invalid Authorization header");
        }
        String token = authorizationHeader.substring("Bearer ".length()).trim();
        String userId = tokensToUserId.get(token);
        if (userId == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid or expired token");
        }
        User user = usersById.get(userId);
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "User not found");
        }
        return user;
    }

    private String normalizePhone(String rawPhone) {
        if (rawPhone == null || rawPhone.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Phone number is required");
        }
        return rawPhone.trim();
    }

    public record OtpRequestResponse(String message, String dev_otp, long expires_in_seconds) {}

    public record UserSummary(String id, String phone, int balance) {}

    public record OtpVerifyResponse(String token, UserSummary user) {}
}
