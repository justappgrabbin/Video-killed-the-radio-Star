package com.example.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.prismDataStore: DataStore<Preferences> by preferencesDataStore(name = "prism_keys_prefs")

enum class OneHandedSide { NONE, LEFT, RIGHT }

data class KeyboardSettings(
    val accentId: String = "ultraviolet",
    val darkTheme: Boolean = true,
    val keyboardHeightScale: Float = 1.0f,
    val keyFontScale: Float = 1.0f,
    val hapticFeedback: Boolean = true,
    val showNumberRow: Boolean = true,
    val oneHandedSide: OneHandedSide = OneHandedSide.NONE,
    val floatingMode: Boolean = false,
    val incognitoMode: Boolean = false,
    val learningEnabled: Boolean = true,
    val autoPunctuation: Boolean = true,
    val autoCapitalization: Boolean = true,
    val autoCorrectEnabled: Boolean = true,
    val toneIntensity: Float = 0.65f,
    val networkResearchAllowed: Boolean = false,
    val activeLanguage: String = "auto",
    val autoDetectClaims: Boolean = true,
    val autoDetectMath: Boolean = true,
    val autoDetectPatterns: Boolean = true,
    val autoDetectEtymology: Boolean = true
)

class SettingsDataStore(private val context: Context) {
    private object Keys {
        val ACCENT_ID = stringPreferencesKey("accent_id")
        val DARK_THEME = booleanPreferencesKey("dark_theme")
        val HEIGHT_SCALE = floatPreferencesKey("height_scale")
        val FONT_SCALE = floatPreferencesKey("font_scale")
        val HAPTIC = booleanPreferencesKey("haptic_feedback")
        val NUMBER_ROW = booleanPreferencesKey("show_number_row")
        val ONE_HANDED = stringPreferencesKey("one_handed_side")
        val FLOATING = booleanPreferencesKey("floating_mode")
        val INCOGNITO = booleanPreferencesKey("incognito_mode")
        val LEARNING = booleanPreferencesKey("learning_enabled")
        val AUTO_PUNCT = booleanPreferencesKey("auto_punctuation")
        val AUTO_CAP = booleanPreferencesKey("auto_capitalization")
        val AUTO_CORRECT = booleanPreferencesKey("auto_correct")
        val TONE_INTENSITY = floatPreferencesKey("tone_intensity")
        val NETWORK_RESEARCH = booleanPreferencesKey("network_research_allowed")
        val LANGUAGE = stringPreferencesKey("active_language")
        val DETECT_CLAIMS = booleanPreferencesKey("detect_claims")
        val DETECT_MATH = booleanPreferencesKey("detect_math")
        val DETECT_PATTERNS = booleanPreferencesKey("detect_patterns")
        val DETECT_ETYMOLOGY = booleanPreferencesKey("detect_etymology")
    }

    val settingsFlow: Flow<KeyboardSettings> = context.prismDataStore.data.map { prefs ->
        KeyboardSettings(
            accentId = prefs[Keys.ACCENT_ID] ?: "ultraviolet",
            darkTheme = prefs[Keys.DARK_THEME] ?: true,
            keyboardHeightScale = prefs[Keys.HEIGHT_SCALE] ?: 1.0f,
            keyFontScale = prefs[Keys.FONT_SCALE] ?: 1.0f,
            hapticFeedback = prefs[Keys.HAPTIC] ?: true,
            showNumberRow = prefs[Keys.NUMBER_ROW] ?: true,
            oneHandedSide = runCatching {
                OneHandedSide.valueOf(prefs[Keys.ONE_HANDED] ?: "NONE")
            }.getOrDefault(OneHandedSide.NONE),
            floatingMode = prefs[Keys.FLOATING] ?: false,
            incognitoMode = prefs[Keys.INCOGNITO] ?: false,
            learningEnabled = prefs[Keys.LEARNING] ?: true,
            autoPunctuation = prefs[Keys.AUTO_PUNCT] ?: true,
            autoCapitalization = prefs[Keys.AUTO_CAP] ?: true,
            autoCorrectEnabled = prefs[Keys.AUTO_CORRECT] ?: true,
            toneIntensity = prefs[Keys.TONE_INTENSITY] ?: 0.65f,
            networkResearchAllowed = prefs[Keys.NETWORK_RESEARCH] ?: false,
            activeLanguage = prefs[Keys.LANGUAGE] ?: "auto",
            autoDetectClaims = prefs[Keys.DETECT_CLAIMS] ?: true,
            autoDetectMath = prefs[Keys.DETECT_MATH] ?: true,
            autoDetectPatterns = prefs[Keys.DETECT_PATTERNS] ?: true,
            autoDetectEtymology = prefs[Keys.DETECT_ETYMOLOGY] ?: true
        )
    }

    suspend fun update(transform: (KeyboardSettings) -> KeyboardSettings) {
        context.prismDataStore.edit { prefs ->
            val current = KeyboardSettings(
                accentId = prefs[Keys.ACCENT_ID] ?: "ultraviolet",
                darkTheme = prefs[Keys.DARK_THEME] ?: true,
                keyboardHeightScale = prefs[Keys.HEIGHT_SCALE] ?: 1.0f,
                keyFontScale = prefs[Keys.FONT_SCALE] ?: 1.0f,
                hapticFeedback = prefs[Keys.HAPTIC] ?: true,
                showNumberRow = prefs[Keys.NUMBER_ROW] ?: true,
                oneHandedSide = runCatching {
                    OneHandedSide.valueOf(prefs[Keys.ONE_HANDED] ?: "NONE")
                }.getOrDefault(OneHandedSide.NONE),
                floatingMode = prefs[Keys.FLOATING] ?: false,
                incognitoMode = prefs[Keys.INCOGNITO] ?: false,
                learningEnabled = prefs[Keys.LEARNING] ?: true,
                autoPunctuation = prefs[Keys.AUTO_PUNCT] ?: true,
                autoCapitalization = prefs[Keys.AUTO_CAP] ?: true,
                autoCorrectEnabled = prefs[Keys.AUTO_CORRECT] ?: true,
                toneIntensity = prefs[Keys.TONE_INTENSITY] ?: 0.65f,
                networkResearchAllowed = prefs[Keys.NETWORK_RESEARCH] ?: false,
                activeLanguage = prefs[Keys.LANGUAGE] ?: "auto",
                autoDetectClaims = prefs[Keys.DETECT_CLAIMS] ?: true,
                autoDetectMath = prefs[Keys.DETECT_MATH] ?: true,
                autoDetectPatterns = prefs[Keys.DETECT_PATTERNS] ?: true,
                autoDetectEtymology = prefs[Keys.DETECT_ETYMOLOGY] ?: true
            )
            val next = transform(current)
            prefs[Keys.ACCENT_ID] = next.accentId
            prefs[Keys.DARK_THEME] = next.darkTheme
            prefs[Keys.HEIGHT_SCALE] = next.keyboardHeightScale.coerceIn(0.75f, 1.35f)
            prefs[Keys.FONT_SCALE] = next.keyFontScale.coerceIn(0.8f, 1.35f)
            prefs[Keys.HAPTIC] = next.hapticFeedback
            prefs[Keys.NUMBER_ROW] = next.showNumberRow
            prefs[Keys.ONE_HANDED] = next.oneHandedSide.name
            prefs[Keys.FLOATING] = next.floatingMode
            prefs[Keys.INCOGNITO] = next.incognitoMode
            prefs[Keys.LEARNING] = next.learningEnabled
            prefs[Keys.AUTO_PUNCT] = next.autoPunctuation
            prefs[Keys.AUTO_CAP] = next.autoCapitalization
            prefs[Keys.AUTO_CORRECT] = next.autoCorrectEnabled
            prefs[Keys.TONE_INTENSITY] = next.toneIntensity.coerceIn(0f, 1f)
            prefs[Keys.NETWORK_RESEARCH] = next.networkResearchAllowed
            prefs[Keys.LANGUAGE] = next.activeLanguage
            prefs[Keys.DETECT_CLAIMS] = next.autoDetectClaims
            prefs[Keys.DETECT_MATH] = next.autoDetectMath
            prefs[Keys.DETECT_PATTERNS] = next.autoDetectPatterns
            prefs[Keys.DETECT_ETYMOLOGY] = next.autoDetectEtymology
        }
    }
}
