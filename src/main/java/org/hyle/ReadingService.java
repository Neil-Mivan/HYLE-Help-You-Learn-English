package org.hyle;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.StreamSupport;
import org.springframework.stereotype.Service;

@Service
class ReadingService {
    private static final Pattern WORD = Pattern.compile("[A-Za-z]+(?:['’-][A-Za-z]+)*");
    private static final Pattern WHITESPACE = Pattern.compile("(?U)[\\s\\uFEFF]+");

    private final QwenClient client;
    private final Settings settings;

    ReadingService(QwenClient client, Settings settings) {
        this.client = client;
        this.settings = settings;
    }

    Map<String, Object> translate(JsonNode body, String key) {
        String text = field(body, "text", 20_000, true);
        String context = field(body, "context", 6_000, false);
        // Only short selections within a larger sentence need contextual analysis.
        if (context.isEmpty() || context.equals(text) || WORD.matcher(text).results().limit(6).count() > 5) {
            return Map.of("translation", client.translate(text, key), "model", settings.model);
        }

        String prompt = """
            只翻译所选词或短语在当前句子中的中文含义。返回 JSON {"translation":"译义"}。
            所选：%s
            句子：%s""".formatted(text, context);
        var answer = client.analyze(prompt, 220, settings.contextModels, key);
        String translation = string(answer.data(), "translation");
        if (translation.isEmpty()) throw new ApiFailure(502, "千问没有返回有效译文。");
        return Map.of("translation", translation, "model", answer.model());
    }

    Map<String, Object> standalone(JsonNode body, String key) {
        String text = field(body, "text", 5_000, true);
        if (!WORD.matcher(text).matches()) {
            return Map.of(
                "kind", "sentence",
                "query", text,
                "translation", client.translate(text, key),
                "model", settings.model);
        }

        String prompt = """
            你是英汉学习词典。按常见现代词性尽可能完整列出标准义项和雅思常见义项，每义配自然英文例句及中文翻译。
            不要虚构或罗列罕见古义。按 JSON 输出
            {"word":"规范拼写","phonetic":"IPA","forms":["变形提示"],"meanings":[{"partOfSpeech":"n.","partOfSpeechName":"名词","senses":[{"meaning":"中文义项","label":"用法标签","example":"英文例句","exampleTranslation":"例句翻译"}]}]}
            查询：
            """ + text;
        var answer = client.analyze(prompt, 3_000, settings.contextModels, key);
        return Map.of(
            "kind", "word",
            "query", text,
            "entry", dictionaryEntry(answer.data(), text),
            "model", answer.model());
    }

    private static Map<String, Object> dictionaryEntry(JsonNode data, String query) {
        List<Map<String, Object>> meanings = new ArrayList<>();
        for (var group : items(data, "meanings", 14)) {
            var senses = items(group, "senses", 14).stream()
                .map(sense -> fields(sense, "meaning", "label", "example", "exampleTranslation"))
                .filter(sense -> !sense.get("meaning").isEmpty())
                .toList();
            if (senses.isEmpty()) continue;
            meanings.add(Map.of(
                "partOfSpeech", string(group, "partOfSpeech"),
                "partOfSpeechName", string(group, "partOfSpeechName"),
                "senses", senses));
        }
        if (meanings.isEmpty()) throw new ApiFailure(502, "千问没有返回有效词典义项。");

        String word = string(data, "word");
        return Map.of(
            "word", word.isEmpty() ? query : word,
            "phonetic", string(data, "phonetic"),
            "forms", strings(data, "forms"),
            "meanings", meanings);
    }

    Map<String, Object> article(JsonNode body, String key) {
        String text = field(body, "text", 100_000, true);
        String manualTitle = field(body, "manualTitle", 300, false);
        String titleRule = manualTitle.isEmpty()
            ? "无标题时 title 必须为空字符串。"
            : "标题已指定为 " + manualTitle + "，原文全部放入 blocks。";
        String prompt = """
            只识别英文文章标题、段落和小标题，保持所有原文字符和顺序，不翻译或改写。返回 JSON {"title":"","blocks":[{"type":"paragraph 或 heading","text":"原文"}]}。
            %s
            原文：
            %s""".formatted(titleRule, text);
        var answer = client.analyze(prompt, 2_500, settings.analysisModels, key);

        // A manual title was supplied separately and must not count towards the original text.
        String title = manualTitle.isEmpty() ? string(answer.data(), "title") : manualTitle;
        StringBuilder reconstructed = new StringBuilder(manualTitle.isEmpty() ? title : "");
        List<Map<String, String>> blocks = new ArrayList<>();
        for (var block : items(answer.data(), "blocks", 500)) {
            String content = string(block, "text");
            if (content.isEmpty()) continue;
            String type = "heading".equals(string(block, "type")) ? "heading" : "paragraph";
            blocks.add(Map.of("type", type, "text", content));
            reconstructed.append(content);
        }
        if (blocks.stream().noneMatch(block -> "paragraph".equals(block.get("type")))) {
            throw new ApiFailure(502, "AI 没有识别出有效正文。");
        }
        if (!compact(text).equals(compact(reconstructed))) {
            throw new ApiFailure(422, "AI 整理结果未通过原文完整性校验，请改用本地整理。");
        }
        return Map.of("title", title, "blocks", blocks, "model", answer.model());
    }

    Map<String, Object> explain(JsonNode body, String key) {
        String word = field(body, "word", 120, true);
        String context = field(body, "context", 2_000, true);
        String translation = field(body, "translation", 500, false);
        String prompt = """
            请用简洁中文解释所选词在句中为何如此翻译。返回 JSON {"meaning":"本句含义","reason":"判断依据","grammarRole":"句中作用","collocation":"相关搭配"}。
            词：%s
            上下文：%s
            当前译义：%s""".formatted(word, context, translation);
        var answer = client.analyze(prompt, 650, settings.analysisModels, key);
        var explanation = fields(answer.data(), "meaning", "reason", "grammarRole", "collocation");
        return Map.of("explanation", explanation, "model", answer.model());
    }

    Map<String, Object> sentence(JsonNode body, String key) {
        String sentence = field(body, "sentence", 5_000, true);
        String context = field(body, "context", 6_000, false);
        String translation = field(body, "translation", 5_000, false);
        String prompt = """
            用简洁中文拆解雅思长难句。返回 JSON {"mainStructure":"主干","clauses":[{"text":"原文片段","role":"句法作用"}],"grammarPoints":["语法要点"],"readingTip":"阅读建议"}。
            句子：%s
            上下文：%s
            译文：%s""".formatted(sentence, context, translation);
        var answer = client.analyze(prompt, 1_200, settings.analysisModels, key);
        JsonNode data = answer.data();
        var clauses = items(data, "clauses", 12).stream()
            .map(node -> fields(node, "text", "role"))
            .filter(clause -> !clause.get("text").isEmpty() || !clause.get("role").isEmpty())
            .toList();
        var analysis = Map.of(
            "mainStructure", string(data, "mainStructure"),
            "clauses", clauses,
            "grammarPoints", strings(data, "grammarPoints"),
            "readingTip", string(data, "readingTip"));
        return Map.of("analysis", analysis, "model", answer.model());
    }

    private static String compact(CharSequence text) {
        return WHITESPACE.matcher(text).replaceAll("");
    }

    private static String field(JsonNode node, String name, int limit, boolean required) {
        String value = string(node, name);
        if (required && value.isEmpty()) throw new ApiFailure(400, "缺少必填内容：" + name);
        if (value.length() > limit) throw new ApiFailure(413, "输入内容过长，请缩短选区。");
        return value;
    }

    private static String string(JsonNode node, String name) {
        var child = node.path(name);
        return child.isTextual() ? child.textValue().strip() : "";
    }

    private static Map<String, String> fields(JsonNode node, String... names) {
        Map<String, String> result = new LinkedHashMap<>();
        for (String name : names) result.put(name, string(node, name));
        return result;
    }

    private static List<JsonNode> items(JsonNode node, String name, int limit) {
        var array = node.path(name);
        if (!array.isArray()) return List.of();
        return StreamSupport.stream(array.spliterator(), false).limit(limit).toList();
    }

    private static List<String> strings(JsonNode data, String name) {
        return items(data, name, 10).stream()
            .filter(JsonNode::isTextual)
            .map(item -> item.textValue().strip())
            .filter(value -> !value.isEmpty())
            .toList();
    }
}
