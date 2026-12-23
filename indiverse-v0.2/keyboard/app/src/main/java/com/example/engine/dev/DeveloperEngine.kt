package com.example.engine.dev

import com.squareup.moshi.Moshi
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import kotlin.math.*

enum class DevLanguage(val label: String) {
    JAVASCRIPT("JavaScript"),
    PYTHON("Python (Subset)"),
    KOTLIN("Kotlin"),
    JSON("JSON"),
    REGEX("Regex"),
    SQL("SQL"),
    GIT("Git / Shell")
}

data class CodeTokenSpan(
    val text: String,
    val kind: String // "keyword", "string", "number", "comment", "operator", "plain"
)

data class DevAnalysisResult(
    val language: DevLanguage,
    val syntaxValid: Boolean,
    val diagnostics: List<String>,
    val detectedAlgorithms: List<String>,
    val completions: List<String>,
    val highlightedTokens: List<CodeTokenSpan>
)

data class ExecutionResult(
    val success: Boolean,
    val stdout: String,
    val returnValue: String,
    val error: String?,
    val elapsedMs: Long
)

class DeveloperEngine {

    private val keywords = setOf(
        "fun", "val", "var", "if", "else", "for", "while", "return", "when", "class", "data",
        "let", "const", "function", "true", "false", "null", "def", "import", "from", "in",
        "select", "where", "join", "group", "order", "by", "async", "await", "try", "catch"
    )

    val snippets = listOf(
        "Binary Search" to "function binarySearch(arr, target) {\n  let l = 0, r = arr.length - 1;\n  while (l <= r) {\n    let m = Math.floor((l + r) / 2);\n    if (arr[m] == target) return m;\n    if (arr[m] < target) l = m + 1; else r = m - 1;\n  }\n  return -1;\n}\nconsole.log(binarySearch([2,5,8,12,16,23], 16));",
        "Fibonacci DP" to "function fib(n) {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i = i + 1) {\n    let t = a + b; a = b; b = t;\n  }\n  return a;\n}\nconsole.log(fib(10));",
        "JSON Sample" to "{\"app\":\"Prism Keys\",\"offline\":true,\"engines\":[\"math\",\"etymo\",\"visual\"]}",
        "Git Workflow" to "git status && git add -A && git commit -m \"feat: update\"",
        "Regex Email" to "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}"
    )

    fun detectLanguage(code: String): DevLanguage {
        val t = code.trim()
        return when {
            (t.startsWith("{") || t.startsWith("[")) -> DevLanguage.JSON
            t.startsWith("git ") -> DevLanguage.GIT
            Regex("\\b(SELECT|INSERT|UPDATE|CREATE TABLE)\\b", RegexOption.IGNORE_CASE).containsMatchIn(t) -> DevLanguage.SQL
            Regex("\\b(fun |val |data class|println\\()").containsMatchIn(t) -> DevLanguage.KOTLIN
            Regex("\\b(def |elif |print\\(|range\\()").containsMatchIn(t) -> DevLanguage.PYTHON
            Regex("\\b(function |const |let |console\\.log|=>)").containsMatchIn(t) -> DevLanguage.JAVASCRIPT
            t.startsWith("^") || t.contains("\\d") || t.contains("[a-z") -> DevLanguage.REGEX
            else -> DevLanguage.JAVASCRIPT
        }
    }

    fun analyzeCode(code: String): DevAnalysisResult {
        val lang = detectLanguage(code)
        val diagnostics = mutableListOf<String>()
        var valid = true

        if (lang == DevLanguage.JSON) {
            runCatching {
                val moshi = Moshi.Builder().addLast(KotlinJsonAdapterFactory()).build()
                val parsed = moshi.adapter(Any::class.java).fromJson(code)
                if (parsed == null) error("Empty JSON")
            }.onFailure {
                valid = false
                diagnostics += "JSON error: ${it.message}"
            }
        } else {
            val balanceErr = checkDelimiters(code)
            if (balanceErr != null) {
                valid = false
                diagnostics += balanceErr
            }
        }

        val algos = recognizeAlgorithms(code)
        val tokens = highlight(code)
        val lastWord = Regex("[a-zA-Z_]+$").find(code)?.value.orEmpty()
        val completions = suggestCompletions(lastWord, lang)

        return DevAnalysisResult(lang, valid, diagnostics, algos, completions, tokens)
    }

    fun highlight(code: String): List<CodeTokenSpan> {
        val regex = Regex("//[^\\n]*|#[^\\n]*|\"(?:\\\\.|[^\"])*\"|'(?:\\\\.|[^'])*'|\\b\\d+(?:\\.\\d+)?\\b|\\b[a-zA-Z_][a-zA-Z0-9_]*\\b|[+\\-*/=<>!&|{}()\\[\\];,.]+|\\s+|.")
        return regex.findAll(code).map { m ->
            val t = m.value
            val kind = when {
                t.startsWith("//") || t.startsWith("#") -> "comment"
                t.startsWith("\"") || t.startsWith("'") -> "string"
                t.firstOrNull()?.isDigit() == true -> "number"
                t in keywords -> "keyword"
                t.firstOrNull() in setOf('+', '-', '*', '/', '=', '<', '>', '!', '&', '|') -> "operator"
                else -> "plain"
            }
            CodeTokenSpan(t, kind)
        }.toList()
    }

    fun formatJson(raw: String, minify: Boolean = false): Result<String> = runCatching {
        val moshi = Moshi.Builder().addLast(KotlinJsonAdapterFactory()).build()
        val rawAdapter = moshi.adapter(Any::class.java)
        val parsed = rawAdapter.fromJson(raw.trim()) ?: error("Invalid JSON")
        if (minify) rawAdapter.toJson(parsed) else rawAdapter.indent("  ").toJson(parsed)
    }

    fun testRegex(pattern: String, sample: String): List<String> = runCatching {
        Regex(pattern).findAll(sample).map { m ->
            "Match [${m.range.first}..${m.range.last}]: '${m.value}'"
        }.toList()
    }.getOrElse { listOf("Invalid regex: ${it.message}") }

    fun inspectUnicode(text: String): String {
        if (text.isEmpty()) return ""
        return text.take(16).map { ch ->
            val cp = ch.code
            val hex = cp.toString(16).uppercase().padStart(4, '0')
            val utf8 = ch.toString().toByteArray(Charsets.UTF_8).joinToString(" ") { "%02X".format(it) }
            "'$ch' U+$hex (dec=$cp, UTF-8=[$utf8])"
        }.joinToString("\n")
    }

    fun convertMathToCode(expr: String, target: DevLanguage): String {
        val clean = expr.replace("π", "pi").replace("²", "^2")
        return when (target) {
            DevLanguage.PYTHON -> "import math\ndef f(x):\n    return ${clean.replace("^", "**").replace("sin(", "math.sin(").replace("cos(", "math.cos(").replace("sqrt(", "math.sqrt(").replace("pi", "math.pi")}"
            DevLanguage.KOTLIN -> "import kotlin.math.*\nfun f(x: Double): Double = ${clean.replace(Regex("(\\w+)\\^(\\w+)"), "($1).pow($2)").replace("pi", "PI")}"
            else -> "function f(x) {\n  return ${clean.replace(Regex("(\\w+)\\^(\\w+)"), "Math.pow($1, $2)").replace("sin(", "Math.sin(").replace("cos(", "Math.cos(").replace("sqrt(", "Math.sqrt(").replace("pi", "Math.PI")};\n}"
        }
    }

    fun autoCompletePair(ch: Char): String? = when (ch) {
        '(' -> "()"
        '[' -> "[]"
        '{' -> "{}"
        '"' -> "\"\""
        '\'' -> "''"
        else -> null
    }

    // ---- Pure-Kotlin Sandboxed JavaScript Interpreter ----
    fun executeSandboxedJs(code: String): ExecutionResult {
        val t0 = System.currentTimeMillis()
        val stdout = StringBuilder()
        return try {
            val interp = JsSandboxInterpreter(stdout)
            val result = interp.evalProgram(code)
            ExecutionResult(
                success = true,
                stdout = stdout.toString().trimEnd(),
                returnValue = interp.stringify(result),
                error = null,
                elapsedMs = System.currentTimeMillis() - t0
            )
        } catch (e: Exception) {
            ExecutionResult(
                success = false,
                stdout = stdout.toString().trimEnd(),
                returnValue = "",
                error = e.message ?: "Execution error",
                elapsedMs = System.currentTimeMillis() - t0
            )
        }
    }

    private fun recognizeAlgorithms(code: String): List<String> {
        val out = mutableListOf<String>()
        val lower = code.lowercase()
        if (lower.contains("l <= r") && (lower.contains("/ 2") || lower.contains(">> 1"))) {
            out += "Binary Search pattern · O(log n) time, O(1) space"
        }
        val forCount = Regex("\\b(for|while)\\b").findAll(lower).count()
        if (forCount >= 2 && Regex("\\b(for|while)\\b[\\s\\S]{0,120}\\b(for|while)\\b").containsMatchIn(lower)) {
            out += "Nested iteration pattern · potentially O(n²) time"
        }
        if (Regex("function\\s+(\\w+)[\\s\\S]*\\b\\1\\(").containsMatchIn(code) || Regex("fun\\s+(\\w+)[\\s\\S]*\\b\\1\\(").containsMatchIn(code)) {
            out += "Direct recursion detected"
        }
        if (lower.contains("math.pow") || lower.contains("dp[") || lower.contains("memo")) {
            out += "Memoization / Dynamic Programming structure"
        }
        return out
    }

    private fun suggestCompletions(prefix: String, lang: DevLanguage): List<String> {
        val pool = when (lang) {
            DevLanguage.PYTHON -> listOf("def ", "return ", "for i in range(", "print(", "import math", "lambda ", "len(")
            DevLanguage.KOTLIN -> listOf("fun ", "val ", "var ", "when (", "println(", "listOf(", "mapOf(")
            else -> listOf("function ", "const ", "let ", "return ", "console.log(", "Math.sqrt(", "Math.floor(", "JSON.stringify(")
        }
        return if (prefix.isEmpty()) pool.take(5) else pool.filter { it.startsWith(prefix, ignoreCase = true) }.take(5)
    }

    private fun checkDelimiters(code: String): String? {
        val stack = ArrayDeque<Char>()
        val pairs = mapOf(')' to '(', ']' to '[', '}' to '{')
        var inStr: Char? = null
        for (c in code) {
            if (inStr != null) {
                if (c == inStr) inStr = null
                continue
            }
            if (c == '"' || c == '\'') {
                inStr = c
                continue
            }
            if (c in listOf('(', '[', '{')) stack.addLast(c)
            else if (c in pairs.keys) {
                if (stack.isEmpty() || stack.removeLast() != pairs[c]) return "Unmatched closing '$c'"
            }
        }
        if (inStr != null) return "Unclosed string literal ($inStr)"
        if (stack.isNotEmpty()) return "Unclosed '${stack.last()}'"
        return null
    }
}

private class JsSandboxInterpreter(private val stdout: StringBuilder) {
    private var stepBudget = 25000

    private class ReturnSignal(val value: Any?) : RuntimeException(null, null, false, false)

    private class Env(val parent: Env? = null) {
        val vars = HashMap<String, Any?>()
        fun get(name: String): Any? = if (vars.containsKey(name)) vars[name] else parent?.get(name)
        fun set(name: String, value: Any?) {
            if (vars.containsKey(name) || parent == null) vars[name] = value else parent.assignIfExists(name, value)
        }
        private fun assignIfExists(name: String, value: Any?): Boolean {
            return if (vars.containsKey(name)) { vars[name] = value; true }
            else if (parent?.assignIfExists(name, value) == true) true
            else { vars[name] = value; false }
        }
        fun declare(name: String, value: Any?) { vars[name] = value }
    }

    private data class JsFn(val params: List<String>, val bodyTokens: List<String>, val closure: Env)

    private fun tick() {
        if (--stepBudget <= 0) error("Execution step budget exceeded (25,000 ops sandbox limit)")
    }

    fun evalProgram(src: String): Any? {
        val tokens = tokenize(src)
        val rootEnv = createRootEnv()
        return execBlock(tokens, 0, tokens.size, rootEnv)
    }

    private fun createRootEnv(): Env {
        val env = Env()
        env.declare("Math", "BUILTIN_MATH")
        env.declare("console", "BUILTIN_CONSOLE")
        env.declare("JSON", "BUILTIN_JSON")
        return env
    }

    private fun tokenize(src: String): List<String> {
        val regex = Regex("//[^\\n]*|\"(?:\\\\.|[^\"])*\"|'(?:\\\\.|[^'])*'|==|!=|<=|>=|&&|\\|\\||\\d+(?:\\.\\d+)?|[a-zA-Z_][a-zA-Z0-9_]*|[+\\-*/%<>=!(){}\\[\\];,.]")
        return regex.findAll(src).map { it.value }.filter { !it.startsWith("//") }.toList()
    }

    private fun execBlock(tokens: List<String>, start: Int, end: Int, env: Env): Any? {
        var i = start
        var lastVal: Any? = null
        while (i < end) {
            tick()
            val t = tokens[i]
            when (t) {
                ";" -> i++
                "let", "const", "var" -> {
                    i++
                    while (i < end) {
                        val name = tokens[i++]
                        var valInit: Any? = null
                        if (i < end && tokens[i] == "=") {
                            i++
                            val nextEnd = findStmtOrCommaEnd(tokens, i, end)
                            valInit = evalExpr(tokens, i, nextEnd, env)
                            i = nextEnd
                        }
                        env.declare(name, valInit)
                        if (i < end && tokens[i] == ",") i++ else break
                    }
                    if (i < end && tokens[i] == ";") i++
                }
                "function" -> {
                    val name = tokens[i + 1]
                    var p = i + 3
                    val params = mutableListOf<String>()
                    while (p < end && tokens[p] != ")") {
                        if (tokens[p] != ",") params += tokens[p]
                        p++
                    }
                    val bodyStart = p + 2 // skip ) {
                    val bodyEnd = findMatchingBrace(tokens, bodyStart - 1)
                    env.declare(name, JsFn(params, tokens.subList(bodyStart, bodyEnd), env))
                    i = bodyEnd + 1
                }
                "return" -> {
                    val stmtEnd = findStmtEnd(tokens, i + 1, end)
                    val v = if (stmtEnd > i + 1) evalExpr(tokens, i + 1, stmtEnd, env) else null
                    throw ReturnSignal(v)
                }
                "if" -> {
                    val condStart = i + 2
                    val condEnd = findMatchingParen(tokens, i + 1)
                    val cond = toBool(evalExpr(tokens, condStart, condEnd, env))
                    val (thenRange, nextIdx) = readStmtOrBlock(tokens, condEnd + 1, end)
                    var after = nextIdx
                    var elseRange: IntRange? = null
                    if (after < end && tokens[after] == "else") {
                        val (er, afterElse) = readStmtOrBlock(tokens, after + 1, end)
                        elseRange = er
                        after = afterElse
                    }
                    if (cond) lastVal = execBlock(tokens, thenRange.first, thenRange.last + 1, Env(env))
                    else if (elseRange != null) lastVal = execBlock(tokens, elseRange.first, elseRange.last + 1, Env(env))
                    i = after
                }
                "while" -> {
                    val condStart = i + 2
                    val condEnd = findMatchingParen(tokens, i + 1)
                    val (bodyRange, after) = readStmtOrBlock(tokens, condEnd + 1, end)
                    while (toBool(evalExpr(tokens, condStart, condEnd, env))) {
                        tick()
                        lastVal = execBlock(tokens, bodyRange.first, bodyRange.last + 1, Env(env))
                    }
                    i = after
                }
                "for" -> {
                    val parenEnd = findMatchingParen(tokens, i + 1)
                    val inner = tokens.subList(i + 2, parenEnd)
                    val semi1 = inner.indexOf(";")
                    val semi2 = inner.indexOfLast { it == ";" }
                    val forEnv = Env(env)
                    if (semi1 > 0) execBlock(inner, 0, semi1 + 1, forEnv)
                    val condTokens = if (semi2 > semi1) inner.subList(semi1 + 1, semi2) else emptyList()
                    val stepTokens = if (semi2 + 1 < inner.size) inner.subList(semi2 + 1, inner.size) else emptyList()
                    val (bodyRange, after) = readStmtOrBlock(tokens, parenEnd + 1, end)
                    while (condTokens.isEmpty() || toBool(evalExpr(condTokens, 0, condTokens.size, forEnv))) {
                        tick()
                        lastVal = execBlock(tokens, bodyRange.first, bodyRange.last + 1, Env(forEnv))
                        if (stepTokens.isNotEmpty()) evalExpr(stepTokens, 0, stepTokens.size, forEnv)
                    }
                    i = after
                }
                else -> {
                    val stmtEnd = findStmtEnd(tokens, i, end)
                    lastVal = evalExpr(tokens, i, stmtEnd, env)
                    i = if (stmtEnd < end && tokens[stmtEnd] == ";") stmtEnd + 1 else stmtEnd
                }
            }
        }
        return lastVal
    }

    private fun evalExpr(tokens: List<String>, start: Int, end: Int, env: Env): Any? {
        if (start >= end) return null
        var pos = start

        fun peek(): String? = if (pos < end) tokens[pos] else null
        fun consume(): String = tokens[pos++]

        lateinit var parseAssign: () -> Any?
        lateinit var parseOr: () -> Any?
        lateinit var parseAnd: () -> Any?
        lateinit var parseEq: () -> Any?
        lateinit var parseRel: () -> Any?
        lateinit var parseAdd: () -> Any?
        lateinit var parseMul: () -> Any?
        lateinit var parseUnary: () -> Any?
        lateinit var parsePostfix: () -> Any?

        fun parsePrimary(): Any? {
            val t = peek() ?: return null
            return when {
                t == "(" -> {
                    consume()
                    val v = parseAssign()
                    if (peek() == ")") consume()
                    v
                }
                t == "[" -> {
                    consume()
                    val list = mutableListOf<Any?>()
                    while (peek() != null && peek() != "]") {
                        list += parseAssign()
                        if (peek() == ",") consume()
                    }
                    if (peek() == "]") consume()
                    list
                }
                t == "{" -> {
                    consume()
                    val map = linkedMapOf<String, Any?>()
                    while (peek() != null && peek() != "}") {
                        val k = consume().trim('"', '\'')
                        if (peek() == ":") consume()
                        val v = parseAssign()
                        map[k] = v
                        if (peek() == ",") consume()
                    }
                    if (peek() == "}") consume()
                    map
                }
                t.startsWith("\"") || t.startsWith("'") -> consume().drop(1).dropLast(1)
                t == "true" -> { consume(); true }
                t == "false" -> { consume(); false }
                t == "null" -> { consume(); null }
                t.first().isDigit() -> consume().toDouble()
                else -> {
                    consume()
                    env.get(t)
                }
            }
        }

        parsePostfix = {
            var base: Any?
            if (peek() != null && peek()!!.first().isLetter() && pos + 1 < end && tokens[pos + 1] == "=") {
                val varName = consume()
                consume()
                val rhs = parseAssign()
                env.set(varName, rhs)
                base = rhs
            } else {
                base = parsePrimary()
            }
            while (peek() == "." || peek() == "(" || peek() == "[") {
                tick()
                when (peek()) {
                    "." -> {
                        consume()
                        val prop = consume()
                        if (peek() == "(") {
                            consume()
                            val args = mutableListOf<Any?>()
                            while (peek() != null && peek() != ")") {
                                args += parseAssign()
                                if (peek() == ",") consume()
                            }
                            if (peek() == ")") consume()
                            base = invokeMemberMethod(base, prop, args)
                        } else {
                            base = readMemberProperty(base, prop)
                        }
                    }
                    "[" -> {
                        consume()
                        val idx = evalExpr(tokens, pos, findMatchingBracket(tokens, pos - 1), env)
                        pos = findMatchingBracket(tokens, pos - 1) + 1
                        if (peek() == "=") {
                            consume()
                            val rhs = parseAssign()
                            if (base is MutableList<*> && idx is Number) {
                                @Suppress("UNCHECKED_CAST")
                                (base as MutableList<Any?>)[idx.toInt()] = rhs
                            } else if (base is MutableMap<*, *>) {
                                @Suppress("UNCHECKED_CAST")
                                (base as MutableMap<String, Any?>)[idx.toString()] = rhs
                            }
                            base = rhs
                        } else {
                            base = when {
                                base is List<*> && idx is Number -> base.getOrNull(idx.toInt())
                                base is Map<*, *> -> base[idx.toString()]
                                base is String && idx is Number -> base.getOrNull(idx.toInt())?.toString()
                                else -> null
                            }
                        }
                    }
                    "(" -> {
                        consume()
                        val args = mutableListOf<Any?>()
                        while (peek() != null && peek() != ")") {
                            args += parseAssign()
                            if (peek() == ",") consume()
                        }
                        if (peek() == ")") consume()
                        base = invokeFn(base, args)
                    }
                }
            }
            base
        }

        parseUnary = {
            if (peek() == "-") { consume(); -toNum(parseUnary()) }
            else if (peek() == "!") { consume(); !toBool(parseUnary()) }
            else parsePostfix()
        }

        parseMul = {
            var v = parseUnary()
            while (peek() in listOf("*", "/", "%")) {
                val op = consume()
                val r = parseUnary()
                v = when (op) {
                    "*" -> toNum(v) * toNum(r)
                    "/" -> toNum(v) / toNum(r)
                    else -> toNum(v) % toNum(r)
                }
            }
            v
        }

        parseAdd = {
            var v = parseMul()
            while (peek() == "+" || peek() == "-") {
                val op = consume()
                val r = parseMul()
                v = if (op == "+") {
                    if (v is String || r is String) "${stringify(v)}${stringify(r)}" else toNum(v) + toNum(r)
                } else toNum(v) - toNum(r)
            }
            v
        }

        parseRel = {
            var v = parseAdd()
            while (peek() in listOf("<", ">", "<=", ">=")) {
                val op = consume()
                val r = parseAdd()
                v = when (op) {
                    "<" -> toNum(v) < toNum(r)
                    ">" -> toNum(v) > toNum(r)
                    "<=" -> toNum(v) <= toNum(r)
                    else -> toNum(v) >= toNum(r)
                }
            }
            v
        }

        parseEq = {
            var v = parseRel()
            while (peek() == "==" || peek() == "!=") {
                val op = consume()
                val r = parseRel()
                v = if (op == "==") stringify(v) == stringify(r) else stringify(v) != stringify(r)
            }
            v
        }

        parseAnd = {
            var v = parseEq()
            while (peek() == "&&") { consume(); v = toBool(v) && toBool(parseEq()) }
            v
        }

        parseOr = {
            var v = parseAnd()
            while (peek() == "||") { consume(); v = toBool(v) || toBool(parseAnd()) }
            v
        }

        parseAssign = { parseOr() }
        return parseAssign()
    }

    private fun invokeFn(fnObj: Any?, args: List<Any?>): Any? {
        val fn = fnObj as? JsFn ?: return null
        val callEnv = Env(fn.closure)
        fn.params.forEachIndexed { idx, p -> callEnv.declare(p, args.getOrNull(idx)) }
        return try {
            execBlock(fn.bodyTokens, 0, fn.bodyTokens.size, callEnv)
        } catch (ret: ReturnSignal) {
            ret.value
        }
    }

    private fun invokeMemberMethod(target: Any?, method: String, args: List<Any?>): Any? {
        if (target == "BUILTIN_CONSOLE" && method == "log") {
            stdout.appendLine(args.joinToString(" ") { stringify(it) })
            return null
        }
        if (target == "BUILTIN_MATH") {
            val a = toNum(args.getOrNull(0))
            val b = toNum(args.getOrNull(1))
            return when (method) {
                "floor" -> floor(a)
                "ceil" -> ceil(a)
                "round" -> round(a)
                "sqrt" -> sqrt(a)
                "abs" -> abs(a)
                "sin" -> sin(a)
                "cos" -> cos(a)
                "pow" -> a.pow(b)
                "max" -> max(a, b)
                "min" -> min(a, b)
                else -> 0.0
            }
        }
        if (target == "BUILTIN_JSON" && method == "stringify") return stringify(args.firstOrNull())
        if (target is MutableList<*>) {
            @Suppress("UNCHECKED_CAST")
            val list = target as MutableList<Any?>
            return when (method) {
                "push" -> { list.addAll(args); list.size.toDouble() }
                "pop" -> if (list.isNotEmpty()) list.removeAt(list.lastIndex) else null
                "join" -> list.joinToString(args.firstOrNull()?.toString() ?: ",") { stringify(it) }
                else -> null
            }
        }
        if (target is String) {
            return when (method) {
                "toUpperCase" -> target.uppercase()
                "toLowerCase" -> target.lowercase()
                "split" -> target.split(args.firstOrNull()?.toString() ?: "").toMutableList()
                else -> null
            }
        }
        return null
    }

    private fun readMemberProperty(target: Any?, prop: String): Any? = when {
        target == "BUILTIN_MATH" && prop == "PI" -> PI
        target == "BUILTIN_MATH" && prop == "E" -> E
        target is List<*> && prop == "length" -> target.size.toDouble()
        target is String && prop == "length" -> target.length.toDouble()
        target is Map<*, *> -> target[prop]
        else -> null
    }

    private fun findStmtEnd(tokens: List<String>, start: Int, end: Int): Int {
        var depth = 0
        var i = start
        while (i < end) {
            when (tokens[i]) {
                "(", "[", "{" -> depth++
                ")", "]", "}" -> if (depth == 0) return i else depth--
                ";" -> if (depth == 0) return i
            }
            i++
        }
        return end
    }

    private fun findStmtOrCommaEnd(tokens: List<String>, start: Int, end: Int): Int {
        var depth = 0
        var i = start
        while (i < end) {
            when (tokens[i]) {
                "(", "[", "{" -> depth++
                ")", "]", "}" -> if (depth == 0) return i else depth--
                ";", "," -> if (depth == 0) return i
            }
            i++
        }
        return end
    }

    private fun findMatchingParen(tokens: List<String>, openIdx: Int): Int {
        var d = 0
        for (i in openIdx until tokens.size) {
            if (tokens[i] == "(") d++ else if (tokens[i] == ")") { d--; if (d == 0) return i }
        }
        return tokens.size - 1
    }

    private fun findMatchingBracket(tokens: List<String>, openIdx: Int): Int {
        var d = 0
        for (i in openIdx until tokens.size) {
            if (tokens[i] == "[") d++ else if (tokens[i] == "]") { d--; if (d == 0) return i }
        }
        return tokens.size - 1
    }

    private fun findMatchingBrace(tokens: List<String>, openIdx: Int): Int {
        var d = 0
        for (i in openIdx until tokens.size) {
            if (tokens[i] == "{") d++ else if (tokens[i] == "}") { d--; if (d == 0) return i }
        }
        return tokens.size - 1
    }

    private fun readStmtOrBlock(tokens: List<String>, start: Int, end: Int): Pair<IntRange, Int> {
        return if (start < end && tokens[start] == "{") {
            val close = findMatchingBrace(tokens, start)
            (start + 1 until close) to (close + 1)
        } else {
            val sEnd = findStmtEnd(tokens, start, end)
            (start until sEnd) to (if (sEnd < end && tokens[sEnd] == ";") sEnd + 1 else sEnd)
        }
    }

    private fun toNum(v: Any?): Double = when (v) {
        is Number -> v.toDouble()
        is Boolean -> if (v) 1.0 else 0.0
        is String -> v.toDoubleOrNull() ?: 0.0
        else -> 0.0
    }

    private fun toBool(v: Any?): Boolean = when (v) {
        null -> false
        is Boolean -> v
        is Number -> v.toDouble() != 0.0
        is String -> v.isNotEmpty()
        else -> true
    }

    fun stringify(v: Any?): String = when (v) {
        null -> "null"
        is Double -> {
            val r = round(v)
            if (abs(v - r) < 1e-9) r.toLong().toString() else v.toString()
        }
        is List<*> -> "[${v.joinToString(",") { stringify(it) }}]"
        is Map<*, *> -> "{${v.entries.joinToString(",") { "\"${it.key}\":${stringify(it.value)}" }}}"
        else -> v.toString()
    }
}
