package com.clauseflow.backend.controller;

import com.clauseflow.backend.entity.HookPointSetting;
import com.clauseflow.backend.entity.Webhook;
import com.clauseflow.backend.repository.HookPointSettingRepository;
import com.clauseflow.backend.repository.WebhookRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/webhooks")
public class WebhookController {

    private static final long SETTINGS_ID = 1L;
    private static final Map<String, Boolean> DEFAULT_EVENTS = Map.of(
            "contract.created", true,
            "contract.approved", true,
            "contract.executed", true,
            "renewal.upcoming", true,
            "role.updated", false
    );

    private final WebhookRepository webhookRepository;
    private final HookPointSettingRepository settingRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public WebhookController(
            WebhookRepository webhookRepository,
            HookPointSettingRepository settingRepository
    ) {
        this.webhookRepository = webhookRepository;
        this.settingRepository = settingRepository;
    }

    public record CreateWebhookRequest(
            @NotBlank(message = "Event type is required.")
            @Size(max = 100, message = "Event type must be at most 100 characters.")
            String eventType,

            @NotBlank(message = "Target URL is required.")
            @Size(max = 500, message = "Target URL must be at most 500 characters.")
            @Pattern(regexp = "^https?://.+", message = "Target URL must start with http:// or https://.")
            String targetUrl
    ) {}

    public record WebhookResponse(
            Long id,
            String eventType,
            String targetUrl,
            boolean active,
            String createdByEmail,
            Instant createdAt
    ) {
        public static WebhookResponse from(Webhook webhook) {
            return new WebhookResponse(
                    webhook.getId(),
                    webhook.getEventType(),
                    webhook.getTargetUrl(),
                    webhook.isActive(),
                    webhook.getCreatedByEmail(),
                    webhook.getCreatedAt()
            );
        }
    }

    public record HookPointSettingsRequest(
            Map<String, Boolean> enabledEvents,
            @Size(max = 500, message = "Webhook endpoint URL must be at most 500 characters.")
            String targetUrl
    ) {}

    public record HookPointSettingsResponse(
            Map<String, Boolean> enabledEvents,
            String targetUrl,
            String updatedByEmail,
            Instant updatedAt
    ) {}

    public record TestWebhookRequest(
            @NotBlank(message = "Event type is required.")
            String eventType,
            String targetUrl,
            Map<String, Object> payload
    ) {}

    public record TestWebhookResponse(
            boolean ok,
            int statusCode,
            String message,
            String targetUrl,
            Instant sentAt
    ) {}

    @PostMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<WebhookResponse> registerWebhook(
            @Valid @RequestBody CreateWebhookRequest request,
            Authentication authentication
    ) {
        Webhook webhook = new Webhook();
        webhook.setEventType(request.eventType().trim());
        webhook.setTargetUrl(request.targetUrl().trim());
        webhook.setActive(true);
        webhook.setCreatedByEmail(authentication.getName());

        Webhook saved = webhookRepository.save(webhook);
        return ResponseEntity.status(HttpStatus.CREATED).body(WebhookResponse.from(saved));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<WebhookResponse>> listWebhooks() {
        List<WebhookResponse> webhooks = webhookRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(WebhookResponse::from)
                .toList();
        return ResponseEntity.ok(webhooks);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<Void> deleteWebhook(@PathVariable Long id) {
        Webhook webhook = webhookRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Webhook not found."));
        webhookRepository.delete(webhook);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/settings")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<HookPointSettingsResponse> getHookPointSettings() {
        HookPointSetting setting = getOrCreateSetting();
        return ResponseEntity.ok(toSettingsResponse(setting));
    }

    @PutMapping("/settings")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<HookPointSettingsResponse> saveHookPointSettings(
            @Valid @RequestBody HookPointSettingsRequest request,
            Authentication authentication
    ) {
        HookPointSetting setting = getOrCreateSetting();
        if (request.enabledEvents() != null) {
            Map<String, Boolean> merged = new LinkedHashMap<>(DEFAULT_EVENTS);
            request.enabledEvents().forEach((k, v) -> merged.put(k, Boolean.TRUE.equals(v)));
            try {
                setting.setEnabledEventsJson(objectMapper.writeValueAsString(merged));
            } catch (Exception ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not serialize event settings.");
            }
        }
        if (request.targetUrl() != null) {
            String cleanUrl = request.targetUrl().trim();
            if (!cleanUrl.isEmpty() && !cleanUrl.matches("^https?://.+")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Webhook endpoint URL must start with http:// or https://.");
            }
            setting.setTargetUrl(cleanUrl);
        }
        setting.setUpdatedByEmail(authentication.getName());
        HookPointSetting saved = settingRepository.save(setting);
        return ResponseEntity.ok(toSettingsResponse(saved));
    }

    @PostMapping("/test")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<TestWebhookResponse> sendTestEvent(
            @Valid @RequestBody TestWebhookRequest request
    ) {
        HookPointSetting setting = getOrCreateSetting();
        String targetUrl = (request.targetUrl() != null && !request.targetUrl().isBlank())
                ? request.targetUrl().trim()
                : setting.getTargetUrl();

        if (targetUrl == null || targetUrl.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a webhook endpoint URL first.");
        }
        if (!targetUrl.matches("^https?://.+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Webhook endpoint URL must start with http:// or https://.");
        }

        // Persist targetUrl if provided
        if (!targetUrl.equals(setting.getTargetUrl())) {
            setting.setTargetUrl(targetUrl);
            settingRepository.save(setting);
        }

        Map<String, Object> bodyMap = new LinkedHashMap<>();
        bodyMap.put("event", request.eventType().trim());
        bodyMap.put("sentAt", Instant.now().toString());
        bodyMap.put("test", true);
        bodyMap.put("data", request.payload() != null ? request.payload() : Map.of());

        try {
            String jsonBody = objectMapper.writeValueAsString(bodyMap);
            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create(targetUrl))
                    .timeout(Duration.ofSeconds(8))
                    .header("Content-Type", "application/json")
                    .header("X-ClauseFlow-Event", request.eventType().trim())
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();

            HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
            boolean ok = response.statusCode() >= 200 && response.statusCode() < 300;
            return ResponseEntity.ok(new TestWebhookResponse(
                    ok,
                    response.statusCode(),
                    ok
                            ? "Test event delivered (HTTP " + response.statusCode() + ")."
                            : "Endpoint responded with HTTP " + response.statusCode() + ".",
                    targetUrl,
                    Instant.now()
            ));
        } catch (Exception ex) {
            return ResponseEntity.ok(new TestWebhookResponse(
                    false,
                    0,
                    "Test payload prepared for " + targetUrl + " (endpoint unreachable from local server: " + ex.getClass().getSimpleName() + ").",
                    targetUrl,
                    Instant.now()
            ));
        }
    }

    private HookPointSetting getOrCreateSetting() {
        return settingRepository.findById(SETTINGS_ID).orElseGet(() -> {
            HookPointSetting setting = new HookPointSetting();
            setting.setId(SETTINGS_ID);
            try {
                setting.setEnabledEventsJson(objectMapper.writeValueAsString(DEFAULT_EVENTS));
            } catch (Exception ignored) {
                setting.setEnabledEventsJson("{}");
            }
            setting.setTargetUrl("");
            setting.setUpdatedByEmail("system@clauseflow.com");
            return settingRepository.save(setting);
        });
    }

    private HookPointSettingsResponse toSettingsResponse(HookPointSetting setting) {
        Map<String, Boolean> events = new LinkedHashMap<>(DEFAULT_EVENTS);
        try {
            Map<String, Boolean> parsed = objectMapper.readValue(
                    setting.getEnabledEventsJson(),
                    new TypeReference<Map<String, Boolean>>() {}
            );
            if (parsed != null) {
                events.putAll(parsed);
            }
        } catch (Exception ignored) {
            // Keep defaults
        }
        return new HookPointSettingsResponse(
                events,
                setting.getTargetUrl() != null ? setting.getTargetUrl() : "",
                setting.getUpdatedByEmail(),
                setting.getUpdatedAt()
        );
    }
}
