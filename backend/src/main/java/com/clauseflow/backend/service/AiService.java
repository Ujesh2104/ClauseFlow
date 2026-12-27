package com.clauseflow.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Service
public class AiService {

    private static final Logger log = LoggerFactory.getLogger(AiService.class);
    private static final String AI_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
    private static final String DEFAULT_MODEL = "openai/gpt-oss-120b";

    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;
    private final String apiKey;
    private final String model;

    public AiService(
            @Value("${ai.api.key:${GROQ_API_KEY:}}") String apiKey,
            @Value("${ai.model:openai/gpt-oss-120b}") String model
    ) {
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
        this.objectMapper = new ObjectMapper();
        this.apiKey = stripQuotesAndTrim(apiKey);
        String resolvedModel = stripQuotesAndTrim(model);
        this.model = resolvedModel.isBlank() ? DEFAULT_MODEL : resolvedModel;

        log.info("ClauseFlow AI Engine initialized: apiKeyLoaded={}, apiKeyLength={}",
                !this.apiKey.isBlank(), this.apiKey.length());
    }

    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    public String getModel() {
        return model;
    }

    public String generateText(String prompt) {
        return chatCompletion(List.of(Map.of("role", "user", "content", prompt)));
    }

    public String chatCompletion(List<Map<String, String>> messages) {
        if (apiKey.isBlank()) {
            log.warn("ClauseFlow AI Engine skipped: API key is not configured.");
            throw new IllegalStateException("AI Engine API key is not configured.");
        }

        log.info("Calling ClauseFlow AI Engine (turns={}, apiKeyLoaded=true)",
                messages != null ? messages.size() : 0);

        try {
            Map<String, Object> payload = Map.of(
                    "model", model,
                    "messages", messages,
                    "temperature", 0.3
            );
            String requestBody = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(AI_CHAT_COMPLETIONS_URL))
                    .timeout(Duration.ofSeconds(45))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            int status = response.statusCode();

            if (status < 200 || status >= 300) {
                String errorSummary = formatEngineError(status, response.body());
                log.error("ClauseFlow AI Engine request failed: status={}, detail={}", status, errorSummary);
                throw new RuntimeException("AI Engine error (" + status + "): " + errorSummary);
            }

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode contentNode = root.path("choices").path(0).path("message").path("content");
            String reply = contentNode.isMissingNode() || contentNode.isNull()
                    ? ""
                    : contentNode.asString("").trim();

            if (reply.isBlank()) {
                log.error("ClauseFlow AI Engine returned HTTP {} with empty response content.", status);
                throw new RuntimeException("AI Engine response missing assistant content.");
            }

            log.info("ClauseFlow AI Engine call succeeded (status={})", status);
            return reply;
        } catch (HttpTimeoutException e) {
            log.error("ClauseFlow AI Engine request timed out after 45s: {}", e.getMessage());
            throw new RuntimeException("AI Engine request timed out.", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.error("ClauseFlow AI Engine request was interrupted");
            throw new RuntimeException("AI Engine request was interrupted.", e);
        } catch (IOException e) {
            log.error("ClauseFlow AI Engine network/IO error: {}", e.getMessage());
            throw new RuntimeException("Failed to call AI Engine: " + e.getMessage(), e);
        }
    }

    private String formatEngineError(int status, String body) {
        String hint = switch (status) {
            case 401 -> "Unauthorized (invalid or expired AI API key)";
            case 403 -> "Forbidden (key lacks access to requested resource)";
            case 404 -> "Not Found (configured AI model unavailable)";
            case 429 -> "Rate Limit or Quota Exceeded";
            default -> "HTTP " + status;
        };

        if (body == null || body.isBlank()) {
            return hint;
        }
        try {
            JsonNode root = objectMapper.readTree(body);
            JsonNode errorNode = root.path("error");
            String message = errorNode.path("message").asString("").trim();
            String code = errorNode.path("code").asString("").trim();
            if (!message.isBlank()) {
                return code.isBlank() ? hint + " - " + message : hint + " [" + code + "] - " + message;
            }
        } catch (Exception ignored) {
            // Fall through to compact raw snippet
        }
        String compact = body.replaceAll("\\s+", " ").trim();
        return hint + " - " + (compact.length() > 300 ? compact.substring(0, 300) + "..." : compact);
    }

    private String stripQuotesAndTrim(String value) {
        if (value == null) return "";
        String trimmed = value.trim();
        if (trimmed.length() >= 2
                && ((trimmed.startsWith("\"") && trimmed.endsWith("\""))
                || (trimmed.startsWith("'") && trimmed.endsWith("'")))) {
            return trimmed.substring(1, trimmed.length() - 1).trim();
        }
        return trimmed;
    }
}
