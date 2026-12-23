package com.example.engine.math

import java.math.BigInteger
import kotlin.math.*

data class MathConceptCard(
    val name: String,
    val domain: String,
    val definition: String,
    val formula: String,
    val properties: List<String>,
    val applications: List<String>,
    val relatedConcepts: List<String>,
    val reference: String
)

data class MathInterpretation(
    val label: String,
    val expression: String,
    val result: String,
    val steps: List<String>
)

data class MathAnalysisResult(
    val detected: Boolean,
    val domain: String,
    val exactResult: String,
    val numericalResult: String?,
    val steps: List<String>,
    val interpretations: List<MathInterpretation>,
    val concepts: List<MathConceptCard>,
    val latex: String,
    val unicodeMath: String,
    val plotExpression: String?,
    val verificationStatus: String? = null
)

data class Rational(val num: BigInteger, val den: BigInteger) {
    init {
        require(den != BigInteger.ZERO) { "Division by zero" }
    }

    fun normalized(): Rational {
        val sign = if (den < BigInteger.ZERO) -1 else 1
        val n = if (sign < 0) num.negate() else num
        val d = if (sign < 0) den.negate() else den
        val g = n.abs().gcd(d)
        return Rational(n / g, d / g)
    }

    operator fun plus(o: Rational) = Rational(num * o.den + o.num * den, den * o.den).normalized()
    operator fun minus(o: Rational) = Rational(num * o.den - o.num * den, den * o.den).normalized()
    operator fun times(o: Rational) = Rational(num * o.num, den * o.den).normalized()
    operator fun div(o: Rational) = Rational(num * o.den, den * o.num).normalized()

    fun toDouble(): Double = num.toDouble() / den.toDouble()

    override fun toString(): String {
        val n = normalized()
        return if (n.den == BigInteger.ONE) n.num.toString() else "${n.num}/${n.den}"
    }
}

sealed class Expr {
    data class Num(val value: Double, val rational: Rational? = null) : Expr()
    data class Var(val name: String) : Expr()
    data class Unary(val op: Char, val inner: Expr) : Expr()
    data class Binary(val op: Char, val left: Expr, val right: Expr) : Expr()
    data class Call(val fn: String, val arg: Expr) : Expr()
}

class MathEngine {

    private val conceptCatalog = listOf(
        MathConceptCard(
            name = "Pythagorean Theorem",
            domain = "Geometry",
            definition = "In a Euclidean right triangle, the square of the hypotenuse equals the sum of the squares of the two legs.",
            formula = "a² + b² = c²",
            properties = listOf("Invariant under rigid Euclidean isometries", "Fails without curvature term on spheres/hyperbolic planes"),
            applications = listOf("Euclidean distance metrics", "Trigonometric identity sin²θ + cos²θ = 1"),
            relatedConcepts = listOf("Euclidean Norm", "Law of Cosines", "Inner Product Space"),
            reference = "Euclid, Elements I.47"
        ),
        MathConceptCard(
            name = "Derivative / Instantaneous Rate of Change",
            domain = "Calculus",
            definition = "The limit of the difference quotient as the step size approaches zero, measuring local sensitivity of f(x) to x.",
            formula = "f'(x) = lim[h→0] (f(x+h) - f(x)) / h",
            properties = listOf("Linearity: (af + bg)' = af' + bg'", "Product & Chain Rules"),
            applications = listOf("Optimization", "Kinematics (velocity/acceleration)", "Gradient descent"),
            relatedConcepts = listOf("Integral", "Differential Equation", "Tangent Line"),
            reference = "Newton / Leibniz Fundamental Calculus"
        ),
        MathConceptCard(
            name = "Golden Ratio & Fibonacci Recurrence",
            domain = "Number Theory / Combinatorics",
            definition = "The positive solution φ to φ² = φ + 1, which equals the limiting ratio of consecutive Fibonacci numbers.",
            formula = "φ = (1 + √5) / 2 ≈ 1.6180339887",
            properties = listOf("φ - 1 = 1/φ", "Continued fraction [1; 1, 1, 1, ...]"),
            applications = listOf("Phyllotaxis spiral packing", "Fibonacci search", "Quasicrystals"),
            relatedConcepts = listOf("Linear Recurrence", "Lucas Numbers", "Continued Fractions"),
            reference = "Fibonacci (1202) / Kepler (1611)"
        ),
        MathConceptCard(
            name = "Compound Exponential Growth",
            domain = "Algebra / Dynamical Systems",
            definition = "Repeated proportional growth where the increment is proportional to the current state.",
            formula = "A = P(1 + r/n)^(nt), continuous: A = Pe^(rt)",
            properties = listOf("Doubling time ≈ ln(2)/r", "Solution to dy/dt = ry"),
            applications = listOf("Finance", "Population dynamics", "Radioactive decay (r < 0)"),
            relatedConcepts = listOf("Euler's Number e", "Logarithm", "Geometric Progression"),
            reference = "Jacob Bernoulli (1683)"
        ),
        MathConceptCard(
            name = "Standard Deviation & Variance",
            domain = "Statistics / Probability",
            definition = "Measure of dispersion quantifying the root-mean-square deviation of observations from their arithmetic mean.",
            formula = "σ = √( (1/N) Σ (xᵢ - μ)² )",
            properties = listOf("Non-negative", "Scales linearly: σ(aX + b) = |a|σ(X)"),
            applications = listOf("Z-score anomaly detection", "Confidence intervals", "Signal-to-noise ratio"),
            relatedConcepts = listOf("Variance", "Normal Distribution", "Chebyshev Inequality"),
            reference = "Karl Pearson (1894)"
        ),
        MathConceptCard(
            name = "Dimensional Analysis & Scaling",
            domain = "Applied Mathematics / Physics",
            definition = "Verification that every additive term and both sides of an equation share identical physical base dimensions.",
            formula = "[L^α M^β T^γ]",
            properties = listOf("Buckingham Pi Theorem", "Excludes dimensionally inconsistent formulas"),
            applications = listOf("Unit conversion", "Fluid mechanics", "Error checking"),
            relatedConcepts = listOf("Scale Invariance", "Power Laws", "SI Base Units"),
            reference = "Buckingham (1914)"
        )
    )

    fun analyze(input: String): MathAnalysisResult {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) {
            return emptyResult()
        }

        val concepts = detectConcepts(trimmed)
        val lower = trimmed.lowercase()

        // 1. Identity verification / counterexample check: e.g. "verify (a+b)^2 = a^2 + b^2"
        if (lower.startsWith("verify ") || lower.startsWith("check ") || lower.startsWith("test ")) {
            val body = trimmed.substringAfter(" ").trim()
            if (body.contains("=")) {
                return verifyIdentity(body, concepts)
            }
        }

        // 2. Boolean truth table / logic: e.g. "logic (A && B) -> A" or "A and not A"
        if (lower.startsWith("logic ") || Regex("\\b(xor|tautology|truth table)\\b").containsMatchIn(lower)) {
            return analyzeBooleanLogic(trimmed.removePrefix("logic ").trim(), concepts)
        }

        // 3. Matrix determinant / transpose: e.g. "det [[1,2],[3,4]]"
        if (lower.contains("[[") && lower.contains("]]")) {
            return analyzeMatrix(trimmed, concepts)
        }

        // 4. Unit conversion: e.g. "convert 100 km to mi" or "32 F to C"
        val unitMatch = Regex("(?:convert\\s+)?(-?\\d+(?:\\.\\d+)?)\\s*([a-zA-Z°]+)\\s+(?:to|in)\\s+([a-zA-Z°]+)", RegexOption.IGNORE_CASE).find(trimmed)
        if (unitMatch != null) {
            return convertUnits(
                unitMatch.groupValues[1].toDouble(),
                unitMatch.groupValues[2],
                unitMatch.groupValues[3],
                concepts
            )
        }

        // 5. Symbolic derivative: e.g. "d/dx x^3 + 2x" or "derivative of x^3 + sin(x)"
        val derivMatch = Regex("^(?:d/dx|diff|derivative of)\\s+(.+)$", RegexOption.IGNORE_CASE).find(trimmed)
        if (derivMatch != null) {
            return computeDerivative(derivMatch.groupValues[1], concepts)
        }

        // 6. Sequence analysis: e.g. "sequence 2, 4, 8, 16" or "1, 1, 2, 3, 5, 8"
        val numsInList = Regex("-?\\d+(?:\\.\\d+)?").findAll(trimmed).map { it.value.toDouble() }.toList()
        if ((lower.contains("sequence") || lower.contains(",") || lower.contains("std") || lower.contains("mean")) && numsInList.size >= 3 && !trimmed.contains("=")) {
            if (lower.contains("std") || lower.contains("deviation") || lower.contains("variance") || lower.contains("mean")) {
                return analyzeStatistics(numsInList, concepts)
            }
            return analyzeSequence(numsInList, concepts)
        }

        // 7. Equation solving: e.g. "2x + 6 = 14" or "x^2 - 5x + 6 = 0"
        if (trimmed.contains("=") && !trimmed.contains("==")) {
            return solveEquation(trimmed, concepts)
        }

        // 8. Natural-language math parsing (with multi-interpretation reporting!)
        val nlResult = parseNaturalLanguageMath(trimmed, concepts)
        if (nlResult != null) return nlResult

        // 9. Direct symbolic/numeric expression or function plot: e.g. "3/4 + 5/6" or "sin(x)*x"
        val hasMathTokens = trimmed.any { it in setOf('+', '-', '*', '/', '^', '=') } ||
            Regex("\\b(sin|cos|tan|sqrt|ln|log|exp|pi|phi)\\b", RegexOption.IGNORE_CASE).containsMatchIn(trimmed)
        if (hasMathTokens) {
            return evaluateExpressionOrFunction(trimmed, concepts)
        }

        return if (concepts.isNotEmpty()) {
            val c = concepts.first()
            MathAnalysisResult(
                detected = true,
                domain = c.domain,
                exactResult = "${c.name}: ${c.formula}",
                numericalResult = null,
                steps = listOf("Concept recognized from natural language: ${c.name}", "Formula: ${c.formula}"),
                interpretations = emptyList(),
                concepts = concepts,
                latex = toLatex(c.formula),
                unicodeMath = toUnicodeMath(c.formula),
                plotExpression = null
            )
        } else {
            emptyResult()
        }
    }

    private fun evaluateExpressionOrFunction(exprText: String, concepts: List<MathConceptCard>): MathAnalysisResult {
        val steps = mutableListOf<String>()
        return try {
            val ast = parseExpr(exprText)
            val vars = collectVars(ast)
            if (vars.isEmpty()) {
                val exactRat = evalRational(ast)
                val numVal = evalDouble(ast, emptyMap())
                steps += "Parsed AST: ${formatAst(ast)}"
                if (exactRat != null) {
                    steps += "Exact rational reduction: $exactRat"
                }
                steps += "Numerical value: ${formatDouble(numVal)}"
                MathAnalysisResult(
                    detected = true,
                    domain = "Arithmetic / Algebra",
                    exactResult = exactRat?.toString() ?: formatDouble(numVal),
                    numericalResult = formatDouble(numVal),
                    steps = steps,
                    interpretations = emptyList(),
                    concepts = concepts,
                    latex = toLatex(exprText),
                    unicodeMath = toUnicodeMath(exprText),
                    plotExpression = null
                )
            } else {
                val mainVar = if ("x" in vars) "x" else vars.first()
                val deriv = simplify(differentiate(ast, mainVar))
                val simplified = simplify(ast)
                steps += "Symbolic expression in ${vars.joinToString(", ")}: ${formatAst(simplified)}"
                steps += "Symbolic d/d$mainVar: ${formatAst(deriv)}"
                val sample0 = runCatching { evalDouble(ast, mapOf(mainVar to 1.0)) }.getOrNull()
                if (sample0 != null) steps += "Sample at $mainVar = 1: ${formatDouble(sample0)}"
                MathAnalysisResult(
                    detected = true,
                    domain = "Symbolic Algebra / Calculus",
                    exactResult = formatAst(simplified),
                    numericalResult = sample0?.let { "f(1) = ${formatDouble(it)}" },
                    steps = steps,
                    interpretations = emptyList(),
                    concepts = concepts,
                    latex = toLatex(formatAst(simplified)),
                    unicodeMath = toUnicodeMath(formatAst(simplified)),
                    plotExpression = if (vars.size == 1) exprText else null
                )
            }
        } catch (e: Exception) {
            MathAnalysisResult(
                detected = concepts.isNotEmpty(),
                domain = "Math Parser",
                exactResult = "Parse error: ${e.message ?: "invalid syntax"}",
                numericalResult = null,
                steps = listOf("Could not parse '$exprText' cleanly."),
                interpretations = emptyList(),
                concepts = concepts,
                latex = toLatex(exprText),
                unicodeMath = toUnicodeMath(exprText),
                plotExpression = null
            )
        }
    }

    private fun computeDerivative(exprText: String, concepts: List<MathConceptCard>): MathAnalysisResult {
        return try {
            val ast = parseExpr(exprText)
            val deriv = simplify(differentiate(ast, "x"))
            val formatted = formatAst(deriv)
            MathAnalysisResult(
                detected = true,
                domain = "Calculus",
                exactResult = "d/dx($exprText) = $formatted",
                numericalResult = null,
                steps = listOf(
                    "1. Target expression: f(x) = ${formatAst(ast)}",
                    "2. Apply differentiation rules (power, sum, product, chain)",
                    "3. Algebraic simplification: f'(x) = $formatted"
                ),
                interpretations = emptyList(),
                concepts = (concepts + conceptCatalog[1]).distinctBy { it.name },
                latex = "\\frac{d}{dx}\\left(${toLatex(exprText)}\\right) = ${toLatex(formatted)}",
                unicodeMath = "d/dx(${toUnicodeMath(exprText)}) = ${toUnicodeMath(formatted)}",
                plotExpression = formatted
            )
        } catch (e: Exception) {
            evaluateExpressionOrFunction(exprText, concepts)
        }
    }

    private fun solveEquation(eq: String, concepts: List<MathConceptCard>): MathAnalysisResult {
        val parts = eq.split("=")
        if (parts.size != 2) return evaluateExpressionOrFunction(eq, concepts)
        val lhsStr = parts[0].trim()
        val rhsStr = parts[1].trim()
        return try {
            val lhs = parseExpr(lhsStr)
            val rhs = parseExpr(rhsStr)
            val diff = Expr.Binary('-', lhs, rhs)
            val vars = collectVars(diff)
            if (vars.isEmpty()) {
                val lVal = evalDouble(lhs, emptyMap())
                val rVal = evalDouble(rhs, emptyMap())
                val holds = abs(lVal - rVal) < 1e-9
                return MathAnalysisResult(
                    detected = true,
                    domain = "Verification",
                    exactResult = if (holds) "True (${formatDouble(lVal)} = ${formatDouble(rVal)})" else "False (${formatDouble(lVal)} ≠ ${formatDouble(rVal)})",
                    numericalResult = null,
                    steps = listOf("LHS = ${formatDouble(lVal)}", "RHS = ${formatDouble(rVal)}", "Equality holds: $holds"),
                    interpretations = emptyList(),
                    concepts = concepts,
                    latex = toLatex(eq),
                    unicodeMath = toUnicodeMath(eq),
                    plotExpression = null,
                    verificationStatus = if (holds) "Verified Identity" else "False Statement"
                )
            }
            val v = if ("x" in vars) "x" else vars.first()
            // Sample at -1, 0, 1 to extract quadratic/linear coefficients a*v^2 + b*v + c = 0
            val y0 = evalDouble(diff, mapOf(v to 0.0))
            val y1 = evalDouble(diff, mapOf(v to 1.0))
            val ym1 = evalDouble(diff, mapOf(v to -1.0))
            val c = y0
            val a = (y1 + ym1 - 2.0 * y0) / 2.0
            val b = (y1 - ym1) / 2.0

            val steps = mutableListOf("Rewritten in standard form f($v) = ($lhsStr) - ($rhsStr) = 0")
            return if (abs(a) < 1e-9) {
                if (abs(b) < 1e-9) {
                    val res = if (abs(c) < 1e-9) "All real $v (identity)" else "No solution ($c ≠ 0)"
                    MathAnalysisResult(true, "Algebra", res, null, steps + res, emptyList(), concepts, toLatex(eq), toUnicodeMath(eq), null)
                } else {
                    val root = -c / b
                    steps += "Linear equation: ${formatDouble(b)}$v + ${formatDouble(c)} = 0"
                    steps += "$v = -(${formatDouble(c)}) / ${formatDouble(b)} = ${formatDouble(root)}"
                    MathAnalysisResult(
                        detected = true,
                        domain = "Linear Algebra / Equations",
                        exactResult = "$v = ${formatDouble(root)}",
                        numericalResult = formatDouble(root),
                        steps = steps,
                        interpretations = emptyList(),
                        concepts = concepts,
                        latex = "$v = ${formatDouble(root)}",
                        unicodeMath = "$v = ${formatDouble(root)}",
                        plotExpression = "$lhsStr - ($rhsStr)"
                    )
                }
            } else {
                steps += "Quadratic coefficients: a=${formatDouble(a)}, b=${formatDouble(b)}, c=${formatDouble(c)}"
                val disc = b * b - 4 * a * c
                steps += "Discriminant Δ = b² - 4ac = ${formatDouble(disc)}"
                val sol = if (disc >= 0) {
                    val r1 = (-b + sqrt(disc)) / (2 * a)
                    val r2 = (-b - sqrt(disc)) / (2 * a)
                    steps += "Real roots: $v₁ = ${formatDouble(r1)}, $v₂ = ${formatDouble(r2)}"
                    "$v₁ = ${formatDouble(r1)}, $v₂ = ${formatDouble(r2)}"
                } else {
                    val real = -b / (2 * a)
                    val imag = sqrt(-disc) / (2 * a)
                    steps += "Complex conjugate roots: ${formatDouble(real)} ± ${formatDouble(imag)}i"
                    "$v = ${formatDouble(real)} ± ${formatDouble(imag)}i"
                }
                MathAnalysisResult(
                    detected = true,
                    domain = "Algebra (Quadratic)",
                    exactResult = sol,
                    numericalResult = sol,
                    steps = steps,
                    interpretations = emptyList(),
                    concepts = concepts,
                    latex = toLatex(sol),
                    unicodeMath = toUnicodeMath(sol),
                    plotExpression = "$lhsStr - ($rhsStr)"
                )
            }
        } catch (e: Exception) {
            MathAnalysisResult(false, "Algebra", "Unable to solve: ${e.message}", null, emptyList(), emptyList(), concepts, eq, eq, null)
        }
    }

    private fun verifyIdentity(eq: String, concepts: List<MathConceptCard>): MathAnalysisResult {
        val parts = eq.split("=")
        if (parts.size != 2) return evaluateExpressionOrFunction(eq, concepts)
        return try {
            val lhs = parseExpr(parts[0])
            val rhs = parseExpr(parts[1])
            val vars = (collectVars(lhs) + collectVars(rhs)).distinct()
            if (vars.isEmpty()) return solveEquation(eq, concepts)
            val testPoints = listOf(-2.0, -1.0, 0.0, 1.0, 2.0, 3.0, 0.5)
            for (pt in testPoints) {
                val env = vars.mapIndexed { idx, v -> v to (pt + idx * 0.7) }.toMap()
                val lv = evalDouble(lhs, env)
                val rv = evalDouble(rhs, env)
                if (abs(lv - rv) > 1e-6) {
                    val assign = env.entries.joinToString(", ") { "${it.key}=${formatDouble(it.value)}" }
                    return MathAnalysisResult(
                        detected = true,
                        domain = "Identity Verification",
                        exactResult = "Counterexample found at $assign",
                        numericalResult = "LHS=${formatDouble(lv)} ≠ RHS=${formatDouble(rv)}",
                        steps = listOf(
                            "Tested universal equality: $eq",
                            "Counterexample at $assign:",
                            "LHS = ${formatDouble(lv)}, RHS = ${formatDouble(rv)}",
                            "Disproved by explicit counterexample."
                        ),
                        interpretations = emptyList(),
                        concepts = concepts,
                        latex = toLatex(eq),
                        unicodeMath = toUnicodeMath(eq),
                        plotExpression = null,
                        verificationStatus = "Disproved (Counterexample)"
                    )
                }
            }
            MathAnalysisResult(
                detected = true,
                domain = "Identity Verification",
                exactResult = "Consistent across ${testPoints.size} symbolic test points (empirical check; algebraic proof required for ∀)",
                numericalResult = null,
                steps = listOf(
                    "Evaluated LHS and RHS at ${testPoints.size} sample tuples for ${vars.joinToString(", ")}",
                    "All sampled differences < 1e-6.",
                    "Note: Numerical sampling supports consistency without substituting for a formal algebraic proof."
                ),
                interpretations = emptyList(),
                concepts = concepts,
                latex = toLatex(eq),
                unicodeMath = toUnicodeMath(eq),
                plotExpression = null,
                verificationStatus = "Consistent on Sample Domain"
            )
        } catch (e: Exception) {
            solveEquation(eq, concepts)
        }
    }

    private fun parseNaturalLanguageMath(text: String, concepts: List<MathConceptCard>): MathAnalysisResult? {
        val lower = text.lowercase()
        val nums = Regex("-?\\d+(?:\\.\\d+)?").findAll(text).map { it.value.toDouble() }.toList()

        // Ambiguous natural-language phrasing: "difference of squares" vs "square of difference" or "sum of squares"
        if ((lower.contains("square") || lower.contains("difference")) && nums.size >= 2) {
            val a = nums[0]
            val b = nums[1]
            if (lower.contains("difference") && lower.contains("square")) {
                val i1 = a * a - b * b
                val i2 = (a - b) * (a - b)
                val interps = listOf(
                    MathInterpretation("Difference of squares (a² - b²)", "${formatDouble(a)}² - ${formatDouble(b)}²", formatDouble(i1), listOf("${formatDouble(a * a)} - ${formatDouble(b * b)} = ${formatDouble(i1)}")),
                    MathInterpretation("Square of difference (a - b)²", "(${formatDouble(a)} - ${formatDouble(b)})²", formatDouble(i2), listOf("(${formatDouble(a - b)})² = ${formatDouble(i2)}"))
                )
                return MathAnalysisResult(
                    detected = true,
                    domain = "Algebra (Ambiguous NL Phrase)",
                    exactResult = "2 interpretations: ${formatDouble(i1)} or ${formatDouble(i2)}",
                    numericalResult = null,
                    steps = listOf("Natural-language phrase has two distinct algebraic parses; both are presented."),
                    interpretations = interps,
                    concepts = concepts,
                    latex = "a^2 - b^2 \\text{ vs } (a-b)^2",
                    unicodeMath = "a² - b² vs (a - b)²",
                    plotExpression = null
                )
            }
            if (lower.contains("sum") && lower.contains("square")) {
                val sumSq = a * a + b * b
                val sqSum = (a + b) * (a + b)
                val interps = listOf(
                    MathInterpretation("Sum of squares (a² + b²)", "${formatDouble(a)}² + ${formatDouble(b)}²", formatDouble(sumSq), listOf("${formatDouble(a * a)} + ${formatDouble(b * b)} = ${formatDouble(sumSq)}")),
                    MathInterpretation("Square of sum (a + b)²", "(${formatDouble(a)} + ${formatDouble(b)})²", formatDouble(sqSum), listOf("(${formatDouble(a + b)})² = ${formatDouble(sqSum)}"))
                )
                return MathAnalysisResult(
                    detected = true,
                    domain = "Algebra / Geometry",
                    exactResult = "a² + b² = ${formatDouble(sumSq)} (hypotenuse = ${formatDouble(sqrt(sumSq))})",
                    numericalResult = formatDouble(sumSq),
                    steps = listOf("Sum of squares: ${formatDouble(a)}² + ${formatDouble(b)}² = ${formatDouble(sumSq)}"),
                    interpretations = interps,
                    concepts = (concepts + conceptCatalog[0]).distinctBy { it.name },
                    latex = "${formatDouble(a)}^2 + ${formatDouble(b)}^2 = ${formatDouble(sumSq)}",
                    unicodeMath = "${formatDouble(a)}² + ${formatDouble(b)}² = ${formatDouble(sumSq)}",
                    plotExpression = null
                )
            }
        }

        // Fibonacci n
        if (lower.contains("fibonacci") && nums.isNotEmpty()) {
            val n = nums.first().toInt().coerceIn(0, 60)
            var a = 0L
            var b = 1L
            val seq = mutableListOf<Long>()
            for (i in 0..n) {
                seq += a
                val next = a + b
                a = b
                b = next
            }
            return MathAnalysisResult(
                detected = true,
                domain = "Number Theory",
                exactResult = "F($n) = ${seq.last()}",
                numericalResult = seq.last().toString(),
                steps = listOf("F(0)=0, F(1)=1, F(k)=F(k-1)+F(k-2)", "Prefix: ${seq.takeLast(min(8, seq.size)).joinToString(", ")}"),
                interpretations = emptyList(),
                concepts = (concepts + conceptCatalog[2]).distinctBy { it.name },
                latex = "F_{$n} = ${seq.last()}",
                unicodeMath = "F($n) = ${seq.last()}",
                plotExpression = null
            )
        }

        // Log ambiguity: "log of 100" -> base 10 vs base e
        val logMatch = Regex("\\blog(?:arithm)?(?:\\s+of)?\\s+(-?\\d+(?:\\.\\d+)?)\\b", RegexOption.IGNORE_CASE).find(text)
        if (logMatch != null) {
            val v = logMatch.groupValues[1].toDouble()
            if (v > 0) {
                val l10 = log10(v)
                val lnV = ln(v)
                val l2 = ln(v) / ln(2.0)
                return MathAnalysisResult(
                    detected = true,
                    domain = "Algebra / Analysis",
                    exactResult = "log₁₀(${formatDouble(v)})=${formatDouble(l10)} | ln=${formatDouble(lnV)}",
                    numericalResult = formatDouble(l10),
                    steps = listOf("'log' varies by discipline (base 10, base e, or base 2)."),
                    interpretations = listOf(
                        MathInterpretation("Common log (base 10)", "log₁₀($v)", formatDouble(l10), listOf("10^${formatDouble(l10)} = $v")),
                        MathInterpretation("Natural log (base e)", "ln($v)", formatDouble(lnV), listOf("e^${formatDouble(lnV)} = $v")),
                        MathInterpretation("Binary log (base 2)", "log₂($v)", formatDouble(l2), listOf("2^${formatDouble(l2)} = $v"))
                    ),
                    concepts = concepts,
                    latex = "\\log($v)",
                    unicodeMath = "log($v)",
                    plotExpression = "ln(x)"
                )
            }
        }

        // Percentage / ratio / slope
        val pctMatch = Regex("(\\d+(?:\\.\\d+)?)\\s*%\\s+of\\s+(\\d+(?:\\.\\d+)?)", RegexOption.IGNORE_CASE).find(text)
        if (pctMatch != null) {
            val p = pctMatch.groupValues[1].toDouble()
            val total = pctMatch.groupValues[2].toDouble()
            val res = (p / 100.0) * total
            return MathAnalysisResult(
                detected = true,
                domain = "Ratios & Proportions",
                exactResult = formatDouble(res),
                numericalResult = formatDouble(res),
                steps = listOf("($p / 100) × $total = ${formatDouble(res)}"),
                interpretations = emptyList(),
                concepts = concepts,
                latex = "\\frac{$p}{100} \\times $total = ${formatDouble(res)}",
                unicodeMath = "($p ÷ 100) × $total = ${formatDouble(res)}",
                plotExpression = null
            )
        }

        return null
    }

    private fun analyzeStatistics(nums: List<Double>, concepts: List<MathConceptCard>): MathAnalysisResult {
        val n = nums.size
        val mean = nums.sum() / n
        val sorted = nums.sorted()
        val median = if (n % 2 == 1) sorted[n / 2] else (sorted[n / 2 - 1] + sorted[n / 2]) / 2.0
        val popVar = nums.sumOf { (it - mean) * (it - mean) } / n
        val sampVar = if (n > 1) nums.sumOf { (it - mean) * (it - mean) } / (n - 1) else 0.0
        return MathAnalysisResult(
            detected = true,
            domain = "Probability & Statistics",
            exactResult = "μ=${formatDouble(mean)}, σ=${formatDouble(sqrt(popVar))}",
            numericalResult = formatDouble(mean),
            steps = listOf(
                "n = $n, sorted = ${sorted.joinToString(", ") { formatDouble(it) }}",
                "Mean μ = ${formatDouble(mean)}, Median = ${formatDouble(median)}",
                "Population σ = ${formatDouble(sqrt(popVar))}, Sample s = ${formatDouble(sqrt(sampVar))}"
            ),
            interpretations = listOf(
                MathInterpretation("Population StdDev (÷ N)", "σ", formatDouble(sqrt(popVar)), listOf("Variance = ${formatDouble(popVar)}")),
                MathInterpretation("Sample StdDev (÷ N-1)", "s", formatDouble(sqrt(sampVar)), listOf("Bessel-corrected variance = ${formatDouble(sampVar)}"))
            ),
            concepts = (concepts + conceptCatalog[4]).distinctBy { it.name },
            latex = "\\mu = ${formatDouble(mean)},\\; \\sigma = ${formatDouble(sqrt(popVar))}",
            unicodeMath = "μ = ${formatDouble(mean)}, σ = ${formatDouble(sqrt(popVar))}",
            plotExpression = null
        )
    }

    private fun analyzeSequence(nums: List<Double>, concepts: List<MathConceptCard>): MathAnalysisResult {
        val diffs = nums.zipWithNext { a, b -> b - a }
        val isArithmetic = diffs.all { abs(it - diffs.first()) < 1e-6 }
        val ratios = if (nums.dropLast(1).all { abs(it) > 1e-9 }) nums.zipWithNext { a, b -> b / a } else emptyList()
        val isGeometric = ratios.isNotEmpty() && ratios.all { abs(it - ratios.first()) < 1e-6 }
        val isFibLike = nums.size >= 3 && (2 until nums.size).all { abs(nums[it] - (nums[it - 1] + nums[it - 2])) < 1e-6 }

        return when {
            isArithmetic -> {
                val d = diffs.first()
                val next = nums.last() + d
                MathAnalysisResult(
                    detected = true,
                    domain = "Sequences (Arithmetic)",
                    exactResult = "d = ${formatDouble(d)}, next = ${formatDouble(next)}",
                    numericalResult = formatDouble(next),
                    steps = listOf("Constant first difference d = ${formatDouble(d)}", "General term: aₙ = ${formatDouble(nums.first())} + (n-1)·${formatDouble(d)}"),
                    interpretations = emptyList(),
                    concepts = concepts,
                    latex = "a_n = ${formatDouble(nums.first())} + (n-1)(${formatDouble(d)})",
                    unicodeMath = "aₙ = ${formatDouble(nums.first())} + (n-1)·${formatDouble(d)}",
                    plotExpression = "${formatDouble(nums.first())} + (x-1)*(${formatDouble(d)})"
                )
            }
            isGeometric -> {
                val r = ratios.first()
                val next = nums.last() * r
                MathAnalysisResult(
                    detected = true,
                    domain = "Sequences (Geometric)",
                    exactResult = "r = ${formatDouble(r)}, next = ${formatDouble(next)}",
                    numericalResult = formatDouble(next),
                    steps = listOf("Constant ratio r = ${formatDouble(r)}", "General term: aₙ = ${formatDouble(nums.first())} · ${formatDouble(r)}^(n-1)"),
                    interpretations = emptyList(),
                    concepts = (concepts + conceptCatalog[3]).distinctBy { it.name },
                    latex = "a_n = ${formatDouble(nums.first())} \\cdot ${formatDouble(r)}^{n-1}",
                    unicodeMath = "aₙ = ${formatDouble(nums.first())} · ${formatDouble(r)}ⁿ⁻¹",
                    plotExpression = "${formatDouble(nums.first())}*${formatDouble(r)}^(x-1)"
                )
            }
            isFibLike -> {
                val next = nums.last() + nums[nums.size - 2]
                MathAnalysisResult(
                    detected = true,
                    domain = "Sequences (Linear Recurrence)",
                    exactResult = "Fibonacci-type: next = ${formatDouble(next)}",
                    numericalResult = formatDouble(next),
                    steps = listOf("Recurrence aₙ = aₙ₋₁ + aₙ₋₂ satisfied for all terms", "Ratio converges toward φ ≈ 1.618034"),
                    interpretations = emptyList(),
                    concepts = (concepts + conceptCatalog[2]).distinctBy { it.name },
                    latex = "a_n = a_{n-1} + a_{n-2}",
                    unicodeMath = "aₙ = aₙ₋₁ + aₙ₋₂",
                    plotExpression = null
                )
            }
            else -> {
                val diffs2 = diffs.zipWithNext { a, b -> b - a }
                val isQuadratic = diffs2.isNotEmpty() && diffs2.all { abs(it - diffs2.first()) < 1e-6 }
                val next = if (isQuadratic) nums.last() + diffs.last() + diffs2.first() else null
                MathAnalysisResult(
                    detected = true,
                    domain = "Sequence Analysis",
                    exactResult = if (next != null) "Quadratic (Δ²=${formatDouble(diffs2.first())}), next=${formatDouble(next)}" else "Δ¹: ${diffs.joinToString(", ") { formatDouble(it) }}",
                    numericalResult = next?.let { formatDouble(it) },
                    steps = listOf("First differences Δ¹: ${diffs.joinToString(", ") { formatDouble(it) }}", "Second differences Δ²: ${diffs2.joinToString(", ") { formatDouble(it) }}"),
                    interpretations = emptyList(),
                    concepts = concepts,
                    latex = "\\Delta^1 = [${diffs.joinToString(",") { formatDouble(it) }}]",
                    unicodeMath = "Δ¹ = [${diffs.joinToString(", ") { formatDouble(it) }}]",
                    plotExpression = null
                )
            }
        }
    }

    private fun convertUnits(value: Double, fromRaw: String, toRaw: String, concepts: List<MathConceptCard>): MathAnalysisResult {
        val from = fromRaw.lowercase().trim('°')
        val to = toRaw.lowercase().trim('°')
        val lengthToMeters = mapOf("m" to 1.0, "km" to 1000.0, "cm" to 0.01, "mm" to 0.001, "mi" to 1609.344, "ft" to 0.3048, "in" to 0.0254)
        val massToKg = mapOf("kg" to 1.0, "g" to 0.001, "mg" to 1e-6, "lb" to 0.45359237, "oz" to 0.0283495231)
        val timeToSec = mapOf("s" to 1.0, "sec" to 1.0, "ms" to 0.001, "min" to 60.0, "hr" to 3600.0, "h" to 3600.0, "day" to 86400.0)
        val dataToBytes = mapOf("b" to 1.0, "kb" to 1024.0, "mb" to 1048576.0, "gb" to 1073741824.0)

        fun convertLinear(table: Map<String, Double>, dim: String): MathAnalysisResult? {
            val f = table[from] ?: return null
            val t = table[to] ?: return null
            val res = value * f / t
            return MathAnalysisResult(
                detected = true,
                domain = "Dimensional Analysis ($dim)",
                exactResult = "${formatDouble(res)} $toRaw",
                numericalResult = formatDouble(res),
                steps = listOf("$value $fromRaw × ($f / $t) = ${formatDouble(res)} $toRaw", "Dimensional consistency verified [$dim → $dim]."),
                interpretations = emptyList(),
                concepts = (concepts + conceptCatalog[5]).distinctBy { it.name },
                latex = "$value\\,\\text{$fromRaw} = ${formatDouble(res)}\\,\\text{$toRaw}",
                unicodeMath = "$value $fromRaw = ${formatDouble(res)} $toRaw",
                plotExpression = null,
                verificationStatus = "Dimensionally Consistent"
            )
        }

        convertLinear(lengthToMeters, "Length [L]")?.let { return it }
        convertLinear(massToKg, "Mass [M]")?.let { return it }
        convertLinear(timeToSec, "Time [T]")?.let { return it }
        convertLinear(dataToBytes, "Information")?.let { return it }

        // Temperature
        if (from in setOf("c", "f", "k") && to in setOf("c", "f", "k")) {
            val celsius = when (from) {
                "c" -> value
                "f" -> (value - 32.0) * 5.0 / 9.0
                else -> value - 273.15
            }
            val out = when (to) {
                "c" -> celsius
                "f" -> celsius * 9.0 / 5.0 + 32.0
                else -> celsius + 273.15
            }
            return MathAnalysisResult(
                detected = true,
                domain = "Thermodynamic Temperature [Θ]",
                exactResult = "${formatDouble(out)} °${to.uppercase()}",
                numericalResult = formatDouble(out),
                steps = listOf("Converted via Celsius intermediate (${formatDouble(celsius)} °C)"),
                interpretations = emptyList(),
                concepts = (concepts + conceptCatalog[5]).distinctBy { it.name },
                latex = "${formatDouble(out)}^\\circ\\text{${to.uppercase()}}",
                unicodeMath = "${formatDouble(out)} °${to.uppercase()}",
                plotExpression = null,
                verificationStatus = "Dimensionally Consistent"
            )
        }

        return MathAnalysisResult(
            detected = true,
            domain = "Dimensional Consistency Check",
            exactResult = "Incompatible dimensions: [$fromRaw] vs [$toRaw]",
            numericalResult = null,
            steps = listOf("Cannot convert $fromRaw to $toRaw — base physical dimensions do not match."),
            interpretations = emptyList(),
            concepts = (concepts + conceptCatalog[5]).distinctBy { it.name },
            latex = "\\text{Incompatible: }[$fromRaw]\\neq[$toRaw]",
            unicodeMath = "Incompatible: [$fromRaw] ≠ [$toRaw]",
            plotExpression = null,
            verificationStatus = "Dimensional Mismatch"
        )
    }

    private fun analyzeMatrix(input: String, concepts: List<MathConceptCard>): MathAnalysisResult {
        val raw = input.substringAfter("[[").substringBefore("]]")
        val rows = raw.split("],[").map { row ->
            row.split(",").mapNotNull { it.trim().toDoubleOrNull() }
        }
        if (rows.isEmpty() || rows.any { it.size != rows[0].size }) {
            return MathAnalysisResult(false, "Linear Algebra", "Malformed matrix rows", null, emptyList(), emptyList(), concepts, input, input, null)
        }
        val r = rows.size
        val c = rows[0].size
        val det: Double? = when {
            r == 2 && c == 2 -> rows[0][0] * rows[1][1] - rows[0][1] * rows[1][0]
            r == 3 && c == 3 -> {
                val m = rows
                m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
                    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
                    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
            }
            else -> null
        }
        val transpose = (0 until c).map { j -> (0 until r).map { i -> rows[i][j] } }
        val trace = if (r == c) (0 until r).sumOf { rows[it][it] } else null
        return MathAnalysisResult(
            detected = true,
            domain = "Linear Algebra (${r}×${c} Matrix)",
            exactResult = buildString {
                if (det != null) append("det = ${formatDouble(det)}")
                if (trace != null) append("${if (isNotEmpty()) ", " else ""}tr = ${formatDouble(trace)}")
                if (isEmpty()) append("${r}×${c} matrix parsed")
            },
            numericalResult = det?.let { formatDouble(it) },
            steps = listOfNotNull(
                det?.let { "Determinant = ${formatDouble(it)} (${if (abs(it) < 1e-9) "singular" else "invertible"})" },
                trace?.let { "Trace = ${formatDouble(it)}" },
                "Transpose = [${transpose.joinToString(", ") { row -> "[${row.joinToString(",") { formatDouble(it) }}]" }}]"
            ),
            interpretations = emptyList(),
            concepts = concepts,
            latex = "\\det(A) = ${det?.let { formatDouble(it) } ?: "?"}",
            unicodeMath = "det(A) = ${det?.let { formatDouble(it) } ?: "?"}",
            plotExpression = null
        )
    }

    private fun analyzeBooleanLogic(expr: String, concepts: List<MathConceptCard>): MathAnalysisResult {
        val vars = Regex("\\b[A-Z]\\b").findAll(expr).map { it.value }.distinct().sorted().toList().ifEmpty { listOf("A", "B") }
        val rows = 1 shl vars.size.coerceAtMost(4)
        var trueCount = 0
        val tableLines = mutableListOf("${vars.joinToString(" | ")} || Out")
        for (mask in 0 until rows) {
            val env = vars.mapIndexed { idx, name -> name to (((mask shr (vars.size - 1 - idx)) and 1) == 1) }.toMap()
            val out = evalBoolean(expr, env)
            if (out) trueCount++
            tableLines += "${vars.joinToString(" | ") { if (env[it] == true) "T" else "F" }} || ${if (out) "T" else "F"}"
        }
        val status = when (trueCount) {
            rows -> "Tautology (always true)"
            0 -> "Contradiction (always false)"
            else -> "Contingent ($trueCount/$rows true)"
        }
        return MathAnalysisResult(
            detected = true,
            domain = "Boolean & Symbolic Logic",
            exactResult = status,
            numericalResult = null,
            steps = tableLines,
            interpretations = emptyList(),
            concepts = concepts,
            latex = expr,
            unicodeMath = expr.replace("&&", "∧").replace("||", "∨").replace("!", "¬").replace("->", "→"),
            plotExpression = null,
            verificationStatus = status
        )
    }

    private fun evalBoolean(expr: String, env: Map<String, Boolean>): Boolean {
        var s = expr
        for ((k, v) in env) {
            s = s.replace(Regex("\\b$k\\b"), if (v) "1" else "0")
        }
        s = s.replace("AND", "&&", true).replace("OR", "||", true).replace("NOT", "!", true).replace("->", "<=")
        val tokens = Regex("&&|\\|\\||<=|!|\\(|\\)|1|0").findAll(s).map { it.value }.toList()
        var pos = 0
        lateinit var parseImplies: () -> Boolean
        lateinit var parseNot: () -> Boolean
        lateinit var parseAnd: () -> Boolean
        lateinit var parseOr: () -> Boolean

        parseNot = {
            if (pos < tokens.size && tokens[pos] == "!") {
                pos++
                !parseNot()
            } else if (pos < tokens.size && tokens[pos] == "(") {
                pos++
                val v = parseImplies()
                if (pos < tokens.size && tokens[pos] == ")") pos++
                v
            } else if (pos < tokens.size) {
                tokens[pos++] == "1"
            } else false
        }
        parseAnd = {
            var left = parseNot()
            while (pos < tokens.size && tokens[pos] == "&&") {
                pos++
                val right = parseNot()
                left = left && right
            }
            left
        }
        parseOr = {
            var left = parseAnd()
            while (pos < tokens.size && tokens[pos] == "||") {
                pos++
                val right = parseAnd()
                left = left || right
            }
            left
        }
        parseImplies = {
            var left = parseOr()
            while (pos < tokens.size && tokens[pos] == "<=") {
                pos++
                val right = parseOr()
                left = !left || right
            }
            left
        }
        return parseImplies()
    }

    fun samplePlot(exprText: String, minX: Double = -6.0, maxX: Double = 6.0, samples: Int = 120): List<Pair<Double, Double>> {
        val ast = runCatching { parseExpr(exprText) }.getOrNull() ?: return emptyList()
        val vars = collectVars(ast)
        val varName = if ("x" in vars || vars.isEmpty()) "x" else vars.first()
        val out = mutableListOf<Pair<Double, Double>>()
        for (i in 0..samples) {
            val x = minX + (maxX - minX) * i / samples
            val y = runCatching { evalDouble(ast, mapOf(varName to x)) }.getOrNull()
            if (y != null && y.isFinite() && abs(y) < 1e4) {
                out += x to y
            }
        }
        return out
    }

    fun detectConcepts(text: String): List<MathConceptCard> {
        val lower = text.lowercase()
        val found = mutableListOf<MathConceptCard>()
        if (lower.contains("right triangle") || lower.contains("hypotenuse") || lower.contains("pythagor")) found += conceptCatalog[0]
        if (lower.contains("rate of change") || lower.contains("slope") || lower.contains("derivative") || lower.contains("d/dx")) found += conceptCatalog[1]
        if (lower.contains("golden ratio") || lower.contains("fibonacci") || lower.contains("phi") || lower.contains("1.618")) found += conceptCatalog[2]
        if (lower.contains("compound") || lower.contains("exponential") || lower.contains("doubling")) found += conceptCatalog[3]
        if (lower.contains("standard deviation") || lower.contains("variance") || lower.contains("z-score")) found += conceptCatalog[4]
        if (lower.contains("unit") || lower.contains("dimension") || Regex("\\d+\\s*(km|m|kg|lb|c|f)\\b").containsMatchIn(lower)) found += conceptCatalog[5]
        return found.distinctBy { it.name }
    }

    // ---- Recursive-descent AST parser & evaluator ----
    fun parseExpr(input: String): Expr {
        val tokens = tokenizeExpr(input)
        var pos = 0

        fun peek(): String? = tokens.getOrNull(pos)
        fun consume(): String = tokens[pos++]

        lateinit var parseAddSub: () -> Expr
        lateinit var parseMulDiv: () -> Expr
        lateinit var parsePow: () -> Expr
        lateinit var parseUnary: () -> Expr
        lateinit var parsePrimary: () -> Expr

        parsePrimary = {
            val t = peek() ?: throw IllegalArgumentException("Unexpected end of expression")
            when {
                t == "(" -> {
                    consume()
                    val inner = parseAddSub()
                    if (peek() == ")") consume()
                    inner
                }
                t.first().isDigit() || (t.first() == '.' && t.length > 1) -> {
                    consume()
                    val rat = if (!t.contains('.')) Rational(BigInteger(t), BigInteger.ONE) else null
                    Expr.Num(t.toDouble(), rat)
                }
                t.first().isLetter() -> {
                    consume()
                    val lower = t.lowercase()
                    when {
                        lower == "pi" || lower == "π" -> Expr.Num(PI)
                        lower == "e" -> Expr.Num(E)
                        lower == "phi" || lower == "φ" -> Expr.Num((1.0 + sqrt(5.0)) / 2.0)
                        lower == "tau" -> Expr.Num(2.0 * PI)
                        peek() == "(" -> {
                            consume()
                            val arg = parseAddSub()
                            if (peek() == ")") consume()
                            Expr.Call(lower, arg)
                        }
                        else -> Expr.Var(t)
                    }
                }
                else -> throw IllegalArgumentException("Unexpected token '$t'")
            }
        }

        parseUnary = {
            val t = peek()
            if (t == "-" || t == "+") {
                consume()
                Expr.Unary(t[0], parseUnary())
            } else {
                var base = parsePrimary()
                while (peek() == "!") {
                    consume()
                    base = Expr.Call("fact", base)
                }
                base
            }
        }

        parsePow = {
            val base = parseUnary()
            if (peek() == "^") {
                consume()
                Expr.Binary('^', base, parsePow())
            } else base
        }

        parseMulDiv = {
            var left = parsePow()
            while (true) {
                val t = peek()
                if (t == "*" || t == "/") {
                    consume()
                    left = Expr.Binary(t[0], left, parsePow())
                } else if (t != null && (t == "(" || t.first().isLetter())) {
                    // Implicit multiplication e.g. 2x or 3(x+1)
                    left = Expr.Binary('*', left, parsePow())
                } else break
            }
            left
        }

        parseAddSub = {
            var left = parseMulDiv()
            while (peek() == "+" || peek() == "-") {
                val op = consume()[0]
                left = Expr.Binary(op, left, parseMulDiv())
            }
            left
        }

        return parseAddSub()
    }

    private fun tokenizeExpr(input: String): List<String> {
        val clean = input.replace("×", "*").replace("÷", "/").replace("−", "-").replace("²", "^2").replace("³", "^3")
        val regex = Regex("\\d+(?:\\.\\d+)?|[a-zA-Zπφ]+|[+\\-*/^()!]")
        return regex.findAll(clean).map { it.value }.toList()
    }

    private fun collectVars(expr: Expr): Set<String> = when (expr) {
        is Expr.Num -> emptySet()
        is Expr.Var -> setOf(expr.name)
        is Expr.Unary -> collectVars(expr.inner)
        is Expr.Binary -> collectVars(expr.left) + collectVars(expr.right)
        is Expr.Call -> collectVars(expr.arg)
    }

    fun evalDouble(expr: Expr, env: Map<String, Double>): Double = when (expr) {
        is Expr.Num -> expr.value
        is Expr.Var -> env[expr.name] ?: throw IllegalArgumentException("Unbound variable '${expr.name}'")
        is Expr.Unary -> if (expr.op == '-') -evalDouble(expr.inner, env) else evalDouble(expr.inner, env)
        is Expr.Binary -> {
            val l = evalDouble(expr.left, env)
            val r = evalDouble(expr.right, env)
            when (expr.op) {
                '+' -> l + r
                '-' -> l - r
                '*' -> l * r
                '/' -> l / r
                '^' -> l.pow(r)
                else -> 0.0
            }
        }
        is Expr.Call -> {
            val a = evalDouble(expr.arg, env)
            when (expr.fn) {
                "sin" -> sin(a)
                "cos" -> cos(a)
                "tan" -> tan(a)
                "asin" -> asin(a)
                "acos" -> acos(a)
                "atan" -> atan(a)
                "sqrt" -> sqrt(a)
                "abs" -> abs(a)
                "ln" -> ln(a)
                "log" -> log10(a)
                "exp" -> exp(a)
                "floor" -> floor(a)
                "ceil" -> ceil(a)
                "fact" -> factorial(a.toInt().coerceIn(0, 20)).toDouble()
                else -> throw IllegalArgumentException("Unknown function '${expr.fn}'")
            }
        }
    }

    private fun evalRational(expr: Expr): Rational? = when (expr) {
        is Expr.Num -> expr.rational
        is Expr.Unary -> evalRational(expr.inner)?.let { if (expr.op == '-') Rational(it.num.negate(), it.den) else it }
        is Expr.Binary -> {
            val l = evalRational(expr.left) ?: return null
            val r = evalRational(expr.right) ?: return null
            when (expr.op) {
                '+' -> l + r
                '-' -> l - r
                '*' -> l * r
                '/' -> if (r.num == BigInteger.ZERO) null else l / r
                '^' -> if (r.den == BigInteger.ONE && r.num >= BigInteger.ZERO && r.num <= BigInteger.valueOf(12)) {
                    val expInt = r.num.toInt()
                    Rational(l.num.pow(expInt), l.den.pow(expInt)).normalized()
                } else null
                else -> null
            }
        }
        else -> null
    }

    private fun differentiate(expr: Expr, v: String): Expr = when (expr) {
        is Expr.Num -> Expr.Num(0.0, Rational(BigInteger.ZERO, BigInteger.ONE))
        is Expr.Var -> if (expr.name == v) Expr.Num(1.0, Rational(BigInteger.ONE, BigInteger.ONE)) else Expr.Num(0.0)
        is Expr.Unary -> Expr.Unary(expr.op, differentiate(expr.inner, v))
        is Expr.Binary -> when (expr.op) {
            '+', '-' -> Expr.Binary(expr.op, differentiate(expr.left, v), differentiate(expr.right, v))
            '*' -> Expr.Binary(
                '+',
                Expr.Binary('*', differentiate(expr.left, v), expr.right),
                Expr.Binary('*', expr.left, differentiate(expr.right, v))
            )
            '/' -> Expr.Binary(
                '/',
                Expr.Binary(
                    '-',
                    Expr.Binary('*', differentiate(expr.left, v), expr.right),
                    Expr.Binary('*', expr.left, differentiate(expr.right, v))
                ),
                Expr.Binary('^', expr.right, Expr.Num(2.0))
            )
            '^' -> if (expr.right is Expr.Num) {
                val n = expr.right.value
                Expr.Binary(
                    '*',
                    Expr.Binary('*', Expr.Num(n), Expr.Binary('^', expr.left, Expr.Num(n - 1.0))),
                    differentiate(expr.left, v)
                )
            } else Expr.Num(0.0)
            else -> Expr.Num(0.0)
        }
        is Expr.Call -> {
            val du = differentiate(expr.arg, v)
            val outer = when (expr.fn) {
                "sin" -> Expr.Call("cos", expr.arg)
                "cos" -> Expr.Unary('-', Expr.Call("sin", expr.arg))
                "exp" -> Expr.Call("exp", expr.arg)
                "ln" -> Expr.Binary('/', Expr.Num(1.0), expr.arg)
                "sqrt" -> Expr.Binary('/', Expr.Num(0.5), Expr.Call("sqrt", expr.arg))
                else -> Expr.Num(1.0)
            }
            Expr.Binary('*', outer, du)
        }
    }

    private fun simplify(expr: Expr): Expr = when (expr) {
        is Expr.Unary -> {
            val s = simplify(expr.inner)
            if (expr.op == '-' && s is Expr.Num) Expr.Num(-s.value) else Expr.Unary(expr.op, s)
        }
        is Expr.Binary -> {
            val l = simplify(expr.left)
            val r = simplify(expr.right)
            when {
                l is Expr.Num && r is Expr.Num -> when (expr.op) {
                    '+' -> Expr.Num(l.value + r.value)
                    '-' -> Expr.Num(l.value - r.value)
                    '*' -> Expr.Num(l.value * r.value)
                    '/' -> if (r.value != 0.0) Expr.Num(l.value / r.value) else Expr.Binary('/', l, r)
                    '^' -> Expr.Num(l.value.pow(r.value))
                    else -> Expr.Binary(expr.op, l, r)
                }
                expr.op == '+' && l is Expr.Num && l.value == 0.0 -> r
                expr.op == '+' && r is Expr.Num && r.value == 0.0 -> l
                expr.op == '-' && r is Expr.Num && r.value == 0.0 -> l
                expr.op == '*' && ((l is Expr.Num && l.value == 0.0) || (r is Expr.Num && r.value == 0.0)) -> Expr.Num(0.0)
                expr.op == '*' && l is Expr.Num && l.value == 1.0 -> r
                expr.op == '*' && r is Expr.Num && r.value == 1.0 -> l
                expr.op == '^' && r is Expr.Num && r.value == 1.0 -> l
                expr.op == '^' && r is Expr.Num && r.value == 0.0 -> Expr.Num(1.0)
                else -> Expr.Binary(expr.op, l, r)
            }
        }
        is Expr.Call -> Expr.Call(expr.fn, simplify(expr.arg))
        else -> expr
    }

    private fun formatAst(expr: Expr): String = when (expr) {
        is Expr.Num -> formatDouble(expr.value)
        is Expr.Var -> expr.name
        is Expr.Unary -> "${expr.op}${formatAst(expr.inner)}"
        is Expr.Binary -> {
            val ls = formatAst(expr.left)
            val rs = formatAst(expr.right)
            when (expr.op) {
                '*' -> "$ls·$rs"
                '^' -> "$ls^$rs"
                else -> "$ls ${expr.op} $rs"
            }
        }
        is Expr.Call -> "${expr.fn}(${formatAst(expr.arg)})"
    }

    fun toLatex(s: String): String = s
        .replace("*", " \\cdot ")
        .replace("·", " \\cdot ")
        .replace("sqrt(", "\\sqrt{")
        .replace("pi", "\\pi")
        .replace("phi", "\\varphi")

    fun toUnicodeMath(s: String): String = s
        .replace("pi", "π")
        .replace("phi", "φ")
        .replace("sqrt", "√")
        .replace("*", "×")
        .replace("^2", "²")
        .replace("^3", "³")
        .replace(">=", "≥")
        .replace("<=", "≤")
        .replace("!=", "≠")

    private fun factorial(n: Int): Long {
        var res = 1L
        for (i in 2..n) res *= i
        return res
    }

    fun formatDouble(v: Double): String {
        if (!v.isFinite()) return v.toString()
        val rounded = round(v)
        return if (abs(v - rounded) < 1e-9) rounded.toLong().toString()
        else String.format(java.util.Locale.US, "%.6f", v).trimEnd('0').trimEnd('.')
    }

    private fun emptyResult() = MathAnalysisResult(false, "", "", null, emptyList(), emptyList(), emptyList(), "", "", null)
}
