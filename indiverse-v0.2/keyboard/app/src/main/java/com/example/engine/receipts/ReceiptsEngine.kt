package com.example.engine.receipts

import com.example.data.KnowledgeDocumentEntity
import com.example.data.KnowledgeSourceConfigEntity
import com.example.data.VerifiedClaimEntity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlin.math.ln

enum class ClaimType(val label: String) {
    FACTUAL("Factual"),
    HISTORICAL("Historical"),
    MATHEMATICAL("Mathematical"),
    SCIENTIFIC("Scientific"),
    TECHNICAL("Technical"),
    HYPOTHETICAL("Hypothetical"),
    OBSERVATIONAL("Observational"),
    OPINION("Opinion-Based"),
    INTERROGATIVE("Interrogative")
}

enum class SupportStatus(val label: String) {
    DIRECT_SUPPORT("Direct Support"),
    PARTIAL_SUPPORT("Partial Support"),
    CONTRADICTION("Contradiction"),
    INSUFFICIENT_EVIDENCE("Insufficient Evidence")
}

data class EvidenceItem(
    val title: String,
    val author: String,
    val date: String,
    val passage: String,
    val documentLocation: String,
    val sourceLink: String,
    val supportStatus: SupportStatus,
    val score: Double
)

data class ClaimInvestigation(
    val claimText: String,
    val claimType: ClaimType,
    val isVerifiable: Boolean,
    val overallStatus: SupportStatus,
    val evidence: List<EvidenceItem>,
    val reusedPriorResearch: Boolean,
    val clarificationNote: String
)

class ReceiptsEngine {

    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(6, TimeUnit.SECONDS)
        .build()

    private val lexicalSynonyms = mapOf(
        "light" to listOf("photon", "vacuum", "velocity", "speed"),
        "water" to listOf("h2o", "boiling", "freezing", "100", "0"),
        "earth" to listOf("orbit", "sun", "365", "au", "axial"),
        "algorithm" to listOf("al-khwarizmi", "computation", "procedure"),
        "algebra" to listOf("al-jabr", "equation", "khwarizmi"),
        "golden" to listOf("phi", "fibonacci", "1.618", "phyllotaxis"),
        "http" to listOf("rfc", "status", "200", "404", "rest")
    )

    fun detectClaims(text: String): List<Pair<String, ClaimType>> {
        val sentences = text.split(Regex("(?<=[.!?])\\s+|\\n+"))
            .map { it.trim() }
            .filter { it.length >= 6 }
        return sentences.map { s -> s to classifyStatement(s) }
    }

    fun classifyStatement(s: String): ClaimType {
        val lower = s.lowercase().trim()
        return when {
            lower.endsWith("?") || Regex("^(who|what|when|where|why|how|is|are|do|does|can)\\b").containsMatchIn(lower) -> ClaimType.INTERROGATIVE
            Regex("\\b(if |suppose |hypothetically|would be|could be|assume )\\b").containsMatchIn(lower) -> ClaimType.HYPOTHETICAL
            Regex("\\b(i think|i feel|in my opinion|best|worst|should|ugly|beautiful|favorite)\\b").containsMatchIn(lower) -> ClaimType.OPINION
            Regex("\\b(theorem|proof|equation|equals|fibonacci|euler|pythagor|prime|integral|matrix)\\b").containsMatchIn(lower) ||
                s.any { it in listOf('=', '^', '∑', '∫') } -> ClaimType.MATHEMATICAL
            Regex("\\b(http|rfc|api|compiler|algorithm|database|code|json|tcp|cpu|memory)\\b").containsMatchIn(lower) -> ClaimType.TECHNICAL
            Regex("\\b(speed of light|water|boiling|gravity|quantum|electron|cell|dna|energy|orbit|planet|celsius|kelvin)\\b").containsMatchIn(lower) -> ClaimType.SCIENTIFIC
            Regex("\\b(century|year |1748|1611|820|ancient|medieval|founded|invented|war|treaty)\\b").containsMatchIn(lower) -> ClaimType.HISTORICAL
            Regex("\\b(i saw|i noticed|looks like|appears to|today it)\\b").containsMatchIn(lower) -> ClaimType.OBSERVATIONAL
            else -> ClaimType.FACTUAL
        }
    }

    suspend fun investigateClaim(
        claim: String,
        documents: List<KnowledgeDocumentEntity>,
        priorClaims: List<VerifiedClaimEntity>,
        sources: List<KnowledgeSourceConfigEntity>,
        networkResearchAllowed: Boolean
    ): ClaimInvestigation = withContext(Dispatchers.Default) {
        val type = classifyStatement(claim)
        val verifiable = type !in setOf(ClaimType.OPINION, ClaimType.INTERROGATIVE)

        // 1. Check prior verified research library first (avoid redundant reconstruction!)
        val priorHit = priorClaims.firstOrNull {
            tokenOverlap(it.claimText, claim) >= 0.72
        }
        if (priorHit != null) {
            val status = SupportStatus.entries.firstOrNull { it.name == priorHit.supportStatus || it.label == priorHit.supportStatus }
                ?: SupportStatus.PARTIAL_SUPPORT
            return@withContext ClaimInvestigation(
                claimText = claim,
                claimType = type,
                isVerifiable = verifiable,
                overallStatus = status,
                evidence = listOf(
                    EvidenceItem(
                        title = "Saved Research Conclusion",
                        author = "Personal Knowledge Library",
                        date = "Saved",
                        passage = priorHit.summary,
                        documentLocation = "internal://verified-claims/${priorHit.id}",
                        sourceLink = "",
                        supportStatus = status,
                        score = 1.0
                    )
                ),
                reusedPriorResearch = true,
                clarificationNote = "Retrieved existing verified research from your library."
            )
        }

        // 2. Local BM25 + lexical expansion search across indexed Knowledge Documents
        val queryTokens = expandTokens(tokenize(claim))
        val localScored = documents.mapNotNull { doc ->
            val docTokens = tokenize("${doc.title} ${doc.content} ${doc.entitiesCsv}")
            val docSet = docTokens.toSet()
            val matchedLexical = queryTokens.intersect(docSet).count { tok -> tok.any { it.isLetter() } && tok.length >= 3 }
            val score = bm25Score(queryTokens, docTokens)
            if (score > 0.85 && matchedLexical >= 1) {
                val rel = evaluateSupportRelation(claim, doc.content)
                EvidenceItem(
                    title = doc.title,
                    author = doc.author,
                    date = doc.date,
                    passage = extractBestSentence(claim, doc.content),
                    documentLocation = doc.sourceLocation,
                    sourceLink = if (doc.sourceLocation.startsWith("http")) doc.sourceLocation else "",
                    supportStatus = rel,
                    score = score
                )
            } else null
        }.sortedByDescending { it.score }.toMutableList()

        // 3. Optional permission-gated network investigation (only if explicitly authorized!)
        if (networkResearchAllowed && localScored.size < 2) {
            val wikiEnabled = sources.any { it.sourceKind == "wikipedia_api" && it.enabled && it.allowReceipts }
            if (wikiEnabled) {
                fetchWikipediaSummary(claim)?.let { localScored += it }
            }
            val crossrefEnabled = sources.any { it.sourceKind == "crossref_api" && it.enabled && it.allowReceipts }
            if (crossrefEnabled) {
                fetchCrossrefWork(claim)?.let { localScored += it }
            }
        }

        val topEvidence = localScored.sortedByDescending { it.score }.take(4)
        val overall = when {
            topEvidence.any { it.supportStatus == SupportStatus.CONTRADICTION } -> SupportStatus.CONTRADICTION
            topEvidence.any { it.supportStatus == SupportStatus.DIRECT_SUPPORT } -> SupportStatus.DIRECT_SUPPORT
            topEvidence.any { it.supportStatus == SupportStatus.PARTIAL_SUPPORT } -> SupportStatus.PARTIAL_SUPPORT
            else -> SupportStatus.INSUFFICIENT_EVIDENCE
        }

        val note = if (overall == SupportStatus.INSUFFICIENT_EVIDENCE) {
            "Insufficient evidence in indexed local sources (absence of retrieved evidence does not prove the claim false)."
        } else {
            "Evaluated against ${topEvidence.size} retrieved source(s) without fabricated citations."
        }

        ClaimInvestigation(
            claimText = claim,
            claimType = type,
            isVerifiable = verifiable,
            overallStatus = overall,
            evidence = topEvidence,
            reusedPriorResearch = false,
            clarificationNote = note
        )
    }

    private fun evaluateSupportRelation(claim: String, docContent: String): SupportStatus {
        val normClaim = claim.replace(Regex("(?<=\\d),(?=\\d{3})"), "")
        val normDoc = docContent.replace(Regex("(?<=\\d),(?=\\d{3})"), "")
        val claimNums = Regex("\\d+(?:\\.\\d+)?").findAll(normClaim).map { it.value }.toList()
        val docNums = Regex("\\d+(?:\\.\\d+)?").findAll(normDoc).map { it.value }.toList()
        val claimHasNeg = Regex("\\b(not|never|no|false|impossible)\\b", RegexOption.IGNORE_CASE).containsMatchIn(claim)
        val docHasNeg = Regex("\\b(not|never|no|false|impossible)\\b", RegexOption.IGNORE_CASE).containsMatchIn(docContent)

        if (claimNums.isNotEmpty() && docNums.isNotEmpty()) {
            val shared = claimNums.intersect(docNums.toSet())
            if (shared.isEmpty()) {
                val overlap = tokenOverlap(claim, docContent)
                if (overlap >= 0.25) return SupportStatus.CONTRADICTION
            } else if (claimHasNeg == docHasNeg) {
                return SupportStatus.DIRECT_SUPPORT
            }
        }

        if (claimHasNeg != docHasNeg && tokenOverlap(claim, docContent) >= 0.35) {
            return SupportStatus.CONTRADICTION
        }

        return if (tokenOverlap(claim, docContent) >= 0.35) SupportStatus.DIRECT_SUPPORT else SupportStatus.PARTIAL_SUPPORT
    }

    fun formatNumberedCitation(index: Int, item: EvidenceItem): String =
        "[$index] ${item.author} (${item.date}). \"${item.title}\". ${item.sourceLink.ifEmpty { item.documentLocation }}"

    fun formatSupportingQuote(item: EvidenceItem): String =
        "> \"${item.passage}\" — ${item.title} (${item.author}, ${item.date})"

    fun formatBibliography(items: List<EvidenceItem>): String =
        items.mapIndexed { idx, item -> formatNumberedCitation(idx + 1, item) }.joinToString("\n")

    private suspend fun fetchWikipediaSummary(claim: String): EvidenceItem? = withContext(Dispatchers.IO) {
        runCatching {
            val keywords = tokenize(claim).filter { it.length > 3 }.take(3).joinToString("_")
            if (keywords.isEmpty()) return@runCatching null
            val encoded = URLEncoder.encode(keywords, "UTF-8")
            val req = Request.Builder()
                .url("https://en.wikipedia.org/api/rest_v1/page/summary/$encoded")
                .header("User-Agent", "PrismKeysAndroid/1.0")
                .build()
            httpClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@runCatching null
                val json = JSONObject(resp.body?.string().orEmpty())
                val extract = json.optString("extract")
                if (extract.isBlank()) return@runCatching null
                val title = json.optString("title", keywords)
                val url = json.optJSONObject("content_urls")?.optJSONObject("desktop")?.optString("page") ?: ""
                EvidenceItem(
                    title = title,
                    author = "Wikipedia Contributors",
                    date = "Live API",
                    passage = extract.take(280),
                    documentLocation = url,
                    sourceLink = url,
                    supportStatus = evaluateSupportRelation(claim, extract),
                    score = 1.2
                )
            }
        }.getOrNull()
    }

    private suspend fun fetchCrossrefWork(claim: String): EvidenceItem? = withContext(Dispatchers.IO) {
        runCatching {
            val q = URLEncoder.encode(tokenize(claim).take(5).joinToString(" "), "UTF-8")
            val req = Request.Builder()
                .url("https://api.crossref.org/works?query=$q&rows=1")
                .header("User-Agent", "PrismKeysAndroid/1.0")
                .build()
            httpClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@runCatching null
                val json = JSONObject(resp.body?.string().orEmpty())
                val items = json.optJSONObject("message")?.optJSONArray("items") ?: return@runCatching null
                if (items.length() == 0) return@runCatching null
                val first = items.getJSONObject(0)
                val title = first.optJSONArray("title")?.optString(0) ?: return@runCatching null
                val doi = first.optString("URL", "")
                val year = first.optJSONObject("published")?.optJSONArray("date-parts")?.optJSONArray(0)?.optInt(0)?.toString() ?: "n.d."
                EvidenceItem(
                    title = title,
                    author = "Crossref Indexed Publication",
                    date = year,
                    passage = "Academic metadata match for query terms.",
                    documentLocation = doi,
                    sourceLink = doi,
                    supportStatus = SupportStatus.PARTIAL_SUPPORT,
                    score = 0.9
                )
            }
        }.getOrNull()
    }

    private fun extractBestSentence(claim: String, content: String): String {
        val sentences = content.split(Regex("(?<=[.!?])\\s+"))
        return sentences.maxByOrNull { tokenOverlap(claim, it) } ?: content.take(220)
    }

    private fun tokenize(s: String): List<String> {
        val normalized = s.replace(Regex("(?<=\\d),(?=\\d{3})"), "")
        val stop = setOf("the", "is", "are", "was", "of", "in", "to", "a", "an", "and", "or", "that", "this", "for", "with", "on", "at", "by")
        return Regex("[a-zA-Z0-9]+(?:\\.[0-9]+)?").findAll(normalized.lowercase()).map { it.value }.filter { it !in stop }.toList()
    }

    private fun expandTokens(tokens: List<String>): Set<String> {
        val out = tokens.toMutableSet()
        for (t in tokens) {
            lexicalSynonyms[t]?.let { out.addAll(it) }
        }
        return out
    }

    private fun bm25Score(query: Set<String>, doc: List<String>): Double {
        if (query.isEmpty() || doc.isEmpty()) return 0.0
        val tf = doc.groupingBy { it }.eachCount()
        var score = 0.0
        val k1 = 1.5
        val b = 0.75
        val avgLen = 45.0
        for (q in query) {
            val f = tf[q] ?: 0
            if (f > 0) {
                val idf = ln(1.0 + 8.0 / 2.0)
                score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (doc.size / avgLen))))
            }
        }
        return score
    }

    private fun tokenOverlap(a: String, b: String): Double {
        val ta = tokenize(a).toSet()
        val tb = tokenize(b).toSet()
        if (ta.isEmpty() || tb.isEmpty()) return 0.0
        return ta.intersect(tb).size.toDouble() / minOf(ta.size, tb.size)
    }
}
