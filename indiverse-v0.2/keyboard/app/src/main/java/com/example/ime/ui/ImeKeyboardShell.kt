package com.example.ime.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Backspace
import androidx.compose.material.icons.automirrored.filled.KeyboardReturn
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.OneHandedSide
import com.example.ime.ImeStateHolder
import com.example.ime.KeyLayer
import com.example.ime.KeyboardMode
import com.example.ui.theme.*
import kotlinx.coroutines.launch

@Composable
fun ImeKeyboardShell(stateHolder: ImeStateHolder) {
    val activeMode by stateHolder.activeMode.collectAsStateWithLifecycle()
    val expanded by stateHolder.workspaceExpanded.collectAsStateWithLifecycle()
    val keyLayer by stateHolder.keyLayer.collectAsStateWithLifecycle()
    val shiftState by stateHolder.shiftState.collectAsStateWithLifecycle()
    val ling by stateHolder.linguisticAnalysis.collectAsStateWithLifecycle()
    val badges by stateHolder.liveBadges.collectAsStateWithLifecycle()
    val settings by stateHolder.settings.collectAsStateWithLifecycle()
    val isSecure by stateHolder.isSecureField.collectAsStateWithLifecycle()

    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()

    fun tapHaptic() {
        if (settings.hapticFeedback) haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
    }

    val outerModifier = if (settings.floatingMode) {
        Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 6.dp)
            .clip(RoundedCornerShape(18.dp))
            .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f), RoundedCornerShape(18.dp))
    } else {
        Modifier.fillMaxWidth()
    }

    Column(
        modifier = outerModifier
            .background(CharcoalDeep)
            .navigationBarsPadding()
            .padding(bottom = 4.dp)
    ) {
        // 1. Mode Switcher + Nonintrusive Live Discovery Ribbon
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(CharcoalSurface)
                .padding(horizontal = 6.dp, vertical = 4.dp)
                .horizontalScroll(rememberScrollState()),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            if (isSecure || settings.incognitoMode) {
                Surface(color = UltravioletDim, shape = RoundedCornerShape(8.dp)) {
                    Row(Modifier.padding(horizontal = 6.dp, vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.VisibilityOff, contentDescription = "Incognito", tint = TextPrimary, modifier = Modifier.size(12.dp))
                        Spacer(Modifier.width(3.dp))
                        Text(if (isSecure) "Secure" else "Incognito", fontSize = 10.sp, color = TextPrimary)
                    }
                }
            }

            KeyboardMode.entries.forEach { mode ->
                val selected = activeMode == mode
                val hasBadge = when (mode) {
                    KeyboardMode.RECEIPTS -> badges.hasClaim
                    KeyboardMode.MATH -> badges.hasMath
                    KeyboardMode.DISCOVER -> badges.hasPattern
                    KeyboardMode.ETYMO -> badges.hasEtymology
                    else -> false
                }
                Surface(
                    color = if (selected) MaterialTheme.colorScheme.primary else CharcoalElevated,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier
                        .clickable {
                            tapHaptic()
                            stateHolder.selectMode(mode)
                        }
                        .testTag("mode_tab_${mode.name.lowercase()}")
                ) {
                    Row(Modifier.padding(horizontal = 8.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = mode.label,
                            fontSize = 10.sp,
                            fontFamily = SpaceGroteskFontFamily,
                            fontWeight = FontWeight.Bold,
                            color = if (selected) CharcoalDeep else TextPrimary
                        )
                        if (hasBadge) {
                            Spacer(Modifier.width(4.dp))
                            Box(Modifier.size(6.dp).background(PrismCyan, RoundedCornerShape(3.dp)))
                        }
                    }
                }
            }
        }

        // 2. Predictions / Nonintrusive Live Analytical Indicators Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(CharcoalSurface)
                .padding(horizontal = 8.dp, vertical = 4.dp)
                .horizontalScroll(rememberScrollState()),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            // Quick live discovery indicator chips
            if (badges.hasMath) {
                IndicatorPill("= ${badges.mathPreview}", PrismCyan) { stateHolder.selectMode(KeyboardMode.MATH) }
            }
            if (badges.hasClaim) {
                IndicatorPill("Claim: ${badges.claimLabel}", PrismAmber) { stateHolder.selectMode(KeyboardMode.RECEIPTS) }
            }
            if (badges.hasPattern) {
                IndicatorPill("Pattern: ${badges.patternPreview}", UltravioletBright) { stateHolder.selectMode(KeyboardMode.DISCOVER) }
            }
            if (badges.hasEtymology) {
                IndicatorPill("Morph: ${badges.etymoPreview}", MauveSecondary) { stateHolder.selectMode(KeyboardMode.ETYMO) }
            }

            // Prediction & Autocorrect chips
            ling.predictions.forEach { pred ->
                Surface(
                    color = if (pred.isAutocorrect) UltravioletDim else CharcoalKeycapAlt,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier
                        .clickable {
                            tapHaptic()
                            stateHolder.acceptPrediction(pred.word)
                        }
                        .testTag("prediction_${pred.word}")
                ) {
                    Text(
                        text = pred.word,
                        fontSize = 12.sp,
                        fontWeight = if (pred.isAutocorrect || pred.isPersonal) FontWeight.Bold else FontWeight.Normal,
                        color = if (pred.isAutocorrect) PrismCyan else TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }

            ling.sentenceCompletion?.let { comp ->
                Surface(
                    color = CharcoalElevated,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.clickable { stateHolder.applySentenceCompletion() }
                ) {
                    Text("→ $comp", fontSize = 11.sp, color = PrismEmerald, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
                }
            }
        }

        // Quick Utility Toolbar (Undo, Redo, Select, Math/Dev layers, One-handed, Float, Expand)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(CharcoalDeep)
                .padding(horizontal = 6.dp, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            ToolbarIconBtn(Icons.Default.Undo, "Undo") { stateHolder.hostBridge?.undoHostText() }
            ToolbarIconBtn(Icons.Default.Redo, "Redo") { stateHolder.hostBridge?.redoHostText() }
            ToolbarIconBtn(Icons.Default.SelectAll, "Select all") { stateHolder.hostBridge?.selectAll() }
            ToolbarIconBtn(Icons.Default.ContentCopy, "Copy") { stateHolder.hostBridge?.copySelectionOrAll() }
            TextButton(
                onClick = { stateHolder.toggleKeyLayer(KeyLayer.MATH_SYMBOLS) },
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                modifier = Modifier.height(28.dp)
            ) {
                Text("∑π", fontSize = 12.sp, color = if (keyLayer == KeyLayer.MATH_SYMBOLS) PrismCyan else TextSecondary)
            }
            TextButton(
                onClick = { stateHolder.toggleKeyLayer(KeyLayer.DEV_SYMBOLS) },
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                modifier = Modifier.height(28.dp)
            ) {
                Text("{ }", fontSize = 11.sp, fontFamily = JetBrainsMonoFontFamily, color = if (keyLayer == KeyLayer.DEV_SYMBOLS) PrismCyan else TextSecondary)
            }
            ToolbarIconBtn(Icons.Default.OpenInNew, "Toggle floating keyboard") {
                scope.launch { stateHolder.repository.settingsStore.update { it.copy(floatingMode = !it.floatingMode) } }
            }
            ToolbarIconBtn(
                if (expanded) Icons.Default.KeyboardArrowDown else Icons.Default.KeyboardArrowUp,
                "Expand or collapse workspace"
            ) { stateHolder.toggleWorkspaceExpanded() }
        }

        // 3. Expandable Analytical / Creative Workspace
        AnimatedVisibility(visible = expanded && activeMode != KeyboardMode.TYPE) {
            when (activeMode) {
                KeyboardMode.DRAW -> DrawModePanel(stateHolder)
                KeyboardMode.PRISM -> PrismModePanel(stateHolder)
                KeyboardMode.RECEIPTS -> ReceiptsModePanel(stateHolder)
                KeyboardMode.MATH -> MathModePanel(stateHolder)
                KeyboardMode.ETYMO -> EtymoModePanel(stateHolder)
                KeyboardMode.DISCOVER -> DiscoverModePanel(stateHolder)
                KeyboardMode.TALK -> TalkModePanel(stateHolder)
                KeyboardMode.DEV -> DevModePanel(stateHolder)
                KeyboardMode.AUTOMATA -> AutomataHandsPanel(stateHolder, showHandsTab = false)
                KeyboardMode.HANDS -> AutomataHandsPanel(stateHolder, showHandsTab = true)
                KeyboardMode.TYPE -> Unit
            }
        }

        // 4. Core Tactile Key Deck (Responsive, One-Handed Aware, Resizable)
        val oneHandPaddingStart = if (settings.oneHandedSide == OneHandedSide.RIGHT) 46.dp else 0.dp
        val oneHandPaddingEnd = if (settings.oneHandedSide == OneHandedSide.LEFT) 46.dp else 0.dp
        val keyHeight = (44f * settings.keyboardHeightScale).dp
        val keyTextSp = (16f * settings.keyFontScale).sp

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = oneHandPaddingStart, end = oneHandPaddingEnd, top = 2.dp)
                .padding(horizontal = 4.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            if (settings.showNumberRow && keyLayer == KeyLayer.ALPHA) {
                KeyRow(
                    keys = listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"),
                    height = (34f * settings.keyboardHeightScale).dp,
                    fontSizeSp = (13f * settings.keyFontScale).sp,
                    onKey = { tapHaptic(); stateHolder.onKeyChar(it) }
                )
            }

            when (keyLayer) {
                KeyLayer.ALPHA -> {
                    KeyRow(
                        keys = listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"),
                        shift = shiftState,
                        height = keyHeight,
                        fontSizeSp = keyTextSp,
                        onKey = { tapHaptic(); stateHolder.onKeyChar(it) }
                    )
                    KeyRow(
                        keys = listOf("a", "s", "d", "f", "g", "h", "j", "k", "l"),
                        shift = shiftState,
                        height = keyHeight,
                        fontSizeSp = keyTextSp,
                        horizontalInset = 14.dp,
                        onKey = { tapHaptic(); stateHolder.onKeyChar(it) }
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        SpecialKey(
                            modifier = Modifier.weight(1.4f).height(keyHeight).testTag("key_shift"),
                            active = shiftState > 0,
                            onClick = { tapHaptic(); stateHolder.cycleShift() }
                        ) {
                            Icon(
                                imageVector = if (shiftState == 2) Icons.Default.KeyboardCapslock else Icons.Default.ArrowUpward,
                                contentDescription = "Shift",
                                tint = if (shiftState > 0) PrismCyan else TextPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        listOf("z", "x", "c", "v", "b", "n", "m").forEach { k ->
                            CharKey(
                                label = if (shiftState > 0) k.uppercase() else k,
                                modifier = Modifier.weight(1f).height(keyHeight).testTag("key_$k"),
                                fontSizeSp = keyTextSp,
                                onClick = { tapHaptic(); stateHolder.onKeyChar(k) }
                            )
                        }
                        SpecialKey(
                            modifier = Modifier.weight(1.4f).height(keyHeight).testTag("key_backspace"),
                            onClick = { tapHaptic(); stateHolder.onBackspace() }
                        ) {
                            Icon(Icons.AutoMirrored.Filled.Backspace, contentDescription = "Backspace", tint = TextPrimary, modifier = Modifier.size(18.dp))
                        }
                    }
                }
                KeyLayer.SYMBOLS -> {
                    KeyRow(listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"), height = keyHeight, fontSizeSp = keyTextSp, onKey = { tapHaptic(); stateHolder.onKeyChar(it) })
                    KeyRow(listOf("@", "#", "$", "_", "&", "-", "+", "(", ")", "/"), height = keyHeight, fontSizeSp = keyTextSp, onKey = { tapHaptic(); stateHolder.onKeyChar(it) })
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        listOf("*", "\"", "'", ":", ";", "!", "?").forEach { k ->
                            CharKey(k, Modifier.weight(1f).height(keyHeight), keyTextSp) { tapHaptic(); stateHolder.onKeyChar(k) }
                        }
                        SpecialKey(Modifier.weight(1.4f).height(keyHeight), onClick = { tapHaptic(); stateHolder.onBackspace() }) {
                            Icon(Icons.AutoMirrored.Filled.Backspace, contentDescription = "Backspace", tint = TextPrimary, modifier = Modifier.size(18.dp))
                        }
                    }
                }
                KeyLayer.MATH_SYMBOLS -> {
                    KeyRow(listOf("π", "φ", "√", "^", "²", "³", "∑", "∫", "∞", "≈"), height = keyHeight, fontSizeSp = keyTextSp, onKey = { tapHaptic(); stateHolder.onKeyChar(it) })
                    KeyRow(listOf("+", "-", "×", "÷", "=", "≠", "≤", "≥", "±", "°"), height = keyHeight, fontSizeSp = keyTextSp, onKey = { tapHaptic(); stateHolder.onKeyChar(it) })
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        listOf("(", ")", "[", "]", "∧", "∨", "→").forEach { k ->
                            CharKey(k, Modifier.weight(1f).height(keyHeight), keyTextSp) { tapHaptic(); stateHolder.onKeyChar(k) }
                        }
                        SpecialKey(Modifier.weight(1.4f).height(keyHeight), onClick = { tapHaptic(); stateHolder.onBackspace() }) {
                            Icon(Icons.AutoMirrored.Filled.Backspace, contentDescription = "Backspace", tint = TextPrimary, modifier = Modifier.size(18.dp))
                        }
                    }
                }
                KeyLayer.DEV_SYMBOLS -> {
                    KeyRow(listOf("{", "}", "(", ")", "[", "]", "<", ">", "=", ";"), height = keyHeight, fontSizeSp = keyTextSp, onKey = { tapHaptic(); stateHolder.onKeyChar(it) })
                    KeyRow(listOf("=>", "->", "::", "&&", "||", "!=", "===", "//", "\\", "`"), height = keyHeight, fontSizeSp = (13f * settings.keyFontScale).sp, onKey = { tapHaptic(); stateHolder.onKeyChar(it) })
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        listOf("_", "$", "~", "|", "&", "%", "\"").forEach { k ->
                            CharKey(k, Modifier.weight(1f).height(keyHeight), keyTextSp) { tapHaptic(); stateHolder.onKeyChar(k) }
                        }
                        SpecialKey(Modifier.weight(1.4f).height(keyHeight), onClick = { tapHaptic(); stateHolder.onBackspace() }) {
                            Icon(Icons.AutoMirrored.Filled.Backspace, contentDescription = "Backspace", tint = TextPrimary, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }

            // Bottom Space / IME Switch / Enter Row (with Swipe Cursor Trackpad on Spacebar!)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                SpecialKey(
                    modifier = Modifier.weight(1.3f).height(keyHeight).testTag("key_symbols"),
                    active = keyLayer != KeyLayer.ALPHA,
                    onClick = { tapHaptic(); stateHolder.toggleKeyLayer(KeyLayer.SYMBOLS) }
                ) {
                    Text(if (keyLayer == KeyLayer.ALPHA) "?123" else "ABC", fontSize = 12.sp, color = TextPrimary, fontWeight = FontWeight.SemiBold)
                }

                SpecialKey(
                    modifier = Modifier.weight(0.9f).height(keyHeight).testTag("key_ime_switch"),
                    onClick = { stateHolder.hostBridge?.switchToNextIme() }
                ) {
                    Icon(Icons.Default.Language, contentDescription = "Switch keyboard", tint = TextPrimary, modifier = Modifier.size(18.dp))
                }

                CharKey(",", Modifier.weight(0.8f).height(keyHeight), keyTextSp) { tapHaptic(); stateHolder.onKeyChar(",") }

                // Spacebar with horizontal cursor trackpad gesture
                var dragAccum by remember { mutableFloatStateOf(0f) }
                Box(
                    modifier = Modifier
                        .weight(3.8f)
                        .height(keyHeight)
                        .clip(RoundedCornerShape(8.dp))
                        .background(CharcoalKeycap)
                        .border(0.5.dp, OutlineSubtle, RoundedCornerShape(8.dp))
                        .pointerInput(Unit) {
                            detectHorizontalDragGestures(
                                onDragEnd = { dragAccum = 0f },
                                onHorizontalDrag = { _, dragAmount ->
                                    dragAccum += dragAmount
                                    if (dragAccum > 24f) {
                                        stateHolder.hostBridge?.moveCursor(1)
                                        dragAccum = 0f
                                    } else if (dragAccum < -24f) {
                                        stateHolder.hostBridge?.moveCursor(-1)
                                        dragAccum = 0f
                                    }
                                }
                            )
                        }
                        .clickable {
                            tapHaptic()
                            stateHolder.onKeyChar(" ")
                        }
                        .testTag("key_space"),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "PRISM · ${ling.detectedLanguage.uppercase()} · ◀ ▶",
                        fontSize = 10.sp,
                        fontFamily = SpaceGroteskFontFamily,
                        color = TextSecondary
                    )
                }

                CharKey(".", Modifier.weight(0.8f).height(keyHeight), keyTextSp) { tapHaptic(); stateHolder.onKeyChar(".") }

                SpecialKey(
                    modifier = Modifier.weight(1.4f).height(keyHeight).testTag("key_enter"),
                    accent = true,
                    onClick = { tapHaptic(); stateHolder.hostBridge?.sendEnterOrAction() }
                ) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardReturn, contentDescription = "Enter", tint = CharcoalDeep, modifier = Modifier.size(18.dp))
                }
            }
        }
    }
}

@Composable
private fun IndicatorPill(text: String, color: Color, onClick: () -> Unit) {
    Surface(
        color = color.copy(alpha = 0.16f),
        shape = RoundedCornerShape(8.dp),
        modifier = Modifier
            .border(1.dp, color.copy(alpha = 0.55f), RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
    ) {
        Text(text, fontSize = 10.sp, color = color, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp))
    }
}

@Composable
private fun ToolbarIconBtn(icon: androidx.compose.ui.graphics.vector.ImageVector, desc: String, onClick: () -> Unit) {
    IconButton(onClick = onClick, modifier = Modifier.size(30.dp)) {
        Icon(icon, contentDescription = desc, tint = TextSecondary, modifier = Modifier.size(16.dp))
    }
}

@Composable
private fun KeyRow(
    keys: List<String>,
    shift: Int = 0,
    height: Dp,
    fontSizeSp: androidx.compose.ui.unit.TextUnit,
    horizontalInset: Dp = 0.dp,
    onKey: (String) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = horizontalInset),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        keys.forEach { k ->
            val label = if (shift > 0 && k.length == 1 && k[0].isLetter()) k.uppercase() else k
            CharKey(
                label = label,
                modifier = Modifier.weight(1f).height(height).testTag("key_$k"),
                fontSizeSp = fontSizeSp,
                onClick = { onKey(k) }
            )
        }
    }
}

@Composable
private fun CharKey(
    label: String,
    modifier: Modifier = Modifier,
    fontSizeSp: androidx.compose.ui.unit.TextUnit,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(CharcoalKeycap)
            .border(0.5.dp, OutlineSubtle, RoundedCornerShape(8.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Text(label, fontSize = fontSizeSp, fontFamily = InterFontFamily, color = TextPrimary, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun SpecialKey(
    modifier: Modifier = Modifier,
    active: Boolean = false,
    accent: Boolean = false,
    onClick: () -> Unit,
    content: @Composable BoxScope.() -> Unit
) {
    val bg = when {
        accent -> MaterialTheme.colorScheme.primary
        active -> UltravioletDim
        else -> CharcoalKeycapAlt
    }
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(bg)
            .border(0.5.dp, OutlineSubtle, RoundedCornerShape(8.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
        content = content
    )
}
