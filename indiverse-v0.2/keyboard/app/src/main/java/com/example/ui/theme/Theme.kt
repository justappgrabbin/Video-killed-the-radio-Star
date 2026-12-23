package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

@Composable
fun PrismKeysTheme(
    accentPreset: AccentPreset = AccentPreset.ULTRAVIOLET,
    darkTheme: Boolean = true,
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) {
        darkColorScheme(
            primary = accentPreset.primary,
            onPrimary = CharcoalDeep,
            primaryContainer = UltravioletDim,
            onPrimaryContainer = TextPrimary,
            secondary = accentPreset.secondary,
            onSecondary = CharcoalDeep,
            secondaryContainer = MauveContainer,
            onSecondaryContainer = TextPrimary,
            tertiary = accentPreset.tertiary,
            onTertiary = CharcoalDeep,
            background = CharcoalDeep,
            onBackground = TextPrimary,
            surface = CharcoalSurface,
            onSurface = TextPrimary,
            surfaceVariant = CharcoalElevated,
            onSurfaceVariant = TextSecondary,
            outline = OutlineSubtle,
            error = PrismCoral,
            onError = CharcoalDeep
        )
    } else {
        lightColorScheme(
            primary = UltravioletDim,
            onPrimary = Color.White,
            secondary = Color(0xFF7B486A),
            tertiary = Color(0xFF007D84),
            background = Color(0xFFF7F4FC),
            surface = Color(0xFFFFFFFF),
            surfaceVariant = Color(0xFFECE6F6),
            onBackground = Color(0xFF1B1626),
            onSurface = Color(0xFF1B1626),
            onSurfaceVariant = Color(0xFF4C435D),
            outline = Color(0xFFD0C6E2)
        )
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = PrismTypography,
        content = content
    )
}
