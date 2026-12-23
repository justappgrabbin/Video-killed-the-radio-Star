package com.example.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.app.CompanionViewModel
import com.example.data.OneHandedSide
import com.example.ui.theme.*

@Composable
fun SettingsGuideScreen(viewModel: CompanionViewModel) {
    val settings by viewModel.settings.collectAsStateWithLifecycle()
    val privacyRules by viewModel.privacyRules.collectAsStateWithLifecycle()
    var pkgInput by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Appearance, Privacy & Guide", style = MaterialTheme.typography.headlineMedium)

        // Theme & Layout
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalSurface), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Keyboard Aesthetic & Ergonomics", style = MaterialTheme.typography.titleMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    AccentPreset.entries.forEach { preset ->
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(preset.primary)
                                .border(if (settings.accentId == preset.id) 2.dp else 0.dp, Color.White, CircleShape)
                                .clickable { viewModel.updateSettings { it.copy(accentId = preset.id) } }
                        )
                    }
                }
                Text("Keyboard Height: ${String.format(java.util.Locale.US, "%.2fx", settings.keyboardHeightScale)}", fontSize = 12.sp)
                Slider(
                    value = settings.keyboardHeightScale,
                    onValueChange = { v -> viewModel.updateSettings { it.copy(keyboardHeightScale = v) } },
                    valueRange = 0.75f..1.35f
                )
                Text("Key Font Scale: ${String.format(java.util.Locale.US, "%.2fx", settings.keyFontScale)}", fontSize = 12.sp)
                Slider(
                    value = settings.keyFontScale,
                    onValueChange = { v -> viewModel.updateSettings { it.copy(keyFontScale = v) } },
                    valueRange = 0.8f..1.3f
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OneHandedSide.entries.forEach { side ->
                        FilterChip(
                            selected = settings.oneHandedSide == side,
                            onClick = { viewModel.updateSettings { it.copy(oneHandedSide = side) } },
                            label = { Text("1-Hand: ${side.name}", fontSize = 11.sp) }
                        )
                    }
                }
                ToggleLine("Dark Charcoal Theme", settings.darkTheme) { v -> viewModel.updateSettings { it.copy(darkTheme = v) } }
                ToggleLine("Show Number Row", settings.showNumberRow) { v -> viewModel.updateSettings { it.copy(showNumberRow = v) } }
                ToggleLine("Floating Keyboard Mode", settings.floatingMode) { v -> viewModel.updateSettings { it.copy(floatingMode = v) } }
                ToggleLine("Haptic Key Feedback", settings.hapticFeedback) { v -> viewModel.updateSettings { it.copy(hapticFeedback = v) } }
            }
        }

        // Privacy & Detection Controls
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalSurface), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Privacy & Per-Engine Controls", style = MaterialTheme.typography.titleMedium)
                ToggleLine("Incognito Typing (Global)", settings.incognitoMode) { v -> viewModel.updateSettings { it.copy(incognitoMode = v) } }
                ToggleLine("Personal Adaptive Learning", settings.learningEnabled) { v -> viewModel.updateSettings { it.copy(learningEnabled = v) } }
                ToggleLine("Context-Sensitive Autocorrect", settings.autoCorrectEnabled) { v -> viewModel.updateSettings { it.copy(autoCorrectEnabled = v) } }
                ToggleLine("Auto-Detect Claims (RECEIPTS)", settings.autoDetectClaims) { v -> viewModel.updateSettings { it.copy(autoDetectClaims = v) } }
                ToggleLine("Auto-Detect Math (MATH)", settings.autoDetectMath) { v -> viewModel.updateSettings { it.copy(autoDetectMath = v) } }
                ToggleLine("Auto-Detect Patterns (DISCOVER)", settings.autoDetectPatterns) { v -> viewModel.updateSettings { it.copy(autoDetectPatterns = v) } }
                ToggleLine("Auto-Detect Morphology (ETYMO)", settings.autoDetectEtymology) { v -> viewModel.updateSettings { it.copy(autoDetectEtymology = v) } }

                HorizontalDivider(color = OutlineSubtle)
                Text("Per-App Privacy Exclusions", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = pkgInput,
                        onValueChange = { pkgInput = it },
                        label = { Text("App package (e.g. com.bank.app)") },
                        modifier = Modifier.weight(1f)
                    )
                    Button(onClick = { viewModel.addPrivacyRule(pkgInput, true, true); pkgInput = "" }) { Text("Block") }
                }
                privacyRules.forEach { rule ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("${rule.packageName} (Incognito=${rule.incognitoForced})", fontSize = 12.sp, modifier = Modifier.weight(1f))
                        IconButton(onClick = { viewModel.deletePrivacyRule(rule.packageName) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Remove rule", tint = TextMuted)
                        }
                    }
                }
            }
        }

        // Capability Inventory & User Guide
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalElevated), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Capability Inventory & Quick Guide", style = MaterialTheme.typography.titleMedium, color = PrismCyan)
                Text("• TYPE: Trie/n-gram prediction, weighted Damerau-Levenshtein + Soundex autocorrect, intentional slang preservation, spacebar cursor trackpad, undo/redo.", fontSize = 11.sp, color = TextSecondary)
                Text("• DRAW: Non-LLM procedural engine (Phyllotaxis, L-Systems, Koch, Sierpinski, Mandelbrot, Voronoi, Rule 30/90/110, 3D Icosahedron/Torus/Cube/Mobius, Math Plots, Flowcharts, Morphology Trees, Knowledge Graphs, Freehand Ink) with SVG, PNG, Animated GIF89a, .OBJ, and JSON Recipe export.", fontSize = 11.sp, color = TextSecondary)
                Text("• PRISM: 13 deterministic rephrasing styles with intensity slider + 11-vector Communication Clarity analyzer.", fontSize = 11.sp, color = TextSecondary)
                Text("• RECEIPTS: 9-class claim detector, local BM25 full-text search, prior-research reuse, optional authorized Wikipedia/Crossref APIs, citation/quote/bibliography insertion.", fontSize = 11.sp, color = TextSecondary)
                Text("• MATH: Exact BigInteger rationals, symbolic d/dx differentiation, linear/quadratic solver, matrices, unit/dimensional analysis, boolean truth tables, counterexamples, multi-interpretation NL parsing.", fontSize = 11.sp, color = TextSecondary)
                Text("• ETYMO: Documented vs reconstructed (*) provenance, 7 morphological systems (incl. Semitic triliteral & Bantu noun-class & Turkish agglutination), false-cognate protection.", fontSize = 11.sp, color = TextSecondary)
                Text("• DISCOVER: Needleman-Wunsch alignment, autocorrelation, z-score anomalies, golden ratio convergence, structural hashing, Bonferroni guard, Discovery Graph.", fontSize = 11.sp, color = TextSecondary)
                Text("• TALK & DEV & AUTOMATA & HANDS: Offline SpeechRecognizer + acoustic diarization, pure-Kotlin sandboxed JS interpreter + JSON/Regex/Unicode tools, visual macro workflows, clipboard & sharing.", fontSize = 11.sp, color = TextSecondary)
            }
        }
    }
}

@Composable
private fun ToggleLine(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Text(label, fontSize = 13.sp, color = TextPrimary, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
