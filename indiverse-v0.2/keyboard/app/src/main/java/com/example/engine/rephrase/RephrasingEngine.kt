package com.example.engine.rephrase

enum class RephraseStyle(val label: String, val tag: String) {
    ORIGINAL("Original Style", "Personal"),
    SASSY("Sassy", "Sharp & Bold"),
    ASSERTIVE("Assertive", "Firm"),
    PROFESSIONAL("Professional", "Workplace"),
    ACADEMIC("Academic", "Scholarly"),
    TECHNICAL("Technical", "Precise"),
    DIPLOMATIC("Diplomatic", "Tactful"),
    CASUAL("Casual", "Relaxed"),
    PERSUASIVE("Persuasive", "Compelling"),
    CONCISE("Concise", "Tight"),
    ELABORATIVE("Elaborative", "Detailed"),
    DIRECT("Direct", "Blunt"),
    HUMOROUS("Humorous", "Witty")
}

data class RephraseCandidate(
    val style: RephraseStyle,
    val text: String,
    val transformationSummary: String,
    val preservedFacts: Boolean
)

class RephrasingEngine {

    private val casualToFormal = linkedMapOf(
        "don't" to "do not", "can't" to "cannot", "won't" to "will not",
        "isn't" to "is not", "aren't" to "are not", "didn't" to "did not",
        "i'm" to "I am", "we're" to "we are", "it's" to "it is",
        "gonna" to "going to", "wanna" to "want to", "gotta" to "need to",
        "kinda" to "somewhat", "sorta" to "rather", "pretty sure" to "confident",
        "a lot of" to "substantial", "lots of" to "numerous", "big" to "significant",
        "fix" to "resolve", "check" to "verify", "help" to "assist",
        "show" to "demonstrate", "tell" to "inform", "get" to "obtain",
        "make sure" to "ensure", "figure out" to "determine", "look into" to "investigate",
        "right now" to "immediately", "asap" to "at your earliest convenience",
        "maybe" to "potentially", "bad" to "suboptimal", "good" to "effective"
    )

    private val formalToCasual = linkedMapOf(
        "do not" to "don't", "cannot" to "can't", "will not" to "won't",
        "is not" to "isn't", "are not" to "aren't", "did not" to "didn't",
        "going to" to "gonna", "substantial" to "a lot of", "numerous" to "plenty of",
        "significant" to "big", "resolve" to "fix", "verify" to "check",
        "assist" to "help", "demonstrate" to "show", "inform" to "tell",
        "obtain" to "get", "ensure" to "make sure", "determine" to "figure out",
        "investigate" to "look into", "immediately" to "right now",
        "potentially" to "maybe", "suboptimal" to "rough", "therefore" to "so",
        "however" to "though", "regarding" to "about", "utilize" to "use"
    )

    private val technicalSubstitutions = linkedMapOf(
        "check" to "validate", "fix" to "patch", "problem" to "failure mode",
        "bug" to "defect", "fast" to "low-latency", "slow" to "high-latency",
        "change" to "state transition", "work" to "execute deterministically",
        "works" to "executes as specified", "show" to "output", "use" to "invoke",
        "connected" to "coupled", "break" to "regress", "idea" to "architecture",
        "rule" to "invariant", "guess" to "heuristic"
    )

    private val academicSubstitutions = linkedMapOf(
        "think" to "hypothesize", "show" to "substantiate", "shows" to "demonstrates",
        "prove" to "corroborate", "find" to "observe", "found" to "identified",
        "because" to "given that", "but" to "nevertheless", "so" to "consequently",
        "about" to "concerning", "really" to "empirically", "very" to "markedly",
        "people" to "subjects", "thing" to "phenomenon", "things" to "phenomena"
    )

    private val softenersToStrip = listOf(
        "just ", "maybe ", "kind of ", "sort of ", "a little ", "perhaps ",
        "i guess ", "i feel like ", "sorry, but ", "sorry to bother you, ",
        "if that's okay", "if possible", "honestly, "
    )

    fun rephraseAll(
        input: String,
        intensity: Float = 0.65f,
        styles: List<RephraseStyle> = RephraseStyle.entries
    ): List<RephraseCandidate> {
        val clean = input.trim()
        if (clean.isEmpty()) return emptyList()
        return styles.map { style -> rephrase(clean, style, intensity) }
    }

    fun rephrase(input: String, style: RephraseStyle, intensity: Float = 0.65f): RephraseCandidate {
        val clean = input.trim()
        if (clean.isEmpty()) {
            return RephraseCandidate(style, "", "Empty input", true)
        }
        val origNumbers = extractNumericTokens(clean)
        var text = clean
        val notes = mutableListOf<String>()

        when (style) {
            RephraseStyle.ORIGINAL -> {
                text = normalizePunctuation(clean)
                notes += "Preserved personal voice & diction"
            }

            RephraseStyle.CONCISE -> {
                for (filler in softenersToStrip) {
                    text = text.replace(Regex(Regex.escape(filler), RegexOption.IGNORE_CASE), "")
                }
                text = text
                    .replace(Regex("\\bin order to\\b", RegexOption.IGNORE_CASE), "to")
                    .replace(Regex("\\bdue to the fact that\\b", RegexOption.IGNORE_CASE), "because")
                    .replace(Regex("\\bat this point in time\\b", RegexOption.IGNORE_CASE), "now")
                    .replace(Regex("\\bfor the purpose of\\b", RegexOption.IGNORE_CASE), "for")
                    .replace(Regex("\\s+"), " ")
                    .trim()
                if (intensity > 0.7f) {
                    text = text.replace(Regex("\\bthat is\\b", RegexOption.IGNORE_CASE), "")
                        .replace(Regex("\\s+"), " ").trim()
                }
                notes += "Pruned hedges & filler clauses"
            }

            RephraseStyle.DIRECT -> {
                for (filler in softenersToStrip) {
                    text = text.replace(Regex(Regex.escape(filler), RegexOption.IGNORE_CASE), "")
                }
                text = text
                    .replace(Regex("^(could you please|would you mind|can you please|i was wondering if you could)\\s+", RegexOption.IGNORE_CASE), "")
                    .replace(Regex("\\s+"), " ")
                    .trim()
                    .replaceFirstChar { it.uppercase() }
                if (text.endsWith("?")) text = text.dropLast(1) + "."
                notes += "Removed hedging; foregrounded core action"
            }

            RephraseStyle.ASSERTIVE -> {
                for (filler in softenersToStrip) {
                    text = text.replace(Regex(Regex.escape(filler), RegexOption.IGNORE_CASE), "")
                }
                text = text
                    .replace(Regex("\\bI think\\b", RegexOption.IGNORE_CASE), "I maintain")
                    .replace(Regex("\\bmaybe we could\\b", RegexOption.IGNORE_CASE), "we should")
                    .replace(Regex("\\btry to\\b", RegexOption.IGNORE_CASE), "commit to")
                    .replace(Regex("\\bmight\\b", RegexOption.IGNORE_CASE), "will")
                    .trim()
                if (intensity > 0.6f && !text.startsWith("To be clear", ignoreCase = true)) {
                    text = "To be clear: ${text.replaceFirstChar { it.lowercase() }}"
                }
                notes += "Strengthened modal verbs & clarity"
            }

            RephraseStyle.PROFESSIONAL -> {
                text = applyWordMap(text, casualToFormal)
                if (intensity > 0.55f && !text.contains("please", ignoreCase = true) && text.endsWith("?")) {
                    text = "Could you clarify: ${text.replaceFirstChar { it.lowercase() }}"
                }
                notes += "Expanded contractions & formal register"
            }

            RephraseStyle.ACADEMIC -> {
                text = applyWordMap(text, casualToFormal)
                text = applyWordMap(text, academicSubstitutions)
                if (intensity > 0.6f && !text.startsWith("Evidence", ignoreCase = true)) {
                    text = text.replace(Regex("\\bI\\b"), "the analysis")
                }
                notes += "Applied scholarly register & analytical framing"
            }

            RephraseStyle.TECHNICAL -> {
                text = applyWordMap(text, technicalSubstitutions)
                if (intensity > 0.65f) {
                    text = text.replace(Regex("\\bpretty much\\b", RegexOption.IGNORE_CASE), "within tolerance")
                        .replace(Regex("\\babout\\b", RegexOption.IGNORE_CASE), "approximately")
                }
                notes += "Mapped to deterministic engineering terminology"
            }

            RephraseStyle.DIPLOMATIC -> {
                text = text
                    .replace(Regex("\\byou're wrong\\b", RegexOption.IGNORE_CASE), "there appears to be a discrepancy")
                    .replace(Regex("\\byou failed to\\b", RegexOption.IGNORE_CASE), "this step still needs")
                    .replace(Regex("\\bthat doesn't make sense\\b", RegexOption.IGNORE_CASE), "could we clarify the reasoning behind this")
                    .replace(Regex("\\bnever\\b", RegexOption.IGNORE_CASE), "rarely")
                if (intensity > 0.5f && !text.startsWith("I see", ignoreCase = true)) {
                    text = "I appreciate that perspective; ${text.replaceFirstChar { it.lowercase() }}"
                }
                notes += "De-escalated personal attribution while keeping position"
            }

            RephraseStyle.CASUAL -> {
                text = applyWordMap(text, formalToCasual)
                if (intensity > 0.65f && !text.startsWith("Hey", ignoreCase = true)) {
                    text = "Honestly, ${text.replaceFirstChar { it.lowercase() }}"
                }
                notes += "Relaxed phrasing & contractions"
            }

            RephraseStyle.PERSUASIVE -> {
                text = applyWordMap(text, mapOf("should" to "stand to benefit if we", "good" to "high-impact"))
                val prefix = if (intensity > 0.6f) "Here is why this matters: " else "Notice that "
                text = "$prefix${text.replaceFirstChar { it.lowercase() }}"
                notes += "Added salience framing & value emphasis"
            }

            RephraseStyle.ELABORATIVE -> {
                val base = applyWordMap(text, casualToFormal).trimEnd('.', '!')
                text = if (intensity > 0.6f) {
                    "$base—specifically, the underlying reasoning and boundary conditions should be weighed alongside the expected outcome."
                } else {
                    "$base, taking both the immediate context and downstream implications into account."
                }
                notes += "Expanded scope & contextual qualifiers"
            }

            RephraseStyle.SASSY -> {
                val core = text.trimEnd('.', '!')
                text = when {
                    intensity >= 0.75f -> "Let's not overcomplicate the obvious: $core. Period."
                    intensity >= 0.4f -> "Just saying—${core.replaceFirstChar { it.lowercase() }}, and the receipts back that up."
                    else -> "Respectfully, ${core.replaceFirstChar { it.lowercase() }}."
                }
                notes += "Added sharp rhetorical punch without changing claim"
            }

            RephraseStyle.HUMOROUS -> {
                val core = text.trimEnd('.')
                text = if (intensity >= 0.6f) {
                    "$core (against all statistical odds, yet here we are)."
                } else {
                    "$core—plot twist included."
                }
                notes += "Injected dry wit tag while preserving facts"
            }
        }

        val finalNumbers = extractNumericTokens(text)
        val preserved = origNumbers == finalNumbers
        return RephraseCandidate(
            style = style,
            text = normalizePunctuation(text),
            transformationSummary = notes.joinToString("; "),
            preservedFacts = preserved
        )
    }

    private fun applyWordMap(input: String, map: Map<String, String>): String {
        var result = input
        for ((from, to) in map) {
            val regex = Regex("\\b${Regex.escape(from)}\\b", RegexOption.IGNORE_CASE)
            result = regex.replace(result) { match ->
                val src = match.value
                if (src.firstOrNull()?.isUpperCase() == true) {
                    to.replaceFirstChar { it.uppercase() }
                } else {
                    to
                }
            }
        }
        return result
    }

    private fun normalizePunctuation(s: String): String {
        val trimmed = s.replace(Regex("\\s+"), " ").trim()
        if (trimmed.isEmpty()) return ""
        val cap = trimmed.replaceFirstChar { it.uppercase() }
        return if (cap.last() in listOf('.', '!', '?', ':', ';')) cap else "$cap."
    }

    private fun extractNumericTokens(s: String): List<String> =
        Regex("-?\\d+(?:\\.\\d+)?").findAll(s).map { it.value }.toList()
}
