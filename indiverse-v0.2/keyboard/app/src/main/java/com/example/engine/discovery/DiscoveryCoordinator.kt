package com.example.engine.discovery

import com.example.data.DiscoveryEdgeEntity
import com.example.data.DiscoveryNodeEntity
import com.example.data.PrismRepository
import com.example.engine.etymology.EtymologyAnalysis
import com.example.engine.etymology.EtymologyEngine
import com.example.engine.math.MathAnalysisResult
import com.example.engine.math.MathEngine
import com.example.engine.pattern.PatternEngine
import com.example.engine.pattern.PatternReport
import com.example.engine.receipts.ClaimType
import com.example.engine.receipts.ReceiptsEngine

data class LiveDetectionBadges(
    val hasClaim: Boolean = false,
    val claimLabel: String = "",
    val hasMath: Boolean = false,
    val mathPreview: String = "",
    val hasPattern: Boolean = false,
    val patternPreview: String = "",
    val hasEtymology: Boolean = false,
    val etymoPreview: String = ""
)

data class CrossEngineInvestigation(
    val input: String,
    val mathResult: MathAnalysisResult,
    val etymoResult: EtymologyAnalysis?,
    val patternReport: PatternReport,
    val claimTypes: List<Pair<String, ClaimType>>,
    val suggestedConnections: List<String>
)

class DiscoveryCoordinator(
    private val mathEngine: MathEngine,
    private val etymologyEngine: EtymologyEngine,
    private val patternEngine: PatternEngine,
    private val receiptsEngine: ReceiptsEngine
) {

    fun scanLiveInput(
        text: String,
        detectClaims: Boolean,
        detectMath: Boolean,
        detectPatterns: Boolean,
        detectEtymology: Boolean
    ): LiveDetectionBadges {
        val trimmed = text.trim()
        if (trimmed.length < 4) return LiveDetectionBadges()

        var hasClaim = false
        var claimLabel = ""
        if (detectClaims && trimmed.split(" ").size >= 4) {
            val claims = receiptsEngine.detectClaims(trimmed)
            val verifiable = claims.firstOrNull {
                it.second !in setOf(ClaimType.OPINION, ClaimType.INTERROGATIVE)
            }
            if (verifiable != null) {
                hasClaim = true
                claimLabel = verifiable.second.label
            }
        }

        var hasMath = false
        var mathPreview = ""
        if (detectMath && (trimmed.any { it in listOf('=', '+', '*', '/', '^') } ||
                mathEngine.detectConcepts(trimmed).isNotEmpty())) {
            val m = mathEngine.analyze(trimmed)
            if (m.detected) {
                hasMath = true
                mathPreview = m.exactResult.take(26)
            }
        }

        var hasPattern = false
        var patternPreview = ""
        if (detectPatterns && trimmed.length >= 6) {
            val p = patternEngine.analyze(trimmed)
            val top = p.patterns.firstOrNull()
            if (top != null && top.confidence >= 0.78) {
                hasPattern = true
                patternPreview = top.title.take(26)
            }
        }

        var hasEtymology = false
        var etymoPreview = ""
        if (detectEtymology) {
            val lastWord = Regex("[a-zA-Z]{5,}").findAll(trimmed).lastOrNull()?.value
            if (lastWord != null) {
                val e = etymologyEngine.analyzeWord(lastWord)
                if (e.morphemes.size >= 2 || e.pathway.size >= 2) {
                    hasEtymology = true
                    etymoPreview = "${e.word}: ${e.morphemes.joinToString("+") { it.text }}"
                }
            }
        }

        return LiveDetectionBadges(
            hasClaim = hasClaim,
            claimLabel = claimLabel,
            hasMath = hasMath,
            mathPreview = mathPreview,
            hasPattern = hasPattern,
            patternPreview = patternPreview,
            hasEtymology = hasEtymology,
            etymoPreview = etymoPreview.take(28)
        )
    }

    fun runCrossEngineInvestigation(input: String, secondaryInput: String? = null): CrossEngineInvestigation {
        val mathRes = mathEngine.analyze(input)
        val lastWord = Regex("[a-zA-Z-]{4,}").findAll(input).lastOrNull()?.value
        val etymoRes = lastWord?.let { etymologyEngine.analyzeWord(it) }
        val patternRep = patternEngine.analyze(input, secondaryInput)
        val claims = receiptsEngine.detectClaims(input)

        val links = mutableListOf<String>()
        if (mathRes.detected && patternRep.patterns.isNotEmpty()) {
            links += "Math ↔ Pattern: '${mathRes.domain}' linked to '${patternRep.patterns.first().title}'."
        }
        if (etymoRes != null && etymoRes.morphemes.size >= 2) {
            links += "Etymology ↔ Pattern: Morphological decomposition of '${etymoRes.word}' exposes ${etymoRes.morphemes.size} structural units."
        }
        if (claims.isNotEmpty()) {
            links += "Linguistic ↔ Receipts: Detected ${claims.size} statement(s) ready for source verification."
        }

        return CrossEngineInvestigation(
            input = input,
            mathResult = mathRes,
            etymoResult = etymoRes,
            patternReport = patternRep,
            claimTypes = claims,
            suggestedConnections = links
        )
    }

    suspend fun saveDiscoveryToGraph(
        repository: PrismRepository,
        title: String,
        domain: String,
        summary: String,
        nodeType: String,
        status: String,
        relatedLabel: String? = null,
        relationType: String = "structural_correspondence",
        score: Double = 0.85,
        testSummary: String = ""
    ) {
        val nodeId = repository.db.discoveryDao().insertNode(
            DiscoveryNodeEntity(
                label = title,
                nodeType = nodeType,
                domain = domain,
                summary = summary,
                provenance = "Analytical Discovery Workspace",
                verificationStatus = status,
                isNewlyDiscovered = true
            )
        )
        if (!relatedLabel.isNullOrBlank()) {
            val existingNodes = repository.db.discoveryDao().getNodesOnce()
            val target = existingNodes.firstOrNull { it.label.equals(relatedLabel, ignoreCase = true) }
                ?: existingNodes.firstOrNull { it.id != nodeId }
            if (target != null) {
                repository.db.discoveryDao().insertEdge(
                    DiscoveryEdgeEntity(
                        fromNodeId = nodeId,
                        toNodeId = target.id,
                        relationType = relationType,
                        correspondenceScore = score,
                        evidentiaryStatus = status,
                        testSummary = testSummary,
                        assumptions = "Recorded via cross-engine analytical workspace"
                    )
                )
            }
        }
    }
}
