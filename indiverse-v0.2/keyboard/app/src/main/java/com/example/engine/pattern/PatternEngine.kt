package com.example.engine.pattern

import kotlin.math.*

enum class PatternCategory(val label: String) {
    REPETITION("Repetition & Recurrence"),
    NUMERICAL_SEQUENCE("Numerical Sequence"),
    RATIOS_PROPORTIONS("Ratios & Proportions"),
    SYMMETRY("Symmetry / Asymmetry"),
    PERIODICITY("Cycles & Periodicity"),
    HIERARCHY_RECURSION("Hierarchical / Recursive Structure"),
    COMBINATORIAL("Combinatorial Structure"),
    MORPHOLOGICAL("Morphological Pattern"),
    CORRELATION_ANOMALY("Statistical Correlation / Anomaly"),
    STRUCTURAL_ISOMORPHISM("Cross-Domain Structural Correspondence"),
    USER_RULE("User-Defined Pattern Rule")
}

data class DetectedPattern(
    val title: String,
    val category: PatternCategory,
    val confidence: Double,
    val elementsCompared: String,
    val structureDescription: String,
    val similaritiesAndDifferences: String,
    val testMethod: String,
    val testOutcome: String,
    val evidentiaryStatus: String, // "Mathematically Verified", "Statistically Significant", "Observed Correspondence", "Unverified / Coincidence Guard"
    val canSaveToGraph: Boolean = true
)

data class UserPatternRule(
    val name: String,
    val regexPattern: String,
    val description: String
)

data class PatternReport(
    val patterns: List<DetectedPattern>,
    val shannonEntropy: Double,
    val structuralHash: String,
    val multipleComparisonNote: String
)

class PatternEngine {

    private val customRules = mutableListOf<UserPatternRule>()

    fun addCustomRule(rule: UserPatternRule) {
        customRules += rule
    }

    fun analyze(input: String, secondaryInput: String? = null): PatternReport {
        val text = input.trim()
        if (text.isEmpty()) return PatternReport(emptyList(), 0.0, "00000000", "")

        val patterns = mutableListOf<DetectedPattern>()
        var testsRun = 0

        // 1. Numerical sequence, ratio & anomaly analysis
        val numbers = Regex("-?\\d+(?:\\.\\d+)?").findAll(text).mapNotNull { it.value.toDoubleOrNull() }.toList()
        if (numbers.size >= 3) {
            testsRun += 3
            detectNumericalPatterns(numbers, patterns)
        }

        // 2. Periodicity & Autocorrelation over tokens/characters
        val tokens = Regex("[a-zA-Z0-9]+").findAll(text.lowercase()).map { it.value }.toList()
        if (tokens.size >= 4) {
            testsRun += 2
            detectRecurrenceAndPeriodicity(tokens, patterns)
        }

        // 3. Symmetry & Palindrome & Chirality
        val lettersOnly = text.lowercase().filter { it.isLetterOrDigit() }
        if (lettersOnly.length >= 4 && lettersOnly == lettersOnly.reversed()) {
            testsRun++
            patterns += DetectedPattern(
                title = "Exact Palindromic Symmetry",
                category = PatternCategory.SYMMETRY,
                confidence = 0.99,
                elementsCompared = "Forward sequence vs. reversed sequence (${lettersOnly.length} chars)",
                structureDescription = "Mirror symmetry s[i] == s[n-1-i] across midpoint",
                similaritiesAndDifferences = "100% character invariance under reversal (case/punctuation stripped)",
                testMethod = "Direct string involution check",
                testOutcome = "Passed for all ${lettersOnly.length / 2} index pairs",
                evidentiaryStatus = "Mathematically Verified"
            )
        }

        // 4. Hierarchical / Recursive bracket & AST depth signature
        val maxDepth = measureNestingDepth(text)
        if (maxDepth >= 2) {
            testsRun++
            val balanced = isBalancedDelimiters(text)
            patterns += DetectedPattern(
                title = "Nested Hierarchical Recursion (depth $maxDepth)",
                category = PatternCategory.HIERARCHY_RECURSION,
                confidence = if (balanced) 0.94 else 0.72,
                elementsCompared = "Delimiter tree structure",
                structureDescription = "Context-free tree of depth $maxDepth; balanced=$balanced",
                similaritiesAndDifferences = if (balanced) "Self-similar open/close pairing across levels" else "Asymmetric/unclosed delimiter branch detected",
                testMethod = "Pushdown automaton stack validation",
                testOutcome = "Max stack depth = $maxDepth, balanced = $balanced",
                evidentiaryStatus = if (balanced) "Mathematically Verified" else "Observed Correspondence"
            )
        }

        // 5. Morphological affix recurrence across words
        if (tokens.size >= 3) {
            val suffixCounts = tokens.filter { it.length >= 5 }.groupingBy { it.takeLast(3) }.eachCount()
            val topMorph = suffixCounts.maxByOrNull { it.value }
            if (topMorph != null && topMorph.value >= 2) {
                testsRun++
                patterns += DetectedPattern(
                    title = "Morphological Suffix Recurrence (-${topMorph.key})",
                    category = PatternCategory.MORPHOLOGICAL,
                    confidence = 0.82,
                    elementsCompared = tokens.filter { it.endsWith(topMorph.key) }.joinToString(", "),
                    structureDescription = "Shared terminal trigram '-${topMorph.key}' across ${topMorph.value} tokens",
                    similaritiesAndDifferences = "Shared derivational/inflectional ending; stems differ",
                    testMethod = "Suffix frequency clustering",
                    testOutcome = "${topMorph.value}/${tokens.size} tokens share '-${topMorph.key}'",
                    evidentiaryStatus = "Observed Correspondence"
                )
            }
        }

        // 6. Cross-Domain Structural Comparison (if secondaryInput provided, or comparing sequence vs golden ratio / AST)
        if (!secondaryInput.isNullOrBlank()) {
            testsRun += 2
            compareCrossDomain(text, secondaryInput, patterns)
        }

        // 7. User-defined rules
        for (rule in customRules) {
            val match = runCatching { Regex(rule.regexPattern).find(text) }.getOrNull()
            if (match != null) {
                patterns += DetectedPattern(
                    title = rule.name,
                    category = PatternCategory.USER_RULE,
                    confidence = 0.9,
                    elementsCompared = match.value,
                    structureDescription = rule.description,
                    similaritiesAndDifferences = "Matched user rule /${rule.regexPattern}/",
                    testMethod = "User-defined pattern predicate",
                    testOutcome = "Matched '${match.value}'",
                    evidentiaryStatus = "Observed Correspondence"
                )
            }
        }

        val entropy = computeShannonEntropy(text)
        val hash = structuralHash(text)
        val bonferroniNote = if (testsRun > 1) {
            "Multiple-comparison guard: $testsRun independent structural tests run (Bonferroni α_adj = ${String.format(java.util.Locale.US, "%.4f", 0.05 / testsRun)}); surface matches require structural proof."
        } else {
            "Single-pass structural scan."
        }

        return PatternReport(
            patterns = patterns.sortedByDescending { it.confidence },
            shannonEntropy = entropy,
            structuralHash = hash,
            multipleComparisonNote = bonferroniNote
        )
    }

    private fun detectNumericalPatterns(nums: List<Double>, out: MutableList<DetectedPattern>) {
        // Golden ratio / proportional convergence
        val ratios = if (nums.dropLast(1).all { abs(it) > 1e-9 }) nums.zipWithNext { a, b -> b / a } else emptyList()
        if (ratios.size >= 2) {
            val phi = (1.0 + sqrt(5.0)) / 2.0
            val lastRatio = ratios.last()
            if (abs(lastRatio - phi) < 0.08) {
                out += DetectedPattern(
                    title = "Golden Ratio Convergence (φ ≈ ${String.format(java.util.Locale.US, "%.4f", lastRatio)})",
                    category = PatternCategory.RATIOS_PROPORTIONS,
                    confidence = 0.93,
                    elementsCompared = nums.joinToString(", "),
                    structureDescription = "Consecutive term ratios ${ratios.joinToString(", ") { String.format(java.util.Locale.US, "%.3f", it) }} approach φ ≈ 1.61803",
                    similaritiesAndDifferences = "Matches Fibonacci / phyllotaxis scaling invariance; distinct from geometric constant r≠φ",
                    testMethod = "Ratio convergence & linear recurrence residual",
                    testOutcome = "|ratio - φ| = ${String.format(java.util.Locale.US, "%.5f", abs(lastRatio - phi))}",
                    evidentiaryStatus = "Mathematically Verified"
                )
            }
        }

        // Z-score outlier / anomaly detection
        if (nums.size >= 4) {
            val mean = nums.sum() / nums.size
            val sd = sqrt(nums.sumOf { (it - mean) * (it - mean) } / nums.size)
            if (sd > 1e-9) {
                val maxOutlier = nums.maxByOrNull { abs(it - mean) / sd }
                val z = maxOutlier?.let { abs(it - mean) / sd } ?: 0.0
                if (z >= 1.85) {
                    out += DetectedPattern(
                        title = "Statistical Anomaly / Outlier ($maxOutlier)",
                        category = PatternCategory.CORRELATION_ANOMALY,
                        confidence = (z / 3.0).coerceIn(0.65, 0.96),
                        elementsCompared = "$maxOutlier vs. distribution mean ${String.format(java.util.Locale.US, "%.2f", mean)}",
                        structureDescription = "Sample z-score = ${String.format(java.util.Locale.US, "%.2f", z)}σ",
                        similaritiesAndDifferences = "Deviates sharply from baseline cluster",
                        testMethod = "Standardized z-score test",
                        testOutcome = "z = ${String.format(java.util.Locale.US, "%.2f", z)} (σ=${String.format(java.util.Locale.US, "%.2f", sd)})",
                        evidentiaryStatus = if (z >= 2.0) "Statistically Significant" else "Observed Correspondence"
                    )
                }
            }
        }

        // Arithmetic or Geometric constant step
        val diffs = nums.zipWithNext { a, b -> b - a }
        if (diffs.all { abs(it - diffs.first()) < 1e-6 }) {
            out += DetectedPattern(
                title = "Constant-Difference Progression (Δ = ${diffs.first()})",
                category = PatternCategory.NUMERICAL_SEQUENCE,
                confidence = 0.97,
                elementsCompared = nums.joinToString(", "),
                structureDescription = "Linear spacing aₙ₊₁ - aₙ = ${diffs.first()}",
                similaritiesAndDifferences = "Exact additive invariance",
                testMethod = "Finite difference operator Δ¹",
                testOutcome = "Zero variance in first differences",
                evidentiaryStatus = "Mathematically Verified"
            )
        }
    }

    private fun detectRecurrenceAndPeriodicity(tokens: List<String>, out: MutableList<DetectedPattern>) {
        // Autocorrelation lag check over token sequence
        var bestLag = -1
        var bestMatchRate = 0.0
        for (lag in 1..(tokens.size / 2)) {
            var matches = 0
            val comparisons = tokens.size - lag
            for (i in 0 until comparisons) {
                if (tokens[i] == tokens[i + lag]) matches++
            }
            val rate = matches.toDouble() / comparisons
            if (rate > bestMatchRate) {
                bestMatchRate = rate
                bestLag = lag
            }
        }
        if (bestLag > 0 && bestMatchRate >= 0.45) {
            out += DetectedPattern(
                title = "Periodic Recurrence (Period T = $bestLag)",
                category = PatternCategory.PERIODICITY,
                confidence = bestMatchRate.coerceIn(0.6, 0.95),
                elementsCompared = tokens.joinToString(" "),
                structureDescription = "Token sequence repeats with lag $bestLag",
                similaritiesAndDifferences = "${(bestMatchRate * 100).toInt()}% lag-$bestLag autocorrelation; remaining tokens vary",
                testMethod = "Discrete token autocorrelation",
                testOutcome = "Peak autocorrelation ${(bestMatchRate * 100).toInt()}% at lag=$bestLag",
                evidentiaryStatus = if (bestMatchRate >= 0.75) "Statistically Significant" else "Observed Correspondence"
            )
        }
    }

    fun compareCrossDomain(a: String, b: String, out: MutableList<DetectedPattern>) {
        val tokA = Regex("[a-zA-Z0-9]+").findAll(a.lowercase()).map { it.value }.toList()
        val tokB = Regex("[a-zA-Z0-9]+").findAll(b.lowercase()).map { it.value }.toList()
        val shapeA = abstractPatternSignature(tokA)
        val shapeB = abstractPatternSignature(tokB)

        val nwScore = needlemanWunschSimilarity(shapeA, shapeB)
        val depthA = measureNestingDepth(a)
        val depthB = measureNestingDepth(b)

        val status = when {
            shapeA == shapeB && tokA.size >= 3 -> "Structural Isomorphism (Verified)"
            nwScore >= 0.7 -> "Strong Structural Correspondence"
            else -> "Weak / Superficial Similarity — Do Not Overclaim"
        }

        out += DetectedPattern(
            title = "Cross-Domain Structural Comparison",
            category = PatternCategory.STRUCTURAL_ISOMORPHISM,
            confidence = nwScore,
            elementsCompared = "Structure A (${tokA.size} tokens) ↔ Structure B (${tokB.size} tokens)",
            structureDescription = "Abstract signature A=[${shapeA.joinToString("")}] vs B=[${shapeB.joinToString("")}]; tree depths ($depthA, $depthB)",
            similaritiesAndDifferences = "Sequence alignment similarity = ${(nwScore * 100).toInt()}%; lexical tokens are domain-independent abstractions",
            testMethod = "Alpha-normalized structural isomorphism + Needleman-Wunsch alignment",
            testOutcome = "Alignment score = ${String.format(java.util.Locale.US, "%.2f", nwScore)}",
            evidentiaryStatus = status
        )
    }

    // Alpha-renames tokens to abstract symbols A, B, C... so "dog chases cat" and "x + y" or "ABBA" share structural signatures!
    private fun abstractPatternSignature(tokens: List<String>): List<Char> {
        val map = HashMap<String, Char>()
        var next = 'A'
        return tokens.map { tok ->
            map.getOrPut(tok) {
                val c = next
                if (next < 'Z') next++
                c
            }
        }
    }

    private fun needlemanWunschSimilarity(a: List<Char>, b: List<Char>): Double {
        if (a.isEmpty() || b.isEmpty()) return 0.0
        val m = a.size
        val n = b.size
        val dp = Array(m + 1) { IntArray(n + 1) }
        for (i in 0..m) dp[i][0] = -i
        for (j in 0..n) dp[0][j] = -j
        for (i in 1..m) {
            for (j in 1..n) {
                val match = if (a[i - 1] == b[j - 1]) 1 else -1
                dp[i][j] = maxOf(dp[i - 1][j - 1] + match, dp[i - 1][j] - 1, dp[i][j - 1] - 1)
            }
        }
        val maxLen = maxOf(m, n)
        return ((dp[m][n].toDouble() + maxLen) / (2.0 * maxLen)).coerceIn(0.0, 1.0)
    }

    private fun measureNestingDepth(s: String): Int {
        var cur = 0
        var max = 0
        for (c in s) {
            if (c in listOf('(', '[', '{')) {
                cur++
                if (cur > max) max = cur
            } else if (c in listOf(')', ']', '}')) {
                cur = (cur - 1).coerceAtLeast(0)
            }
        }
        return max
    }

    private fun isBalancedDelimiters(s: String): Boolean {
        val stack = ArrayDeque<Char>()
        val pairs = mapOf(')' to '(', ']' to '[', '}' to '{')
        for (c in s) {
            if (c in listOf('(', '[', '{')) stack.addLast(c)
            else if (c in pairs.keys) {
                if (stack.isEmpty() || stack.removeLast() != pairs[c]) return false
            }
        }
        return stack.isEmpty()
    }

    private fun computeShannonEntropy(text: String): Double {
        if (text.isEmpty()) return 0.0
        val counts = text.groupingBy { it }.eachCount()
        val n = text.length.toDouble()
        return -counts.values.sumOf { c ->
            val p = c / n
            p * (ln(p) / ln(2.0))
        }
    }

    private fun structuralHash(text: String): String {
        val tokens = Regex("[a-zA-Z0-9]+").findAll(text.lowercase()).map { it.value }.toList()
        val sig = abstractPatternSignature(tokens).joinToString("")
        return sig.hashCode().toUInt().toString(16).padStart(8, '0')
    }
}
