package com.campus.business.club;

import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * 社团个性化只允许从预设色板里取色。
 *
 * <p>理由：自由取色会出现浅底白字、深底黑字这类不可读的页面，而没有自动化手段保证对比度；
 * 预设色板把「差异」限制在可控范围内，页面结构仍然统一，搜索与推荐也能提取一致字段。
 */
public final class ClubTheme {
    /** 六个预设主题色，均已按 WCAG AA（正文 4.5:1）挑选过明度。 */
    public static final List<String> PALETTE = List.of(
            "#1F5C99", "#2A7F7A", "#9A6B1E", "#6A627B", "#75825B", "#A58A68");

    private ClubTheme() {}

    /** 允许为空（使用默认主题）；非空时必须命中色板，统一转成大写。 */
    public static String accent(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.trim().toUpperCase(Locale.ROOT);
        if (!PALETTE.contains(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "主题色请从预设色板中选择");
        }
        return value;
    }

    public static String trim(String raw) {
        return raw == null ? null : raw.trim();
    }
}
