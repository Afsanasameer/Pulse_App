package com.pulse;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class PulseApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void unauthenticatedWalletRequestIsRejected() throws Exception {
        mockMvc.perform(get("/wallet"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").exists());
    }

    @Test
    void fullCallLifecycleWorksOverHttp() throws Exception {
        // 1. Request OTP
        MvcResult otpRes = mockMvc.perform(post("/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"+910000000001\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dev_otp").isString())
                .andReturn();

        String devOtp = objectMapper.readTree(otpRes.getResponse().getContentAsString())
                .get("dev_otp").asText();

        // 2. Verify OTP
        MvcResult verifyRes = mockMvc.perform(post("/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"+910000000001\",\"code\":\"" + devOtp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.user.balance").value(0))
                .andReturn();

        String token = objectMapper.readTree(verifyRes.getResponse().getContentAsString())
                .get("token").asText();

        // 3. List listeners
        mockMvc.perform(get("/listeners"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("listener-asha"))
                .andExpect(jsonPath("$[0].name").value("Asha"));

        // 4. Top up ₹5
        mockMvc.perform(post("/wallet/topups")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.balance").value(5));

        // 5. Start call
        MvcResult startRes = mockMvc.perform(post("/calls")
                        .header("Authorization", "Bearer " + token)
                        .header("Idempotency-Key", "http-tap-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"listener_id\":\"listener-asha\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("active"))
                .andExpect(jsonPath("$.total_charged").value(1))
                .andExpect(jsonPath("$.balance").value(4))
                .andReturn();

        JsonNode callJson = objectMapper.readTree(startRes.getResponse().getContentAsString());
        String callId = callJson.get("id").asText();

        // 6. Heartbeat
        mockMvc.perform(post("/calls/" + callId + "/heartbeat")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total_charged").value(1))
                .andExpect(jsonPath("$.balance").value(4));

        // 7. End call
        mockMvc.perform(post("/calls/" + callId + "/end")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ended"))
                .andExpect(jsonPath("$.end_reason").value("user_hangup"));

        // 8. Verify call history & wallet transactions
        mockMvc.perform(get("/calls")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(callId))
                .andExpect(jsonPath("$[0].total_charged").value(1));

        mockMvc.perform(get("/wallet/transactions")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].type").value("CALL_CHARGE"))
                .andExpect(jsonPath("$[0].amount").value(-1))
                .andExpect(jsonPath("$[1].type").value("TOPUP"))
                .andExpect(jsonPath("$[1].amount").value(5));
    }
}
