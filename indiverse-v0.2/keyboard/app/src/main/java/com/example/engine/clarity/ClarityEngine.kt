package com.example.engine.clarity

enum class MisunderstandingCategory(val label: String) {
    AMBIGUOUS_WORDING("Ambiguous Wording"),
    UNCLEAR_REFERENCE("Unclear Reference"),
    MISSING_CONTEXT("Missing Context"),
    UNINTENDED_IMPLICATION("Unintended Implication"),
    CONTRADICTION("Contradictory Statement"),
    TONE_RISK("Tone Misinterpretation Risk"),
    SPEECH_ACT_CONFUSION("Question / Instruction / Claim Clash"),
    LITERAL_VS_FIGURATIVE("Literal vs. Figurative Ambiguity"),
    SUBJECT_SHIFT("Subject Shift"),
    TERMINOLOGY_MISMATCH("Shared Term / Divergent Meaning"),
    GRAMMATICAL_AMBIGUITY("Structural / Modifier Ambiguity")
}

data class ClarityIssue(
    val category: MisunderstandingCategory,
    val span: String,
    val explanation: String,
    val neutralClarification: String,
    val severity: String // "High", "Medium", "Advisory"
)

data class ClarityReport(
    val speechAct: String, // "Question", "Instruction", "Claim", "Observation"
    val issues: List<ClarityIssue>,
    val overallRisk: String,
    val suggestedClarifiedDraft: String
)

class ClarityEngine {

    private val idioms = mapOf(
        "on fire" to "performing exceptionally well (figurative) vs. physically burning",
        "break a leg" to "good luck idiom vs. literal injury",
        "piece of cake" to "very easy task vs. literal food",
        "kill two birds" to "accomplish two goals at once",
        "ghosted" to "stopped responding abruptly",
        "literally" to "often used hyperbolically; clarify if strictly literal",
        "ballpark" to "approximate estimate",
        "silver bullet" to "single definitive solution"
    )

    private val polysemousTerms = mapOf(
        "theory" to "everyday 'guess/hunch' vs. scientific 'well-substantiated explanatory framework'",
        "model" to "conceptual mental model vs. statistical/ML model vs. physical prototype",
        "bias" to "social prejudice vs. statistical estimator offset / inductive bias",
        "scale" to "ratio/magnitude vs. weight instrument vs. musical pitch set",
        "argument" to "verbal disagreement vs. function parameter vs. logical premise-conclusion chain",
        "function" to "social event vs. purpose/role vs. mathematical mapping f(x)",
        "state" to "government polity vs. mutable program memory vs. thermodynamic phase",
        "significant" to "important subjectively vs. statistically significant (p < alpha)"
    )

    fun analyze(draft: String, incomingContext: String? = null): ClarityReport {
        val text = draft.trim()
        if (text.isEmpty()) {
            return ClarityReport("Observation", emptyList(), "None", "")
        }
        val issues = mutableListOf<ClarityIssue>()
        val speechAct = classifySpeechAct(text)

        // 1. Unclear pronoun references ("it", "this", "that", "they", "them")
        val pronounRegex = Regex("\\b(it|this|that|they|them|those|these)\\b", RegexOption.IGNORE_CASE)
        val firstPronoun = pronounRegex.find(text)
        if (firstPronoun != null) {
            val prefix = text.substring(0, firstPronoun.range.first)
            val nounsBefore = Regex("\\b[A-Za-z]{4,}\\b").findAll(prefix).count()
            val contextWords = incomingContext?.let { contentWords(it) }.orEmpty()
            val draftWords = contentWords(text)
            val ambiguousOrDisconnectedContext =
                incomingContext.isNullOrBlank() ||
                    contextWords.size > 1 ||
                    draftWords.intersect(contextWords).isEmpty()
            if (nounsBefore == 0 && ambiguousOrDisconnectedContext) {
                issues += ClarityIssue(
                    category = MisunderstandingCategory.UNCLEAR_REFERENCE,
                    span = firstPronoun.value,
                    explanation = if (incomingContext.isNullOrBlank()) {
                        "Starts by referencing '${firstPronoun.value}' without a prior noun or supplied message context."
                    } else {
                        "Starts with '${firstPronoun.value}' while incoming context leaves multiple or unrelated referents."
                    },
                    neutralClarification = "Replace '${firstPronoun.value}' with the specific subject noun.",
                    severity = "High"
                )
            } else if (nounsBefore >= 5) {
                issues += ClarityIssue(
                    category = MisunderstandingCategory.UNCLEAR_REFERENCE,
                    span = firstPronoun.value,
                    explanation = "Multiple preceding subjects appear before '${firstPronoun.value}', creating antecedent ambiguity.",
                    neutralClarification = "Name the exact referent instead of '${firstPronoun.value}'.",
                    severity = "Medium"
                )
            }
        }

        // 2. Missing context: bare numbers / relative time / vague demonstratives
        val relativeTime = Regex("\\b(soon|later|earlier|the other one|that thing|the meeting)\\b", RegexOption.IGNORE_CASE).find(text)
        if (relativeTime != null) {
            issues += ClarityIssue(
                category = MisunderstandingCategory.MISSING_CONTEXT,
                span = relativeTime.value,
                explanation = "'${relativeTime.value}' relies on unstated shared timing or referent knowledge.",
                neutralClarification = "Add a concrete date, time window, or identifier.",
                severity = "Medium"
            )
        }

        // 3. Unintended implications / absolute quantifiers
        val absolutes = Regex("\\b(always|never|everyone|nobody|obviously|clearly|proved)\\b", RegexOption.IGNORE_CASE).find(text)
        if (absolutes != null) {
            issues += ClarityIssue(
                category = MisunderstandingCategory.UNINTENDED_IMPLICATION,
                span = absolutes.value,
                explanation = "'${absolutes.value}' implies zero exceptions or self-evidence, which readers may interpret as dismissive or overbroad.",
                neutralClarification = "If exceptions exist, state the exact scope (e.g., 'in these cases' or 'consistently in X').",
                severity = "Advisory"
            )
        }

        // 4. Contradictory statements inside the same message
        val lower = text.lowercase()
        val contradictionPairs = listOf(
            ("always" to "never"),
            ("all " to "none "),
            ("confirm" to "unconfirmed"),
            ("finished" to "not done"),
            ("agree" to "disagree"),
            ("possible" to "impossible")
        )
        for ((a, b) in contradictionPairs) {
            if (lower.contains(a) && lower.contains(b)) {
                issues += ClarityIssue(
                    category = MisunderstandingCategory.CONTRADICTION,
                    span = "$a ... $b",
                    explanation = "Both '$a' and '$b' appear in the same draft without an explicit contrast clause.",
                    neutralClarification = "Separate the conditions under which each holds using 'whereas' or distinct clauses.",
                    severity = "High"
                )
            }
        }

        // 5. Potentially misinterpreted tone
        val upperWords = Regex("\\b[A-Z]{3,}\\b").findAll(text).map { it.value }.filter { it !in setOf("OK", "API", "SQL", "HTTP", "JSON", "USA", "UTC") }.toList()
        if (upperWords.isNotEmpty()) {
            issues += ClarityIssue(
                category = MisunderstandingCategory.TONE_RISK,
                span = upperWords.first(),
                explanation = "ALL-CAPS '${upperWords.first()}' is commonly read as shouting or hostility even when intended only for emphasis.",
                neutralClarification = "Use standard casing or structural emphasis instead of ALL CAPS.",
                severity = "Medium"
            )
        }
        if (text.endsWith(".") && text.split(" ").size <= 4 && !text.contains("?")) {
            issues += ClarityIssue(
                category = MisunderstandingCategory.TONE_RISK,
                span = text,
                explanation = "Very short declarative phrasing ending in a period can be misread as terse or upset in text chat.",
                neutralClarification = "Keep as-is if intentional, or append one clarifying detail.",
                severity = "Advisory"
            )
        }

        // 6. Question / Instruction / Claim confusion
        if (text.contains("?") && Regex("^(you should|do |send |fix |update |please )", RegexOption.IGNORE_CASE).containsMatchIn(text)) {
            issues += ClarityIssue(
                category = MisunderstandingCategory.SPEECH_ACT_CONFUSION,
                span = text.take(28),
                explanation = "Phrased syntactically as an instruction/command while punctuated as a question.",
                neutralClarification = "Clarify whether this is an open question or a direct request.",
                severity = "Medium"
            )
        } else if (!text.endsWith("?") && Regex("^(is |are |do |does |can |could |would |why |how |what |when |where )", RegexOption.IGNORE_CASE).containsMatchIn(text)) {
            issues += ClarityIssue(
                category = MisunderstandingCategory.SPEECH_ACT_CONFUSION,
                span = text.take(24),
                explanation = "Begins with an interrogative structure but lacks a question mark—may read as a rhetorical claim or instruction.",
                neutralClarification = "Add '?' if you are asking for an answer.",
                severity = "Medium"
            )
        }

        // 7. Literal vs Figurative
        for ((idiom, note) in idioms) {
            if (lower.contains(idiom)) {
                issues += ClarityIssue(
                    category = MisunderstandingCategory.LITERAL_VS_FIGURATIVE,
                    span = idiom,
                    explanation = "'$idiom' mixes figurative and literal readings ($note).",
                    neutralClarification = "State the concrete meaning directly if the reader might take it literally.",
                    severity = "Medium"
                )
            }
        }

        // 8. Subject shift vs incoming context
        if (!incomingContext.isNullOrBlank()) {
            val inWords = contentWords(incomingContext)
            val outWords = contentWords(text)
            val overlap = inWords.intersect(outWords)
            val hasTransition = Regex("\\b(by the way|btw|switching topics|separately|unrelated|meanwhile)\\b", RegexOption.IGNORE_CASE).containsMatchIn(text)
            if (inWords.size >= 3 && outWords.size >= 2 && overlap.isEmpty() && !hasTransition) {
                issues += ClarityIssue(
                    category = MisunderstandingCategory.SUBJECT_SHIFT,
                    span = text.take(30),
                    explanation = "Zero key-term overlap with the incoming message ('${inWords.take(3).joinToString(", ")}') and no topic-shift marker.",
                    neutralClarification = "Prefix with a brief transition (e.g., 'On a separate note:') so the reader doesn't connect it to the prior topic.",
                    severity = "Medium"
                )
            }
        }

        // 9. Terminology mismatch
        for ((term, divergence) in polysemousTerms) {
            if (Regex("\\b${Regex.escape(term)}\\b", RegexOption.IGNORE_CASE).containsMatchIn(text)) {
                issues += ClarityIssue(
                    category = MisunderstandingCategory.TERMINOLOGY_MISMATCH,
                    span = term,
                    explanation = "The term '$term' carries distinct meanings across domains ($divergence).",
                    neutralClarification = "Specify which sense of '$term' you mean if communicating across disciplines.",
                    severity = "Advisory"
                )
            }
        }

        // 10. Structural / modifier ambiguity
        val coordAmbiguity = Regex("\\b(old|new|small|large|young)\\s+(\\w+)\\s+and\\s+(\\w+)\\b", RegexOption.IGNORE_CASE).find(text)
        if (coordAmbiguity != null) {
            issues += ClarityIssue(
                category = MisunderstandingCategory.GRAMMATICAL_AMBIGUITY,
                span = coordAmbiguity.value,
                explanation = "Modifier '${coordAmbiguity.groupValues[1]}' may apply only to '${coordAmbiguity.groupValues[2]}' or to both '${coordAmbiguity.groupValues[2]}' and '${coordAmbiguity.groupValues[3]}'.",
                neutralClarification = "Repeat the adjective or reorder as '${coordAmbiguity.groupValues[3]} and ${coordAmbiguity.groupValues[1]} ${coordAmbiguity.groupValues[2]}'.",
                severity = "Advisory"
            )
        }

        // 11. Ambiguous vague wording
        val vague = Regex("\\b(etc\\.?|stuff|things|somehow|a bit)\\b", RegexOption.IGNORE_CASE).find(text)
        if (vague != null) {
            issues += ClarityIssue(
                category = MisunderstandingCategory.AMBIGUOUS_WORDING,
                span = vague.value,
                explanation = "'${vague.value}' leaves key items or quantities unspecified.",
                neutralClarification = "Enumerate the concrete items or range if precision matters.",
                severity = "Advisory"
            )
        }

        val risk = when {
            issues.any { it.severity == "High" } -> "High"
            issues.any { it.severity == "Medium" } -> "Moderate"
            issues.isNotEmpty() -> "Low"
            else -> "Clear"
        }

        val clarified = buildClarifiedDraft(text, issues)
        return ClarityReport(
            speechAct = speechAct,
            issues = issues.distinctBy { it.category to it.span }.take(6),
            overallRisk = risk,
            suggestedClarifiedDraft = clarified
        )
    }

    private fun classifySpeechAct(text: String): String {
        return when {
            text.endsWith("?") -> "Question"
            Regex("^(please |do |send |fix |run |open |check |make |ensure )", RegexOption.IGNORE_CASE).containsMatchIn(text) -> "Instruction"
            Regex("\\b(is |are |equals|causes|always|never|was |were |299|100)\\b", RegexOption.IGNORE_CASE).containsMatchIn(text) -> "Claim"
            else -> "Observation"
        }
    }

    private fun buildClarifiedDraft(original: String, issues: List<ClarityIssue>): String {
        var out = original
        if (issues.any { it.category == MisunderstandingCategory.TONE_RISK && it.span.all { c -> c.isUpperCase() } }) {
            out = Regex("\\b[A-Z]{3,}\\b").replace(out) { m ->
                if (m.value in setOf("OK", "API", "SQL", "HTTP", "JSON")) m.value
                else m.value.lowercase().replaceFirstChar { it.uppercase() }
            }
        }
        if (issues.any { it.category == MisunderstandingCategory.SUBJECT_SHIFT }) {
            out = "On a separate topic: ${out.replaceFirstChar { it.lowercase() }}"
        }
        if (issues.any { it.category == MisunderstandingCategory.SPEECH_ACT_CONFUSION } && !out.endsWith("?") &&
            Regex("^(is |are |do |does |can |could |would |why |how |what )", RegexOption.IGNORE_CASE).containsMatchIn(out)
        ) {
            out = out.trimEnd('.') + "?"
        }
        return out
    }

    private fun contentWords(s: String): Set<String> {
        val stop = setOf("the", "a", "an", "is", "are", "was", "were", "to", "of", "and", "or", "in", "on", "for", "with", "it", "this", "that", "i", "you", "we", "they")
        return Regex("[a-zA-Z]{3,}").findAll(s.lowercase()).map { it.value }.filter { it !in stop }.toSet()
    }
}
