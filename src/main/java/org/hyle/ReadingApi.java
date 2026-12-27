package org.hyle;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectReader;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.BiFunction;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class ReadingApi {
    private record CacheKey(String path, JsonNode body) {}

    private final Settings settings;
    private final ReadingService readings;
    private final ObjectReader json;
    private final Map<CacheKey, Map<String, Object>> cache = Collections.synchronizedMap(new LinkedHashMap<>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<CacheKey, Map<String, Object>> entry) {
            return size() > 300;
        }
    });

    ReadingApi(Settings settings, ReadingService readings, ObjectMapper json) {
        this.settings = settings;
        this.readings = readings;
        this.json = json.reader().with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    }

    @GetMapping("/status")
    Map<String, Object> status(HttpServletRequest request) {
        String personal = personalKey(request);
        boolean configured = !personal.isEmpty() || !settings.serverKey.isEmpty();
        String source = personal.isEmpty() ? "server" : "personal";
        return Map.of(
            "configured", configured,
            "credentialSource", configured ? source : "none",
            "provider", "阿里云百炼",
            "model", settings.model,
            "contextModel", settings.contextModel,
            "analysisModels", settings.analysisModels,
            "analysisModel", settings.analysisModels.get(0),
            "autoStop", settings.autoStop);
    }

    @PostMapping("/translate")
    Map<String, Object> translate(HttpServletRequest request) {
        return answer(request, 100_000, readings::translate);
    }

    @PostMapping("/standalone-translate")
    Map<String, Object> standalone(HttpServletRequest request) {
        return answer(request, 20_000, readings::standalone);
    }

    @PostMapping("/explain-word")
    Map<String, Object> explain(HttpServletRequest request) {
        return answer(request, 20_000, readings::explain);
    }

    @PostMapping("/analyze-sentence")
    Map<String, Object> sentence(HttpServletRequest request) {
        return answer(request, 30_000, readings::sentence);
    }

    @PostMapping("/analyze-article")
    Map<String, Object> article(HttpServletRequest request) {
        return answer(request, 160_000, readings::article);
    }

    private Map<String, Object> answer(HttpServletRequest request, int byteLimit,
                                      BiFunction<JsonNode, String, Map<String, Object>> operation) {
        String personal = personalKey(request);
        boolean useCache = personal.isEmpty();
        String key = useCache ? settings.serverKey : personal;
        if (key.isEmpty()) {
            throw new ApiFailure(503, "千问 API 尚未配置，请在网页右上角连接自己的 API Key。");
        }

        JsonNode input = readBody(request, byteLimit);
        // Only server credentials can share results across requests.
        CacheKey cacheKey = new CacheKey(request.getRequestURI(), input);
        boolean fresh = "no-cache".equalsIgnoreCase(request.getHeader("Cache-Control"));
        var result = useCache && !fresh ? cache.get(cacheKey) : null;
        boolean cached = result != null;
        if (!cached) {
            result = operation.apply(input, key);
            if (useCache) cache.put(cacheKey, result);
        }
        Map<String, Object> response = new LinkedHashMap<>(result);
        response.put("provider", "qwen");
        response.put("cached", cached);
        return response;
    }

    private JsonNode readBody(HttpServletRequest request, int byteLimit) {
        try {
            byte[] bytes = request.getInputStream().readNBytes(byteLimit + 1);
            if (bytes.length > byteLimit) throw new ApiFailure(413, "请求内容过长。");
            JsonNode input = json.readTree(bytes);
            if (input != null && input.isObject()) return input;
        } catch (IOException e) {
            throw new ApiFailure(400, "请求格式无效。");
        }
        throw new ApiFailure(400, "请求格式无效。");
    }

    private String personalKey(HttpServletRequest request) {
        String header = request.getHeader("X-Clear-Reading-Api-Key");
        if (header == null) return "";
        String key = header.replaceAll("[\\u200B-\\u200D\\uFEFF]", "").trim();
        if (!key.isEmpty() && (key.length() < 12 || key.length() > 512 || !key.matches("sk-[!-~]+") || key.contains("*"))) {
            throw new ApiFailure(400, "个人 API Key 无法识别，请粘贴完整的明文 Key。");
        }
        return key;
    }
}
