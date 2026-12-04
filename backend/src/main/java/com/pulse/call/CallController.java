package com.pulse.call;

import com.pulse.auth.AuthService;
import com.pulse.auth.User;
import com.pulse.config.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/calls")
public class CallController {

    private final AuthService authService;
    private final CallService callService;

    public CallController(AuthService authService, CallService callService) {
        this.authService = authService;
        this.callService = callService;
    }

    @GetMapping
    public List<CallService.CallResponse> listCalls(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User caller = authService.requireUser(authHeader);
        return callService.getCallHistory(caller);
    }

    @PostMapping
    public CallService.CallResponse startCall(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyHeader,
            @RequestBody StartCallRequest body) {
        User caller = authService.requireUser(authHeader);
        if (body == null || body.listener_id() == null || body.listener_id().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "listener_id is required");
        }
        String key = idempotencyHeader != null && !idempotencyHeader.isBlank()
                ? idempotencyHeader
                : body.idempotency_key();
        return callService.startCall(caller, body.listener_id(), key);
    }

    @PostMapping("/{id}/heartbeat")
    public CallService.CallResponse heartbeat(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable String id) {
        User caller = authService.requireUser(authHeader);
        return callService.heartbeat(caller, id);
    }

    @PostMapping("/{id}/end")
    public CallService.CallResponse endCall(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable String id) {
        User caller = authService.requireUser(authHeader);
        return callService.endCall(caller, id);
    }

    public record StartCallRequest(String listener_id, String idempotency_key) {}
}
