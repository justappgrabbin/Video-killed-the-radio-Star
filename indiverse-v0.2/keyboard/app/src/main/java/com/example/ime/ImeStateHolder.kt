package com.example.ime

import android.content.Context
import android.content.Intent
import android.net.Uri
import com.example.data.*
import com.example.engine.automation.AutomationEngine
import com.example.engine.automation.MacroExecutionOutcome
import com.example.engine.clarity.ClarityEngine
import com.example.engine.clarity.ClarityReport
import com.example.engine.dev.DevAnalysisResult
import com.example.engine.dev.DeveloperEngine
import com.example.engine.dev.ExecutionResult
import com.example.engine.discovery.CrossEngineInvestigation
import com.example.engine.discovery.DiscoveryCoordinator
import com.example.engine.discovery.LiveDetectionBadges
import com.example.engine.etymology.ComparativeLinguisticResult
import com.example.engine.etymology.EtymologyAnalysis
import com.example.engine.etymology.EtymologyEngine
import com.example.engine.linguistic.LinguisticAnalysis
import com.example.engine.linguistic.LinguisticEngine
import com.example.engine.math.MathAnalysisResult
import com.example.engine.math.MathEngine
import com.example.engine.pattern.PatternEngine
import com.example.engine.pattern.PatternReport
import com.example.engine.receipts.ClaimInvestigation
import com.example.engine.receipts.ReceiptsEngine
import com.example.engine.rephrase.RephraseCandidate
import com.example.engine.rephrase.RephraseStyle
import com.example.engine.rephrase.RephrasingEngine
import com.example.engine.visual.*
import com.example.engine.voice.VoiceAndDiarizationEngine
import com.example.engine.voice.VoiceCommandAction
import com.example.engine.voice.VoiceUiState
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

enum class KeyboardMode(val label: String, val shortTag: String) {
    TYPE("TYPE", "Type"),
    DRAW("DRAW", "Draw"),
    TALK("TALK", "Talk"),
    PRISM("PRISM", "Prism"),
    RECEIPTS("RECEIPTS", "Receipts"),
    DISCOVER("DISCOVER", "Discover"),
    MATH("MATH", "Math"),
    ETYMO("ETYMO", "Etymo"),
    DEV("DEV", "Dev"),
    AUTOMATA("AUTOMATA", "Automata"),
    HANDS("HANDS", "Hands")
}

enum class KeyLayer { ALPHA, SYMBOLS, MATH_SYMBOLS, DEV_SYMBOLS }

interface ImeHostBridge {
    fun commitText(text: String)
    fun deleteBackward(count: Int = 1)
    fun replaceWordBeforeCursor(oldWord: String, newWord: String)
    fun replaceAllOrSelection(newText: String)
    fun sendEnterOrAction()
    fun moveCursor(delta: Int)
    fun selectAll()
    fun copySelectionOrAll()
    fun undoHostText()
    fun redoHostText()
    fun switchToNextIme()
    fun showImePicker()
    fun commitVisualContent(bytes: ByteArray, mimeType: String, fileName: String, description: String): Boolean
    fun shareFileOrText(uri: Uri?, mimeType: String, text: String?)
    fun openExternalUrl(url: String)
    fun openCompanionSettings()
}

class ImeStateHolder(
    private val context: Context,
    val repository: PrismRepository
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    val linguisticEngine = LinguisticEngine()
    val rephrasingEngine = RephrasingEngine()
    val clarityEngine = ClarityEngine()
    val receiptsEngine = ReceiptsEngine()
    val mathEngine = MathEngine()
    val etymologyEngine = EtymologyEngine()
    val patternEngine = PatternEngine()
    val visualEngine = ProceduralVisualEngine(mathEngine, etymologyEngine)
    val voiceEngine = VoiceAndDiarizationEngine(context)
    val developerEngine = DeveloperEngine()
    val automationEngine = AutomationEngine(mathEngine, rephrasingEngine, receiptsEngine, developerEngine)
    val discoveryCoordinator = DiscoveryCoordinator(mathEngine, etymologyEngine, patternEngine, receiptsEngine)

    var hostBridge: ImeHostBridge? = null

    private val _activeMode = MutableStateFlow(KeyboardMode.TYPE)
    val activeMode: StateFlow<KeyboardMode> = _activeMode.asStateFlow()

    private val _workspaceExpanded = MutableStateFlow(false)
    val workspaceExpanded: StateFlow<Boolean> = _workspaceExpanded.asStateFlow()

    private val _keyLayer = MutableStateFlow(KeyLayer.ALPHA)
    val keyLayer: StateFlow<KeyLayer> = _keyLayer.asStateFlow()

    private val _shiftState = MutableStateFlow(1) // 0=lower, 1=once, 2=capsLock
    val shiftState: StateFlow<Int> = _shiftState.asStateFlow()

    private val _isSecureField = MutableStateFlow(false)
    val isSecureField: StateFlow<Boolean> = _isSecureField.asStateFlow()

    private val _currentPackage = MutableStateFlow("")
    val currentPackage: StateFlow<String> = _currentPackage.asStateFlow()

    private val _draftBeforeCursor = MutableStateFlow("")
    val draftBeforeCursor: StateFlow<String> = _draftBeforeCursor.asStateFlow()

    private val _selectedText = MutableStateFlow("")
    val selectedText: StateFlow<String> = _selectedText.asStateFlow()

    private val _linguisticAnalysis = MutableStateFlow(
        LinguisticAnalysis("en", 1.0, emptyList(), null, null, emptyList(), false)
    )
    val linguisticAnalysis: StateFlow<LinguisticAnalysis> = _linguisticAnalysis.asStateFlow()

    private val _liveBadges = MutableStateFlow(LiveDetectionBadges())
    val liveBadges: StateFlow<LiveDetectionBadges> = _liveBadges.asStateFlow()

    // Mode states
    private val _rephraseCandidates = MutableStateFlow<List<RephraseCandidate>>(emptyList())
    val rephraseCandidates: StateFlow<List<RephraseCandidate>> = _rephraseCandidates.asStateFlow()

    private val _clarityReport = MutableStateFlow<ClarityReport?>(null)
    val clarityReport: StateFlow<ClarityReport?> = _clarityReport.asStateFlow()

    private val _incomingContext = MutableStateFlow("")
    val incomingContext: StateFlow<String> = _incomingContext.asStateFlow()

    private val _claimInvestigations = MutableStateFlow<List<ClaimInvestigation>>(emptyList())
    val claimInvestigations: StateFlow<List<ClaimInvestigation>> = _claimInvestigations.asStateFlow()

    private val _mathResult = MutableStateFlow<MathAnalysisResult?>(null)
    val mathResult: StateFlow<MathAnalysisResult?> = _mathResult.asStateFlow()

    private val _etymoResult = MutableStateFlow<EtymologyAnalysis?>(null)
    val etymoResult: StateFlow<EtymologyAnalysis?> = _etymoResult.asStateFlow()

    private val _comparativeResult = MutableStateFlow<ComparativeLinguisticResult?>(null)
    val comparativeResult: StateFlow<ComparativeLinguisticResult?> = _comparativeResult.asStateFlow()

    private val _patternReport = MutableStateFlow<PatternReport?>(null)
    val patternReport: StateFlow<PatternReport?> = _patternReport.asStateFlow()

    private val _crossInvestigation = MutableStateFlow<CrossEngineInvestigation?>(null)
    val crossInvestigation: StateFlow<CrossEngineInvestigation?> = _crossInvestigation.asStateFlow()

    // Draw mode state
    private val _visualParams = MutableStateFlow(VisualRecipeParams())
    val visualParams: StateFlow<VisualRecipeParams> = _visualParams.asStateFlow()

    private val _freehandStrokes = MutableStateFlow<List<VisualPrimitive.Polyline>>(emptyList())
    val freehandStrokes: StateFlow<List<VisualPrimitive.Polyline>> = _freehandStrokes.asStateFlow()

    private val _drawTimeT = MutableStateFlow(0f)
    val drawTimeT: StateFlow<Float> = _drawTimeT.asStateFlow()

    private val _isAnimatingDraw = MutableStateFlow(false)
    val isAnimatingDraw: StateFlow<Boolean> = _isAnimatingDraw.asStateFlow()

    private val _visualScene = MutableStateFlow(visualEngine.generate(VisualRecipeParams()))
    val visualScene: StateFlow<VisualScene> = _visualScene.asStateFlow()

    private val _drawStatus = MutableStateFlow("")
    val drawStatus: StateFlow<String> = _drawStatus.asStateFlow()

    // Dev mode state
    private val _devCode = MutableStateFlow("function fib(n) {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i = i + 1) {\n    let t = a + b; a = b; b = t;\n  }\n  return a;\n}\nconsole.log('fib(10)=', fib(10));")
    val devCode: StateFlow<String> = _devCode.asStateFlow()

    private val _devAnalysis = MutableStateFlow<DevAnalysisResult?>(null)
    val devAnalysis: StateFlow<DevAnalysisResult?> = _devAnalysis.asStateFlow()

    private val _devExecResult = MutableStateFlow<ExecutionResult?>(null)
    val devExecResult: StateFlow<ExecutionResult?> = _devExecResult.asStateFlow()

    // Automation outcome
    private val _macroOutcome = MutableStateFlow<MacroExecutionOutcome?>(null)
    val macroOutcome: StateFlow<MacroExecutionOutcome?> = _macroOutcome.asStateFlow()

    // Undo buffer for internal text replacement
    private var lastUndoSnapshot: String? = null
    private var lastAutoCorrection: Pair<String, String>? = null
    private var scanJob: Job? = null
    private var animJob: Job? = null

    val settings: StateFlow<KeyboardSettings> = repository.settingsFlow
        .stateIn(scope, SharingStarted.Eagerly, KeyboardSettings())

    val vocabulary: StateFlow<List<VocabularyWordEntity>> = repository.vocabularyFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val mistakes: StateFlow<List<TypingMistakeEntity>> = repository.mistakesFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val macros: StateFlow<List<TextMacroEntity>> = repository.macrosFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val clipboardEntries: StateFlow<List<ClipboardEntryEntity>> = repository.clipboardFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val documents: StateFlow<List<KnowledgeDocumentEntity>> = repository.documentsFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val verifiedClaims: StateFlow<List<VerifiedClaimEntity>> = repository.verifiedClaimsFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val sources: StateFlow<List<KnowledgeSourceConfigEntity>> = repository.sourcesFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val discoveryNodes: StateFlow<List<DiscoveryNodeEntity>> = repository.discoveryNodesFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val discoveryEdges: StateFlow<List<DiscoveryEdgeEntity>> = repository.discoveryEdgesFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val visualRecipes: StateFlow<List<VisualRecipeEntity>> = repository.visualRecipesFlow
        .stateIn(scope, SharingStarted.Eagerly, emptyList())

    val voiceState: StateFlow<VoiceUiState> = voiceEngine.state

    init {
        scope.launch {
            repository.voiceProfilesFlow.collect { voiceEngine.updateEnrolledProfiles(it) }
        }
        analyzeDevCode(_devCode.value)
    }

    fun updateEditorContext(packageName: String, secureField: Boolean, textBefore: String, selected: String) {
        _currentPackage.value = packageName
        _isSecureField.value = secureField
        _draftBeforeCursor.value = textBefore
        _selectedText.value = selected
        if (textBefore.isEmpty() && settings.value.autoCapitalization && _shiftState.value == 0) {
            _shiftState.value = 1
        }
        scheduleLiveAnalysis(textBefore)
    }

    private fun scheduleLiveAnalysis(text: String) {
        scanJob?.cancel()
        scanJob = scope.launch {
            val s = settings.value
            val ling = withContext(Dispatchers.Default) {
                linguisticEngine.analyze(text, vocabulary.value, mistakes.value, s.activeLanguage)
            }
            _linguisticAnalysis.value = ling

            if (_isSecureField.value || s.incognitoMode) {
                _liveBadges.value = LiveDetectionBadges()
                return@launch
            }
            delay(140)
            val badges = withContext(Dispatchers.Default) {
                discoveryCoordinator.scanLiveInput(
                    text,
                    s.autoDetectClaims,
                    s.autoDetectMath,
                    s.autoDetectPatterns,
                    s.autoDetectEtymology
                )
            }
            _liveBadges.value = badges
        }
    }

    fun selectMode(mode: KeyboardMode) {
        _activeMode.value = mode
        _workspaceExpanded.value = mode != KeyboardMode.TYPE
        val targetText = _selectedText.value.ifBlank { _draftBeforeCursor.value }
        when (mode) {
            KeyboardMode.PRISM -> runPrismAnalysis(targetText)
            KeyboardMode.RECEIPTS -> runReceiptsInvestigation(targetText)
            KeyboardMode.MATH -> runMathAnalysis(targetText)
            KeyboardMode.ETYMO -> runEtymoAnalysis(targetText)
            KeyboardMode.DISCOVER -> runDiscoveryAnalysis(targetText)
            KeyboardMode.DRAW -> rebuildVisualScene()
            KeyboardMode.DEV -> analyzeDevCode(_devCode.value)
            else -> Unit
        }
    }

    fun toggleWorkspaceExpanded() {
        _workspaceExpanded.value = !_workspaceExpanded.value
        if (!_workspaceExpanded.value) _activeMode.value = KeyboardMode.TYPE
    }

    fun toggleKeyLayer(layer: KeyLayer) {
        _keyLayer.value = if (_keyLayer.value == layer) KeyLayer.ALPHA else layer
    }

    fun cycleShift() {
        _shiftState.value = (_shiftState.value + 1) % 3
    }

    fun onKeyChar(ch: String) {
        val out = if (_shiftState.value > 0 && ch.length == 1 && ch[0].isLetter()) {
            ch.uppercase()
        } else ch
        hostBridge?.commitText(out)
        if (_shiftState.value == 1) _shiftState.value = 0

        if (out == " ") {
            handleWordBoundary()
        }
    }

    private fun handleWordBoundary() {
        val before = _draftBeforeCursor.value
        val tokens = linguisticEngine.tokenize(before)
        val lastWord = tokens.lastOrNull().orEmpty()
        if (lastWord.isEmpty()) return

        val s = settings.value
        val canLearn = s.learningEnabled && !s.incognitoMode && !_isSecureField.value

        // Check custom macro abbreviation trigger e.g. ";note"
        val rawTail = before.trimEnd().split(Regex("\\s+")).lastOrNull().orEmpty()
        val macroHit = macros.value.firstOrNull { it.enabled && it.triggerAbbrev.equals(rawTail, ignoreCase = true) }
        if (macroHit != null) {
            scope.launch {
                val clip = clipboardEntries.value.firstOrNull()?.content.orEmpty()
                val outcome = automationEngine.executeMacro(macroHit, "", clip, documents.value, confirmed = !macroHit.requiresConfirmation)
                if (outcome.success && outcome.outputText.isNotEmpty()) {
                    hostBridge?.replaceWordBeforeCursor(rawTail, outcome.outputText)
                }
            }
            return
        }

        // Context-sensitive autocorrect if enabled
        val ac = _linguisticAnalysis.value.autocorrectCandidate
        if (s.autoCorrectEnabled && ac != null && !ac.word.equals(lastWord, ignoreCase = true)) {
            hostBridge?.replaceWordBeforeCursor(lastWord, ac.word)
            lastAutoCorrection = lastWord to ac.word
            if (canLearn) {
                scope.launch { repository.recordCorrectionFeedback(lastWord, ac.word, accepted = true) }
            }
        } else if (canLearn) {
            scope.launch {
                repository.recordTypedWord(
                    lastWord,
                    _activeMode.value.name.lowercase(),
                    _linguisticAnalysis.value.detectedLanguage,
                    learningAllowed = true
                )
            }
        }
    }

    fun onBackspace() {
        val correction = lastAutoCorrection
        if (correction != null && _draftBeforeCursor.value.trimEnd().endsWith(correction.second)) {
            // Undo autocorrect and record rejection so personal expression isn't overwritten again!
            hostBridge?.replaceWordBeforeCursor(correction.second, correction.first)
            lastAutoCorrection = null
            if (settings.value.learningEnabled && !settings.value.incognitoMode && !_isSecureField.value) {
                scope.launch { repository.recordCorrectionFeedback(correction.first, correction.second, accepted = false) }
            }
            return
        }
        hostBridge?.deleteBackward(1)
    }

    fun acceptPrediction(word: String) {
        val before = _draftBeforeCursor.value
        val trailingSpace = before.isEmpty() || before.last().isWhitespace()
        if (trailingSpace) {
            hostBridge?.commitText("$word ")
        } else {
            val currentWord = linguisticEngine.tokenize(before).lastOrNull().orEmpty()
            hostBridge?.replaceWordBeforeCursor(currentWord, "$word ")
            if (currentWord.isNotEmpty() && !currentWord.equals(word, true) && settings.value.learningEnabled && !_isSecureField.value) {
                scope.launch { repository.recordCorrectionFeedback(currentWord, word, accepted = true) }
            }
        }
    }

    fun applySentenceCompletion() {
        val comp = _linguisticAnalysis.value.sentenceCompletion ?: return
        val before = _draftBeforeCursor.value
        val prefix = if (before.isNotEmpty() && !before.last().isWhitespace()) " " else ""
        hostBridge?.commitText("$prefix$comp ")
    }

    fun runPrismAnalysis(input: String, incoming: String = _incomingContext.value) {
        lastUndoSnapshot = input
        _rephraseCandidates.value = rephrasingEngine.rephraseAll(input, settings.value.toneIntensity)
        _clarityReport.value = clarityEngine.analyze(input, incoming.ifBlank { null })
    }

    fun updateIncomingContext(ctx: String) {
        _incomingContext.value = ctx
        val target = _selectedText.value.ifBlank { _draftBeforeCursor.value }
        _clarityReport.value = clarityEngine.analyze(target, ctx.ifBlank { null })
    }

    fun applyRephrase(newText: String) {
        if (lastUndoSnapshot == null) lastUndoSnapshot = _selectedText.value.ifBlank { _draftBeforeCursor.value }
        hostBridge?.replaceAllOrSelection(newText)
    }

    fun restoreOriginalDraft() {
        lastUndoSnapshot?.let { hostBridge?.replaceAllOrSelection(it) }
    }

    fun runReceiptsInvestigation(input: String) {
        scope.launch {
            val detected = receiptsEngine.detectClaims(input).ifEmpty { listOf(input to receiptsEngine.classifyStatement(input)) }
            val results = detected.take(4).map { (claim, _) ->
                receiptsEngine.investigateClaim(
                    claim = claim,
                    documents = documents.value,
                    priorClaims = verifiedClaims.value,
                    sources = sources.value,
                    networkResearchAllowed = settings.value.networkResearchAllowed
                )
            }
            _claimInvestigations.value = results
        }
    }

    fun saveClaimToLibrary(inv: ClaimInvestigation) {
        scope.launch {
            repository.db.knowledgeDao().insertVerifiedClaim(
                VerifiedClaimEntity(
                    claimText = inv.claimText,
                    classification = inv.claimType.label,
                    supportStatus = inv.overallStatus.label,
                    summary = inv.evidence.firstOrNull()?.passage ?: inv.clarificationNote,
                    evidenceJson = inv.evidence.joinToString(" | ") { receiptsEngine.formatNumberedCitation(1, it) },
                    unresolvedQuestions = if (inv.overallStatus == com.example.engine.receipts.SupportStatus.INSUFFICIENT_EVIDENCE) "Needs additional primary source" else ""
                )
            )
        }
    }

    fun runMathAnalysis(input: String) {
        _mathResult.value = mathEngine.analyze(input)
    }

    fun runEtymoAnalysis(input: String) {
        val target = Regex("[a-zA-Z-]+").findAll(input).lastOrNull()?.value ?: input
        _etymoResult.value = etymologyEngine.analyzeWord(target)
    }

    fun runComparativeEtymo(wordA: String, wordB: String) {
        _comparativeResult.value = etymologyEngine.compareWords(wordA, wordB)
    }

    fun runDiscoveryAnalysis(input: String, secondary: String? = null) {
        _patternReport.value = patternEngine.analyze(input, secondary)
        _crossInvestigation.value = discoveryCoordinator.runCrossEngineInvestigation(input, secondary)
    }

    fun saveDiscovery(title: String, domain: String, summary: String, nodeType: String, status: String) {
        scope.launch {
            discoveryCoordinator.saveDiscoveryToGraph(
                repository = repository,
                title = title,
                domain = domain,
                summary = summary,
                nodeType = nodeType,
                status = status,
                relatedLabel = discoveryNodes.value.firstOrNull()?.label,
                testSummary = summary
            )
        }
    }

    // ---- Draw Mode Controls ----
    fun updateDrawPrompt(prompt: String) {
        val next = visualEngine.parsePromptToParams(prompt, _visualParams.value)
        _visualParams.value = next
        rebuildVisualScene()
    }

    fun updateDrawParams(transform: (VisualRecipeParams) -> VisualRecipeParams) {
        _visualParams.value = transform(_visualParams.value)
        rebuildVisualScene()
    }

    fun addFreehandStroke(stroke: VisualPrimitive.Polyline) {
        _freehandStrokes.value = _freehandStrokes.value + stroke
        rebuildVisualScene()
    }

    fun clearFreehandStrokes() {
        _freehandStrokes.value = emptyList()
        rebuildVisualScene()
    }

    fun toggleDrawAnimation() {
        val next = !_isAnimatingDraw.value
        _isAnimatingDraw.value = next
        animJob?.cancel()
        if (next) {
            animJob = scope.launch {
                while (isActive && _isAnimatingDraw.value) {
                    _drawTimeT.value = (_drawTimeT.value + 0.04f) % 1.0f
                    rebuildVisualScene()
                    delay(50)
                }
            }
        }
    }

    fun rebuildVisualScene() {
        _visualScene.value = visualEngine.generate(
            params = _visualParams.value,
            timeT = _drawTimeT.value,
            freehandStrokes = _freehandStrokes.value,
            graphNodes = discoveryNodes.value,
            graphEdges = discoveryEdges.value
        )
    }

    fun insertVisualAsPng() {
        scope.launch(Dispatchers.Default) {
            val bytes = VisualExporter.exportPngBytes(_visualScene.value)
            withContext(Dispatchers.Main) {
                val ok = hostBridge?.commitVisualContent(bytes, "image/png", "prism_visual.png", _visualParams.value.prompt) == true
                if (!ok) {
                    val uri = VisualExporter.writeCacheFileAndGetUri(context, "prism_visual.png", bytes)
                    hostBridge?.shareFileOrText(uri, "image/png", null)
                    _drawStatus.value = "Host app doesn't accept direct IME image commit; opened Share sheet."
                } else {
                    _drawStatus.value = "Inserted PNG directly into active app!"
                }
            }
        }
    }

    fun insertVisualAsAnimatedGif() {
        scope.launch(Dispatchers.Default) {
            val bytes = VisualExporter.exportAnimatedGifBytes(visualEngine, _visualParams.value, _freehandStrokes.value)
            withContext(Dispatchers.Main) {
                val ok = hostBridge?.commitVisualContent(bytes, "image/gif", "prism_anim.gif", _visualParams.value.prompt) == true
                if (!ok) {
                    val uri = VisualExporter.writeCacheFileAndGetUri(context, "prism_anim.gif", bytes)
                    hostBridge?.shareFileOrText(uri, "image/gif", null)
                    _drawStatus.value = "Opened GIF Share sheet (host app lacks direct GIF commit)."
                } else {
                    _drawStatus.value = "Inserted Animated GIF into active app!"
                }
            }
        }
    }

    fun insertVisualAsSvgText() {
        val svg = visualEngine.toSvg(_visualScene.value)
        hostBridge?.commitText(svg)
        _drawStatus.value = "Inserted SVG markup into text field."
    }

    fun exportVisualObj3D() {
        val obj = visualEngine.toObj3D(_visualScene.value)
        hostBridge?.commitText(obj)
        _drawStatus.value = "Inserted Wavefront .OBJ 3D geometry."
    }

    fun saveVisualRecipe(title: String) {
        scope.launch {
            val p = _visualParams.value
            repository.db.visualRecipeDao().upsert(
                VisualRecipeEntity(
                    title = title.ifBlank { p.kind.label },
                    category = p.kind.category,
                    promptOrRules = p.prompt,
                    recipeJson = visualEngine.toRecipeJson(p),
                    seed = p.seed
                )
            )
            _drawStatus.value = "Saved procedural recipe to Knowledge Library."
        }
    }

    fun loadVisualRecipe(recipe: VisualRecipeEntity) {
        visualEngine.fromRecipeJson(recipe.recipeJson)?.let { parsed ->
            _visualParams.value = parsed
            rebuildVisualScene()
        }
    }

    // ---- Talk Mode ----
    fun toggleVoiceRecording() {
        if (voiceEngine.state.value.isListening) {
            voiceEngine.stopListening()
        } else {
            voiceEngine.startListening { action ->
                when (action) {
                    is VoiceCommandAction.CommitText -> hostBridge?.commitText(action.text)
                    VoiceCommandAction.DeleteLastWord -> {
                        val last = linguisticEngine.tokenize(_draftBeforeCursor.value).lastOrNull().orEmpty()
                        if (last.isNotEmpty()) hostBridge?.deleteBackward(last.length + 1)
                    }
                    VoiceCommandAction.Undo -> hostBridge?.undoHostText()
                    VoiceCommandAction.NewLine -> hostBridge?.commitText("\n")
                    is VoiceCommandAction.SwitchMode -> {
                        KeyboardMode.entries.firstOrNull { it.name == action.modeName }?.let { selectMode(it) }
                    }
                    is VoiceCommandAction.TriggerMacro -> {
                        macros.value.firstOrNull { it.voiceTrigger.equals(action.trigger, true) || it.name.contains(action.trigger, true) }
                            ?.let { runMacro(it, confirmed = true) }
                    }
                }
            }
        }
    }

    // ---- Dev Mode ----
    fun updateDevCode(code: String) {
        _devCode.value = code
        analyzeDevCode(code)
    }

    private fun analyzeDevCode(code: String) {
        _devAnalysis.value = developerEngine.analyzeCode(code)
    }

    fun executeDevCode() {
        scope.launch(Dispatchers.Default) {
            val res = developerEngine.executeSandboxedJs(_devCode.value)
            _devExecResult.value = res
        }
    }

    // ---- Automata / Macros ----
    fun runMacro(macro: TextMacroEntity, confirmed: Boolean = false) {
        scope.launch {
            val input = _selectedText.value.ifBlank { _draftBeforeCursor.value }
            val clip = clipboardEntries.value.firstOrNull()?.content.orEmpty()
            val outcome = automationEngine.executeMacro(macro, input, clip, documents.value, confirmed)
            _macroOutcome.value = outcome
            repository.db.macroDao().upsert(macro.copy(executionCount = macro.executionCount + 1))
            repository.db.macroDao().insertLog(
                MacroExecutionLogEntity(
                    macroId = macro.id,
                    macroName = macro.name,
                    status = if (outcome.success) "Success" else "Pending/Error",
                    outputSummary = outcome.outputText.take(120)
                )
            )
            if (outcome.success && outcome.outputText.isNotBlank()) {
                hostBridge?.commitText(outcome.outputText)
            }
            outcome.actionUrlToLaunch?.let { url ->
                if (confirmed) hostBridge?.openExternalUrl(url)
            }
        }
    }

    fun destroy() {
        voiceEngine.stopListening()
        animJob?.cancel()
        scope.cancel()
    }
}
