package com.example.ime.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.engine.receipts.SupportStatus
import com.example.ime.ImeStateHolder
import com.example.ime.KeyboardMode
import com.example.ui.theme.*
import kotlinx.coroutines.launch
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun PrismModePanel(stateHolder: ImeStateHolder) {
    val draft by stateHolder.draftBeforeCursor.collectAsStateWithLifecycle()
    val selected by stateHolder.selectedText.collectAsStateWithLifecycle()
    val candidates by stateHolder.rephraseCandidates.collectAsStateWithLifecycle()
    val clarity by stateHolder.clarityReport.collectAsStateWithLifecycle()
    val settings by stateHolder.settings.collectAsStateWithLifecycle()
    val incoming by stateHolder.incomingContext.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()

    var activeTab by remember { mutableIntStateOf(0) } // 0=Rephrase, 1=Clarity
    val targetText = selected.ifBlank { draft }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(290.dp)
            .background(CharcoalSurface)
            .padding(8.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            FilterChip(selected = activeTab == 0, onClick = { activeTab = 0 }, label = { Text("Rephrase (13 Styles)", fontSize = 11.sp) })
            FilterChip(selected = activeTab == 1, onClick = { activeTab = 1 }, label = { Text("Clarity (${clarity?.overallRisk ?: "OK"})", fontSize = 11.sp) })
            Spacer(Modifier.weight(1f))
            TextButton(onClick = { stateHolder.restoreOriginalDraft() }, contentPadding = PaddingValues(horizontal = 6.dp)) {
                Text("Restore", fontSize = 11.sp)
            }
        }

        if (activeTab == 0) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Tone Intensity ${(settings.toneIntensity * 100).toInt()}%", fontSize = 11.sp, color = TextSecondary)
                Slider(
                    value = settings.toneIntensity,
                    onValueChange = { v ->
                        scope.launch { stateHolder.repository.settingsStore.update { it.copy(toneIntensity = v) } }
                        stateHolder.runPrismAnalysis(targetText)
                    },
                    modifier = Modifier.weight(1f).height(24.dp)
                )
            }
            if (candidates.isEmpty()) {
                Text("Type or select a sentence in your app, then tap PRISM to generate non-LLM rephrasings.", fontSize = 12.sp, color = TextMuted)
            } else {
                candidates.forEach { cand ->
                    Surface(
                        color = CharcoalElevated,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth().clickable { stateHolder.applyRephrase(cand.text) }
                    ) {
                        Column(Modifier.padding(8.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(cand.style.label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                                Spacer(Modifier.width(6.dp))
                                Text(cand.style.tag, fontSize = 10.sp, color = TextMuted)
                                Spacer(Modifier.weight(1f))
                                Text("Tap to replace", fontSize = 10.sp, color = PrismCyan)
                            }
                            Spacer(Modifier.height(2.dp))
                            Text(cand.text, fontSize = 12.sp, color = TextPrimary)
                            Text(cand.transformationSummary, fontSize = 10.sp, color = TextSecondary)
                        }
                    }
                }
            }
        } else {
            OutlinedTextFieldCompact(
                value = incoming,
                onValueChange = { stateHolder.updateIncomingContext(it) },
                placeholder = "Optional: paste incoming message to check subject shift & shared terms"
            )
            val rep = clarity
            if (rep == null || rep.issues.isEmpty()) {
                Text("No ambiguity or tone-risk patterns detected in current draft.", fontSize = 12.sp, color = PrismEmerald)
            } else {
                Text("Speech Act: ${rep.speechAct} · Risk: ${rep.overallRisk}", fontSize = 11.sp, color = PrismAmber)
                rep.issues.forEach { issue ->
                    Surface(color = CharcoalElevated, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(8.dp)) {
                            Text("${issue.category.label} [${issue.severity}] · '${issue.span}'", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = MauveSecondary)
                            Text(issue.explanation, fontSize = 11.sp, color = TextPrimary)
                            Text("Fix: ${issue.neutralClarification}", fontSize = 10.sp, color = PrismCyan)
                        }
                    }
                }
                Button(onClick = { stateHolder.applyRephrase(rep.suggestedClarifiedDraft) }, modifier = Modifier.height(32.dp)) {
                    Text("Apply Clarified Formulation", fontSize = 11.sp)
                }
            }
        }
    }
}

@Composable
fun ReceiptsModePanel(stateHolder: ImeStateHolder) {
    val investigations by stateHolder.claimInvestigations.collectAsStateWithLifecycle()
    val draft by stateHolder.draftBeforeCursor.collectAsStateWithLifecycle()
    var customQuery by remember(draft) { mutableStateOf(draft) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(290.dp)
            .background(CharcoalSurface)
            .padding(8.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedTextFieldCompact(
                value = customQuery,
                onValueChange = { customQuery = it },
                placeholder = "Claim to investigate...",
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = { stateHolder.runReceiptsInvestigation(customQuery) },
                modifier = Modifier.height(34.dp).testTag("receipts_investigate_btn"),
                contentPadding = PaddingValues(horizontal = 10.dp)
            ) {
                Text("Verify", fontSize = 11.sp)
            }
        }

        if (investigations.isEmpty()) {
            Text("Detect claims automatically or enter a statement to verify against local & authorized sources.", fontSize = 11.sp, color = TextMuted)
        } else {
            investigations.forEach { inv ->
                val statusColor = when (inv.overallStatus) {
                    SupportStatus.DIRECT_SUPPORT -> PrismEmerald
                    SupportStatus.PARTIAL_SUPPORT -> PrismAmber
                    SupportStatus.CONTRADICTION -> PrismCoral
                    SupportStatus.INSUFFICIENT_EVIDENCE -> TextSecondary
                }
                Surface(color = CharcoalElevated, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(inv.claimType.label.uppercase(), fontSize = 10.sp, color = PrismCyan, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.width(8.dp))
                            Text(inv.overallStatus.label, fontSize = 10.sp, color = statusColor, fontWeight = FontWeight.Bold)
                            if (inv.reusedPriorResearch) {
                                Spacer(Modifier.width(6.dp))
                                Text("· Reused", fontSize = 10.sp, color = UltravioletBright)
                            }
                        }
                        Text(inv.claimText, fontSize = 11.sp, color = TextPrimary)
                        Text(inv.clarificationNote, fontSize = 10.sp, color = TextSecondary)
                        inv.evidence.forEachIndexed { idx, ev ->
                            Surface(color = CharcoalKeycapAlt, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                                Column(Modifier.padding(6.dp)) {
                                    Text("${ev.title} (${ev.author}, ${ev.date})", fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                                    Text(ev.passage, fontSize = 10.sp, color = TextSecondary)
                                    Row(
                                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        TextButton(onClick = {
                                            stateHolder.hostBridge?.commitText(" ${stateHolder.receiptsEngine.formatNumberedCitation(idx + 1, ev)}")
                                        }, contentPadding = PaddingValues(4.dp)) { Text("[${idx + 1}] Cite", fontSize = 10.sp) }
                                        TextButton(onClick = {
                                            stateHolder.hostBridge?.commitText("\n${stateHolder.receiptsEngine.formatSupportingQuote(ev)}\n")
                                        }, contentPadding = PaddingValues(4.dp)) { Text("Insert Quote", fontSize = 10.sp) }
                                        if (ev.sourceLink.isNotEmpty()) {
                                            TextButton(onClick = {
                                                stateHolder.hostBridge?.commitText(" ${ev.sourceLink}")
                                            }, contentPadding = PaddingValues(4.dp)) { Text("Link", fontSize = 10.sp) }
                                        }
                                    }
                                }
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (inv.evidence.isNotEmpty()) {
                                OutlinedButton(
                                    onClick = { stateHolder.hostBridge?.commitText("\n" + stateHolder.receiptsEngine.formatBibliography(inv.evidence)) },
                                    modifier = Modifier.height(28.dp),
                                    contentPadding = PaddingValues(horizontal = 8.dp)
                                ) { Text("Bibliography", fontSize = 10.sp) }
                            }
                            OutlinedButton(
                                onClick = { stateHolder.saveClaimToLibrary(inv) },
                                modifier = Modifier.height(28.dp),
                                contentPadding = PaddingValues(horizontal = 8.dp)
                            ) { Text("Save Receipt", fontSize = 10.sp) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun MathModePanel(stateHolder: ImeStateHolder) {
    val mathRes by stateHolder.mathResult.collectAsStateWithLifecycle()
    val draft by stateHolder.draftBeforeCursor.collectAsStateWithLifecycle()
    var exprInput by remember(draft) { mutableStateOf(draft.ifBlank { "d/dx x^3 + sin(x)" }) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(290.dp)
            .background(CharcoalSurface)
            .padding(8.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedTextFieldCompact(
                value = exprInput,
                onValueChange = { exprInput = it },
                placeholder = "Equation, NL math, convert units, det [[1,2],[3,4]], d/dx...",
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = { stateHolder.runMathAnalysis(exprInput) },
                modifier = Modifier.height(34.dp).testTag("math_solve_btn"),
                contentPadding = PaddingValues(horizontal = 10.dp)
            ) {
                Text("Solve", fontSize = 11.sp)
            }
        }

        val res = mathRes
        if (res != null && res.detected) {
            Surface(color = CharcoalElevated, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("${res.domain} ${res.verificationStatus?.let { "· $it" } ?: ""}", fontSize = 10.sp, color = PrismCyan, fontWeight = FontWeight.Bold)
                    Text(res.exactResult, fontSize = 14.sp, fontFamily = JetBrainsMonoFontFamily, color = TextPrimary, fontWeight = FontWeight.Bold)
                    res.steps.forEach { step ->
                        Text("• $step", fontSize = 10.sp, color = TextSecondary, fontFamily = JetBrainsMonoFontFamily)
                    }
                    if (res.interpretations.isNotEmpty()) {
                        Text("Multiple Valid Interpretations:", fontSize = 10.sp, color = PrismAmber, fontWeight = FontWeight.SemiBold)
                        res.interpretations.forEach { interp ->
                            Text("  - ${interp.label}: ${interp.expression} = ${interp.result}", fontSize = 10.sp, color = TextPrimary)
                        }
                    }
                    res.concepts.forEach { c ->
                        Surface(color = CharcoalKeycapAlt, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(6.dp)) {
                                Text("Concept: ${c.name} (${c.formula})", fontSize = 10.sp, color = UltravioletBright, fontWeight = FontWeight.Bold)
                                Text(c.definition, fontSize = 10.sp, color = TextSecondary)
                            }
                        }
                    }

                    // Live Function Plot inside Math Mode
                    res.plotExpression?.let { plotExpr ->
                        val pts = remember(plotExpr) { stateHolder.mathEngine.samplePlot(plotExpr) }
                        if (pts.isNotEmpty()) {
                            Canvas(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(74.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(CharcoalDeep)
                            ) {
                                val minY = pts.minOf { it.second }.coerceAtMost(-1.0)
                                val maxY = pts.maxOf { it.second }.coerceAtLeast(1.0)
                                val spanY = (maxY - minY).coerceAtLeast(1e-3)
                                val path = Path()
                                pts.forEachIndexed { idx, (x, y) ->
                                    val px = ((x + 6.0) / 12.0).toFloat() * size.width
                                    val py = size.height - ((y - minY) / spanY).toFloat() * size.height
                                    if (idx == 0) path.moveTo(px, py) else path.lineTo(px, py)
                                }
                                drawPath(path, color = PrismCyan, style = Stroke(2.2f))
                            }
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedButton(onClick = { stateHolder.hostBridge?.commitText(res.exactResult) }, modifier = Modifier.height(28.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                            Text("Insert Result", fontSize = 10.sp)
                        }
                        OutlinedButton(onClick = { stateHolder.hostBridge?.commitText(res.unicodeMath) }, modifier = Modifier.height(28.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                            Text("Unicode", fontSize = 10.sp)
                        }
                        OutlinedButton(onClick = { stateHolder.hostBridge?.commitText("$${res.latex}$") }, modifier = Modifier.height(28.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                            Text("LaTeX", fontSize = 10.sp)
                        }
                        if (res.plotExpression != null) {
                            OutlinedButton(onClick = {
                                stateHolder.updateDrawPrompt("plot ${res.plotExpression}")
                                stateHolder.selectMode(KeyboardMode.DRAW)
                            }, modifier = Modifier.height(28.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                                Text("Plot in Draw", fontSize = 10.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun EtymoModePanel(stateHolder: ImeStateHolder) {
    val etymo by stateHolder.etymoResult.collectAsStateWithLifecycle()
    val comp by stateHolder.comparativeResult.collectAsStateWithLifecycle()
    val draft by stateHolder.draftBeforeCursor.collectAsStateWithLifecycle()
    var wordInput by remember(draft) { mutableStateOf(Regex("[a-zA-Z-]+").findAll(draft).lastOrNull()?.value ?: "algorithm") }
    var compareWord by remember { mutableStateOf("algebra") }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(290.dp)
            .background(CharcoalSurface)
            .padding(8.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedTextFieldCompact(value = wordInput, onValueChange = { wordInput = it }, placeholder = "Word...", modifier = Modifier.weight(1f))
            Button(onClick = { stateHolder.runEtymoAnalysis(wordInput) }, modifier = Modifier.height(34.dp), contentPadding = PaddingValues(horizontal = 10.dp)) {
                Text("Trace", fontSize = 11.sp)
            }
            OutlinedTextFieldCompact(value = compareWord, onValueChange = { compareWord = it }, placeholder = "Compare...", modifier = Modifier.weight(0.8f))
            FilledTonalButton(onClick = { stateHolder.runComparativeEtymo(wordInput, compareWord) }, modifier = Modifier.height(34.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                Text("vs", fontSize = 11.sp)
            }
        }

        etymo?.let { res ->
            Surface(color = CharcoalElevated, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("${res.word.uppercase()} · ${res.system.label}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PrismCyan)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        res.morphemes.forEach { m ->
                            Surface(color = CharcoalKeycap, shape = RoundedCornerShape(8.dp)) {
                                Column(Modifier.padding(horizontal = 8.dp, vertical = 4.dp)) {
                                    Text(m.text, fontSize = 11.sp, fontFamily = JetBrainsMonoFontFamily, color = UltravioletBright, fontWeight = FontWeight.Bold)
                                    Text("${m.role}: ${m.gloss}", fontSize = 9.sp, color = TextSecondary)
                                }
                            }
                        }
                    }
                    res.pathway.forEach { stage ->
                        Text("→ [${stage.status.label}] ${stage.era} ${stage.language}: ${stage.form} — '${stage.meaning}'", fontSize = 10.sp, color = TextPrimary)
                    }
                    if (res.cognates.isNotEmpty()) {
                        Text("Cognates: ${res.cognates.joinToString("; ") { "${it.language} '${it.form}' (${it.relationshipType})" }}", fontSize = 10.sp, color = MauveSecondary)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedButton(onClick = { stateHolder.hostBridge?.commitText("${res.summary} (${res.citation})") }, modifier = Modifier.height(28.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                            Text("Insert Finding", fontSize = 10.sp)
                        }
                        OutlinedButton(onClick = {
                            stateHolder.updateDrawPrompt("morphology ${res.word}")
                            stateHolder.selectMode(KeyboardMode.DRAW)
                        }, modifier = Modifier.height(28.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                            Text("Morph Tree", fontSize = 10.sp)
                        }
                    }
                }
            }
        }

        comp?.let { c ->
            Surface(color = CharcoalKeycapAlt, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(8.dp)) {
                    Text("Comparative: ${c.wordA} ↔ ${c.wordB} · ${c.relationship}", fontSize = 10.sp, color = PrismAmber, fontWeight = FontWeight.Bold)
                    Text(c.distinctionNote, fontSize = 10.sp, color = TextSecondary)
                }
            }
        }
    }
}

@Composable
fun DiscoverModePanel(stateHolder: ImeStateHolder) {
    val report by stateHolder.patternReport.collectAsStateWithLifecycle()
    val cross by stateHolder.crossInvestigation.collectAsStateWithLifecycle()
    val nodes by stateHolder.discoveryNodes.collectAsStateWithLifecycle()
    val edges by stateHolder.discoveryEdges.collectAsStateWithLifecycle()
    val draft by stateHolder.draftBeforeCursor.collectAsStateWithLifecycle()

    var inputA by remember(draft) { mutableStateOf(draft.ifBlank { "1, 1, 2, 3, 5, 8, 13" }) }
    var inputB by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(290.dp)
            .background(CharcoalSurface)
            .padding(8.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedTextFieldCompact(value = inputA, onValueChange = { inputA = it }, placeholder = "Sequence, text, or structure...", modifier = Modifier.weight(1f))
            OutlinedTextFieldCompact(value = inputB, onValueChange = { inputB = it }, placeholder = "Compare domain B (opt)", modifier = Modifier.weight(0.8f))
            Button(onClick = { stateHolder.runDiscoveryAnalysis(inputA, inputB.ifBlank { null }) }, modifier = Modifier.height(34.dp), contentPadding = PaddingValues(horizontal = 10.dp)) {
                Text("Scan", fontSize = 11.sp)
            }
        }

        report?.let { rep ->
            Text("Entropy: ${String.format(java.util.Locale.US, "%.2f", rep.shannonEntropy)} bits · Hash: ${rep.structuralHash}", fontSize = 10.sp, fontFamily = JetBrainsMonoFontFamily, color = TextSecondary)
            Text(rep.multipleComparisonNote, fontSize = 9.sp, color = TextMuted)
            rep.patterns.forEach { p ->
                Surface(color = CharcoalElevated, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text("${p.title} · ${(p.confidence * 100).toInt()}%", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = PrismCyan)
                        Text("${p.category.label} · ${p.evidentiaryStatus}", fontSize = 10.sp, color = PrismEmerald)
                        Text("Test (${p.testMethod}): ${p.testOutcome}", fontSize = 10.sp, color = TextSecondary)
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(onClick = {
                                stateHolder.saveDiscovery(p.title, p.category.label, p.structureDescription, "pattern", p.evidentiaryStatus)
                            }, modifier = Modifier.height(26.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                                Text("Save to Graph", fontSize = 10.sp)
                            }
                            OutlinedButton(onClick = {
                                stateHolder.hostBridge?.commitText("${p.title} [${p.evidentiaryStatus}]: ${p.testOutcome}")
                            }, modifier = Modifier.height(26.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
                                Text("Insert", fontSize = 10.sp)
                            }
                        }
                    }
                }
            }
        }

        cross?.suggestedConnections?.forEach { link ->
            Text("⚡ $link", fontSize = 10.sp, color = UltravioletBright)
        }

        // Mini Persistent Discovery Graph Canvas
        if (nodes.isNotEmpty()) {
            Text("Persistent Discovery Graph (${nodes.size} nodes, ${edges.size} edges)", fontSize = 10.sp, color = TextSecondary)
            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(90.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(CharcoalDeep)
            ) {
                val subset = nodes.take(8)
                val cx = size.width / 2f
                val cy = size.height / 2f
                val pos = subset.mapIndexed { idx, _ ->
                    val a = idx * 2.0 * Math.PI / subset.size
                    Offset(cx + 110f * cos(a).toFloat(), cy + 28f * sin(a).toFloat())
                }
                val idToPos = subset.mapIndexed { idx, n -> n.id to pos[idx] }.toMap()
                edges.forEach { e ->
                    val p1 = idToPos[e.fromNodeId]
                    val p2 = idToPos[e.toNodeId]
                    if (p1 != null && p2 != null) {
                        drawLine(PrismCyan.copy(alpha = 0.6f), p1, p2, strokeWidth = 2f)
                    }
                }
                subset.forEachIndexed { idx, n ->
                    drawCircle(if (n.isNewlyDiscovered) UltravioletPrimary else MauveSecondary, radius = 9f, center = pos[idx])
                }
            }
        }
    }
}

@Composable
fun OutlinedTextFieldCompact(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(CharcoalElevated)
            .border(1.dp, OutlineSubtle, RoundedCornerShape(8.dp))
            .padding(horizontal = 8.dp, vertical = 7.dp)
    ) {
        if (value.isEmpty()) {
            Text(placeholder, fontSize = 11.sp, color = TextMuted)
        }
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            singleLine = true,
            textStyle = TextStyle(color = TextPrimary, fontSize = 11.sp, fontFamily = JetBrainsMonoFontFamily),
            cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
            modifier = Modifier.fillMaxWidth()
        )
    }
}
