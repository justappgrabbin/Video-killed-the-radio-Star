package com.example.ui.theme

import androidx.compose.ui.graphics.Color

// Deep Charcoal, Mauve, Ultraviolet Purple, and Prism Accents
val CharcoalDeep = Color(0xFF100E16)
val CharcoalSurface = Color(0xFF171420)
val CharcoalElevated = Color(0xFF211C2D)
val CharcoalKeycap = Color(0xFF282236)
val CharcoalKeycapAlt = Color(0xFF1F1A2B)

val UltravioletPrimary = Color(0xFF9D6BFF)
val UltravioletBright = Color(0xFFB995FF)
val UltravioletDim = Color(0xFF4B2B8C)

val MauveSecondary = Color(0xFFC996B8)
val MauveContainer = Color(0xFF3E293A)

val PrismCyan = Color(0xFF5CE1E6)
val PrismEmerald = Color(0xFF5CE6A0)
val PrismAmber = Color(0xFFFFC15E)
val PrismCoral = Color(0xFFFF6E7F)

val TextPrimary = Color(0xFFF3EFFA)
val TextSecondary = Color(0xFFB7AEC8)
val TextMuted = Color(0xFF7D748F)
val OutlineSubtle = Color(0xFF362E48)

enum class AccentPreset(
    val id: String,
    val label: String,
    val primary: Color,
    val secondary: Color,
    val tertiary: Color
) {
    ULTRAVIOLET("ultraviolet", "Ultraviolet", UltravioletPrimary, MauveSecondary, PrismCyan),
    MAUVE_ROSE("mauve", "Mauve Dusk", Color(0xFFD68AB4), Color(0xFF9D6BFF), Color(0xFFFFC15E)),
    PRISM_CYAN("cyan", "Prism Cyan", Color(0xFF5CE1E6), Color(0xFF9D6BFF), Color(0xFF5CE6A0)),
    EMERALD_LOGIC("emerald", "Matrix Mint", Color(0xFF5CE6A0), Color(0xFF5CE1E6), Color(0xFFB995FF)),
    AMBER_SOLAR("amber", "Solar Amber", Color(0xFFFFB74D), Color(0xFFC996B8), Color(0xFF5CE1E6));

    companion object {
        fun fromId(id: String): AccentPreset = entries.firstOrNull { it.id == id } ?: ULTRAVIOLET
    }
}
