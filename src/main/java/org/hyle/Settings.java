package org.hyle;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

final class Settings {
    private static final String DEFAULT_MODELS = "qwen3.7-max,qwen3.7-max-2026-06-08,qwen3.7-max-2026-05-20,"
        + "qwen3.7-max-2026-05-17,qwen3.7-plus,qwen3.7-plus-2026-05-26,qwen3.5-flash";

    private final Map<String, String> values;
    final boolean autoStop;
    final String serverKey;
    final String baseUrl;
    final String model;
    final String contextModel;
    final List<String> analysisModels;
    final List<String> contextModels;

    private Settings(Map<String, String> values) {
        this.values = values;
        autoStop = enabled("CLEAR_READING_AUTO_STOP");
        serverKey = enabled("CLEAR_READING_REQUIRE_PERSONAL_KEY") ? "" : get("DASHSCOPE_API_KEY", "");
        baseUrl = get("DASHSCOPE_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1").replaceAll("/+$", "");
        model = get("DASHSCOPE_MODEL", "qwen-mt-lite");
        contextModel = get("DASHSCOPE_CONTEXT_MODEL", "qwen3.5-flash");

        String defaults = DEFAULT_MODELS + "," + get("DASHSCOPE_ANALYSIS_MODEL", "");
        String models = get("DASHSCOPE_ANALYSIS_MODELS", defaults);
        List<String> parsed = Arrays.stream(models.split(","))
            .map(String::trim)
            .filter(name -> !name.isEmpty())
            .distinct()
            .toList();
        analysisModels = parsed.isEmpty() ? List.of(contextModel) : parsed;
        contextModels = Stream.concat(Stream.of(contextModel), analysisModels.stream()).distinct().toList();
    }

    static Settings load() throws IOException {
        Map<String, String> values = new HashMap<>(System.getenv());
        Path file = Path.of(".env.local");
        if (Files.exists(file)) {
            for (String raw : Files.readAllLines(file)) {
                String line = raw.strip().replaceFirst("^\uFEFF", "");
                int pos = line.indexOf('=');
                if (line.startsWith("#") || pos < 1) continue;

                String key = line.substring(0, pos).strip();
                if (!values.getOrDefault(key, "").isEmpty()) continue;
                String value = line.substring(pos + 1).strip();
                if (value.length() >= 2 && (value.startsWith("\"") && value.endsWith("\"")
                    || value.startsWith("'") && value.endsWith("'"))) {
                    value = value.substring(1, value.length() - 1);
                }
                values.put(key, value);
            }
        }
        return new Settings(values);
    }

    String get(String key, String fallback) {
        String value = values.get(key);
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    boolean enabled(String key) {
        return "1".equals(get(key, ""));
    }
}
