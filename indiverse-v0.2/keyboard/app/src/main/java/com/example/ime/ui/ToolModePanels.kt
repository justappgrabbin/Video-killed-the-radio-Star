package com.example.ime.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.engine.dev.DevLanguage
import com.example.engine.voice.TranscriptFormat
import com.example.ime.ImeStateHolder
import com.example.ui.theme.*
import kotlinx.coroutines.launch

@Composable
fun TalkModePanel(stateHolder: ImeStateHolder) {
    val voiceState by stateHolder.voiceState.collectAsStateWithLifecycle()
    var selectedFormat by remember { mutableStateOf(TranscriptFormat.TRANSCRIPT) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(270.dp)
            .background(CharcoalSurface)
            .padding(8.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(if (voiceState.isListening) PrismCoral else MaterialTheme.colorScheme.primary)
                    .clickable { stateHolder.toggleVoiceRecording() }
                    .testTag("talk_mic_button"),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (voiceState.isListening) Icons.Default.Stop else Icons.Default.Mic,
                    contentDescription = "Toggle voice dictation",
                    tint = CharcoalDeep
                )
            }
            Column(Modifier.weight(1f)) {
                Text(
                    text = if (voiceState.isListening) "Listening · ${voiceState.activeSpeakerLabel}" else "Offline Voice & Diarization",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
                Text(voiceState.statusMessage, fontSize = 10.sp, color = TextSecondary)
                LinearProgressIndicator(
                    progress = { voiceState.amplitudeLevel },
                    modifier = Modifier.fillMaxWidth().height(4.dp).padding(top = 2.dp),
                    color = PrismCyan
                )
            }
        }

        if (voiceState.partialText.isNotBlank()) {
            Text("Partial: ${voiceState.partialText}", fontSize = 11.sp, color = PrismAmber)
        }

        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            TranscriptFormat.entries.forEach { fmt ->
                FilterChip(selected = selectedFormat == fmt, onClick = { selectedFormat = fmt }, label = { Text(fmt.label, fontSize = 10.sp) })
            }
        }

        if (voiceState.segments.isEmpty()) {
            Text("Voice commands: 'delete last word', 'undo', 'new line', 'open math', 'verify this', or speak naturally with 'period' / 'comma'.", fontSize = 11.sp, color = TextMuted)
        } else {
            voiceState.segments.forEach { seg ->
                Surface(color = CharcoalElevated, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(6.dp)) {
                        Text(
                            text = "${seg.speakerLabel} ${if (seg.isConfirmedIdentity) "✓" else "(Unconfirmed Cluster)"}",
                            fontSize = 10.sp,
                            color = if (seg.isConfirmedIdentity) PrismEmerald else MauveSecondary
                        )
                        Text(seg.text, fontSize = 11.sp, color = TextPrimary)
                    }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Button(onClick = {
                    val out = stateHolder.voiceEngine.formatConversation(selectedFormat)
                    if (out.isNotEmpty()) stateHolder.hostBridge?.commitText(out)
                }, modifier = Modifier.height(30.dp)) {
                    Text("Insert ${selectedFormat.label}", fontSize = 10.sp)
                }
                OutlinedButton(onClick = { stateHolder.voiceEngine.clearSegments() }, modifier = Modifier.height(30.dp)) {
                    Text("Clear", fontSize = 10.sp)
                }
            }
        }
    }
}

@Composable
fun DevModePanel(stateHolder: ImeStateHolder) {
    val code by stateHolder.devCode.collectAsStateWithLifecycle()
    val analysis by stateHolder.devAnalysis.collectAsStateWithLifecycle()
    val execRes by stateHolder.devExecResult.collectAsStateWithLifecycle()
    var subTool by remember { mutableIntStateOf(0) } // 0=Editor/JS, 1=JSON/Regex/Hex
    var regexPattern by remember { mutableStateOf("\\b[a-zA-Z]+\\b") }
    var regexSample by remember { mutableStateOf("Prism Keys 2026 offline AST") }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(300.dp)
            .background(CharcoalSurface)
            .padding(8.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            FilterChip(selected = subTool == 0, onClick = { subTool = 0 }, label = { Text("AST & JS Runtime", fontSize = 10.sp) })
            FilterChip(selected = subTool == 1, onClick = { subTool = 1 }, label = { Text("JSON / Regex / Hex", fontSize = 10.sp) })
            Spacer(Modifier.weight(1f))
            analysis?.let {
                Text("${it.language.label} · ${if (it.syntaxValid) "Valid" else "Error"}", fontSize = 10.sp, color = if (it.syntaxValid) PrismEmerald else PrismCoral)
            }
        }

        if (subTool == 0) {
            // Snippets
            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                stateHolder.developerEngine.snippets.forEach { (title, body) ->
                    AssistChip(onClick = { stateHolder.updateDevCode(body) }, label = { Text(title, fontSize = 10.sp) })
                }
            }

            OutlinedTextFieldCompact(value = code, onValueChange = { stateHolder.updateDevCode(it) }, placeholder = "Write JS / Kotlin / Python / JSON...")

            // Syntax highlighted preview
            analysis?.let { a ->
                val annotated = buildAnnotatedString {
                    a.highlightedTokens.forEach { tok ->
                        val color = when (tok.kind) {
                            "keyword" -> UltravioletBright
                            "string" -> PrismEmerald
                            "number" -> PrismAmber
                            "comment" -> TextMuted
                            "operator" -> PrismCyan
                            else -> TextPrimary
                        }
                        withStyle(SpanStyle(color = color)) { append(tok.text) }
                    }
                }
                Surface(color = CharcoalDeep, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Text(annotated, fontSize = 10.sp, fontFamily = JetBrainsMonoFontFamily, modifier = Modifier.padding(6.dp))
                }
                a.detectedAlgorithms.forEach { alg ->
                    Text("Algorithm: $alg", fontSize = 10.sp, color = PrismCyan)
                }
                a.diagnostics.forEach { diag ->
                    Text(diag, fontSize = 10.sp, color = PrismCoral)
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Button(
                    onClick = { stateHolder.executeDevCode() },
                    modifier = Modifier.height(30.dp).testTag("dev_run_js_btn"),
                    contentPadding = PaddingValues(horizontal = 10.dp)
                ) {
                    Icon(Icons.Default.PlayArrow, contentDescription = "Run JS", modifier = Modifier.size(14.dp))
                    Text("Run JS", fontSize = 10.sp)
                }
                OutlinedButton(onClick = { stateHolder.hostBridge?.commitText(code) }, modifier = Modifier.height(30.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                    Text("Insert Code", fontSize = 10.sp)
                }
                OutlinedButton(onClick = {
                    val py = stateHolder.developerEngine.convertMathToCode(code, DevLanguage.PYTHON)
                    stateHolder.hostBridge?.commitText(py)
                }, modifier = Modifier.height(30.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                    Text("Math→Py", fontSize = 10.sp)
                }
            }

            execRes?.let { res ->
                Surface(color = CharcoalElevated, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(6.dp)) {
                        Text(if (res.success) "Output (${res.elapsedMs}ms):" else "Runtime Error:", fontSize = 10.sp, color = if (res.success) PrismEmerald else PrismCoral, fontWeight = FontWeight.Bold)
                        if (res.stdout.isNotEmpty()) Text(res.stdout, fontSize = 11.sp, fontFamily = JetBrainsMonoFontFamily, color = TextPrimary)
                        if (res.error != null) Text(res.error, fontSize = 10.sp, color = PrismCoral)
                        else if (res.returnValue != "null") Text("=> ${res.returnValue}", fontSize = 10.sp, color = PrismCyan, fontFamily = JetBrainsMonoFontFamily)
                    }
                }
            }
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedButton(onClick = {
                    stateHolder.developerEngine.formatJson(code, minify = false).onSuccess { stateHolder.updateDevCode(it) }
                }, modifier = Modifier.height(28.dp)) { Text("Pretty JSON", fontSize = 10.sp) }
                OutlinedButton(onClick = {
                    stateHolder.developerEngine.formatJson(code, minify = true).onSuccess { stateHolder.updateDevCode(it) }
                }, modifier = Modifier.height(28.dp)) { Text("Minify JSON", fontSize = 10.sp) }
            }
            OutlinedTextFieldCompact(value = regexPattern, onValueChange = { regexPattern = it }, placeholder = "Regex pattern")
            OutlinedTextFieldCompact(value = regexSample, onValueChange = { regexSample = it }, placeholder = "Test string")
            val matches = stateHolder.developerEngine.testRegex(regexPattern, regexSample)
            Text(matches.joinToString(" | "), fontSize = 10.sp, color = PrismCyan, fontFamily = JetBrainsMonoFontFamily)
            Text("Unicode Inspector:\n${stateHolder.developerEngine.inspectUnicode(regexSample.take(6))}", fontSize = 10.sp, color = TextSecondary, fontFamily = JetBrainsMonoFontFamily)
        }
    }
}

@Composable
fun AutomataHandsPanel(stateHolder: ImeStateHolder, showHandsTab: Boolean) {
    val macros by stateHolder.macros.collectAsStateWithLifecycle()
    val outcome by stateHolder.macroOutcome.collectAsStateWithLifecycle()
    val clipboard by stateHolder.clipboardEntries.collectAsStateWithLifecycle()
    val draft by stateHolder.draftBeforeCursor.collectAsStateWithLifecycle()
    val settings by stateHolder.settings.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()

    var clipSearch by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(270.dp)
            .background(CharcoalSurface)
            .padding(8.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        if (!showHandsTab) {
            Text("AUTOMATA · Executable Workflows & Macros", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PrismCyan)
            macros.forEach { macro ->
                Surface(color = CharcoalElevated, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text("${macro.name} (${macro.triggerAbbrev})", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Text(macro.description, fontSize = 10.sp, color = TextSecondary)
                        }
                        Button(onClick = { stateHolder.runMacro(macro, confirmed = true) }, modifier = Modifier.height(28.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                            Text("Run", fontSize = 10.sp)
                        }
                    }
                }
            }
            outcome?.let { out ->
                Surface(color = CharcoalKeycapAlt, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(6.dp)) {
                        Text("Last Run: ${out.macroName} (${if (out.success) "OK" else "Blocked"})", fontSize = 10.sp, color = PrismEmerald)
                        out.logs.forEach { Text("• $it", fontSize = 9.sp, color = TextSecondary) }
                    }
                }
            }
        } else {
            Text("HANDS · Permission-Controlled System & Clipboard Actions", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = MauveSecondary)
            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilledTonalButton(onClick = { stateHolder.hostBridge?.shareFileOrText(null, "text/plain", draft) }, modifier = Modifier.height(30.dp)) {
                    Text("Share Draft", fontSize = 10.sp)
                }
                FilledTonalButton(onClick = { stateHolder.hostBridge?.openCompanionSettings() }, modifier = Modifier.height(30.dp)) {
                    Text("Knowledge Studio", fontSize = 10.sp)
                }
                FilledTonalButton(onClick = { stateHolder.hostBridge?.showImePicker() }, modifier = Modifier.height(30.dp)) {
                    Text("Switch IME", fontSize = 10.sp)
                }
                FilterChip(
                    selected = settings.incognitoMode,
                    onClick = { scope.launch { stateHolder.repository.settingsStore.update { it.copy(incognitoMode = !it.incognitoMode) } } },
                    label = { Text(if (settings.incognitoMode) "Incognito ON" else "Incognito OFF", fontSize = 10.sp) }
                )
            }
            OutlinedTextFieldCompact(value = clipSearch, onValueChange = { clipSearch = it }, placeholder = "Search clipboard history...")
            val filtered = clipboard.filter { clipSearch.isBlank() || it.content.contains(clipSearch, true) }
            if (filtered.isEmpty()) {
                Text("Clipboard history empty (paused automatically in Incognito/Password fields).", fontSize = 10.sp, color = TextMuted)
            } else {
                filtered.take(8).forEach { entry ->
                    Surface(
                        color = CharcoalElevated,
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.fillMaxWidth().clickable { stateHolder.hostBridge?.commitText(entry.content) }
                    ) {
                        Row(Modifier.padding(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(entry.content.take(70), fontSize = 11.sp, color = TextPrimary, modifier = Modifier.weight(1f))
                            IconButton(onClick = {
                                scope.launch { stateHolder.repository.db.clipboardDao().update(entry.copy(pinned = !entry.pinned)) }
                            }, modifier = Modifier.size(28.dp)) {
                                Icon(Icons.Default.PushPin, contentDescription = "Pin clipboard item", tint = if (entry.pinned) PrismAmber else TextMuted, modifier = Modifier.size(14.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}
