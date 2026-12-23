package com.example.engine.automation

import com.example.data.KnowledgeDocumentEntity
import com.example.data.TextMacroEntity
import com.example.engine.dev.DeveloperEngine
import com.example.engine.math.MathEngine
import com.example.engine.receipts.ReceiptsEngine
import com.example.engine.rephrase.RephraseStyle
import com.example.engine.rephrase.RephrasingEngine
import com.squareup.moshi.Moshi
import com.squareup.moshi.Types
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class MacroStepType(val label: String) {
    INSERT_TEXT("Insert Text"),
    MATH_EVAL("Evaluate Math"),
    REPHRASE("Rephrase Style"),
    RECEIPTS_VERIFY("Verify & Cite"),
    JS_EXEC("Run Local JS"),
    CLIPBOARD_TRANSFORM("Transform Case"),
    CONDITIONAL_CONTAINS("If Input Contains"),
    OPEN_URL("Launch URL (Confirm)")
}

data class MacroStep(
    val type: MacroStepType,
    val value: String,
    val condition: String = ""
)

data class MacroExecutionOutcome(
    val macroName: String,
    val success: Boolean,
    val outputText: String,
    val actionUrlToLaunch: String? = null,
    val logs: List<String>,
    val requiresUserConfirmation: Boolean = false
)

class AutomationEngine(
    private val mathEngine: MathEngine = MathEngine(),
    private val rephrasingEngine: RephrasingEngine = RephrasingEngine(),
    private val receiptsEngine: ReceiptsEngine = ReceiptsEngine(),
    private val developerEngine: DeveloperEngine = DeveloperEngine()
) {

    private val moshi = Moshi.Builder().addLast(KotlinJsonAdapterFactory()).build()
    private val stepsAdapter = moshi.adapter<List<MacroStep>>(
        Types.newParameterizedType(List::class.java, MacroStep::class.java)
    )

    fun parseSteps(stepsJson: String): List<MacroStep> = runCatching {
        stepsAdapter.fromJson(stepsJson).orEmpty()
    }.getOrDefault(emptyList())

    fun serializeSteps(steps: List<MacroStep>): String = stepsAdapter.toJson(steps)

    suspend fun executeMacro(
        macro: TextMacroEntity,
        inputText: String,
        clipboardText: String,
        documents: List<KnowledgeDocumentEntity>,
        confirmed: Boolean
    ): MacroExecutionOutcome {
        val steps = parseSteps(macro.stepsJson)
        if (macro.requiresConfirmation && !confirmed) {
            return MacroExecutionOutcome(
                macroName = macro.name,
                success = false,
                outputText = "",
                logs = listOf("Confirmation required before executing '${macro.name}'."),
                requiresUserConfirmation = true
            )
        }

        val logs = mutableListOf<String>()
        var current = inputText
        var lastResult = ""
        var lastCitation = ""
        var outputBuilder = StringBuilder()
        var pendingUrl: String? = null

        val dateStr = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val timeStr = SimpleDateFormat("HH:mm", Locale.US).format(Date())

        fun substituteVars(template: String): String = template
            .replace("{{DATE}}", dateStr)
            .replace("{{TIME}}", timeStr)
            .replace("{{INPUT}}", current)
            .replace("{{CLIPBOARD}}", clipboardText)
            .replace("{{RESULT}}", lastResult)
            .replace("{{CITATION}}", lastCitation)

        for ((idx, step) in steps.withIndex()) {
            if (step.condition.isNotBlank() && !current.contains(step.condition, ignoreCase = true)) {
                logs += "Step ${idx + 1} (${step.type.label}) skipped: condition '${step.condition}' not met."
                continue
            }
            when (step.type) {
                MacroStepType.INSERT_TEXT -> {
                    val txt = substituteVars(step.value)
                    outputBuilder.append(txt)
                    logs += "Step ${idx + 1}: Appended ${txt.length} chars."
                }
                MacroStepType.MATH_EVAL -> {
                    val expr = substituteVars(step.value).ifBlank { current }
                    val res = mathEngine.analyze(expr)
                    lastResult = res.exactResult
                    current = res.exactResult
                    if (steps.none { it.type == MacroStepType.INSERT_TEXT }) {
                        outputBuilder.append(res.exactResult)
                    }
                    logs += "Step ${idx + 1}: Math evaluated '$expr' -> '${res.exactResult}'."
                }
                MacroStepType.REPHRASE -> {
                    val style = RephraseStyle.entries.firstOrNull { it.name.equals(step.value, true) || it.label.equals(step.value, true) }
                        ?: RephraseStyle.PROFESSIONAL
                    val rephrased = rephrasingEngine.rephrase(current.ifBlank { clipboardText }, style)
                    lastResult = rephrased.text
                    current = rephrased.text
                    outputBuilder = StringBuilder(rephrased.text)
                    logs += "Step ${idx + 1}: Rephrased as ${style.label}."
                }
                MacroStepType.RECEIPTS_VERIFY -> {
                    val query = substituteVars(step.value).ifBlank { current }
                    val inv = receiptsEngine.investigateClaim(query, documents, emptyList(), emptyList(), false)
                    lastCitation = if (inv.evidence.isNotEmpty()) {
                        receiptsEngine.formatNumberedCitation(1, inv.evidence.first())
                    } else {
                        "[Insufficient local evidence]"
                    }
                    lastResult = inv.overallStatus.label
                    if (steps.none { it.type == MacroStepType.INSERT_TEXT }) {
                        outputBuilder.append("$query $lastCitation")
                    }
                    logs += "Step ${idx + 1}: Receipts status = ${inv.overallStatus.label}."
                }
                MacroStepType.JS_EXEC -> {
                    val code = substituteVars(step.value)
                    val res = developerEngine.executeSandboxedJs(code)
                    lastResult = res.stdout.ifBlank { res.returnValue }
                    if (steps.none { it.type == MacroStepType.INSERT_TEXT }) {
                        outputBuilder.append(lastResult)
                    }
                    logs += if (res.success) "Step ${idx + 1}: JS executed in ${res.elapsedMs}ms." else "Step ${idx + 1}: JS error: ${res.error}"
                }
                MacroStepType.CLIPBOARD_TRANSFORM -> {
                    val transformed = when (step.value.lowercase()) {
                        "upper" -> current.uppercase()
                        "lower" -> current.lowercase()
                        "trim" -> current.trim()
                        else -> current
                    }
                    current = transformed
                    outputBuilder = StringBuilder(transformed)
                    logs += "Step ${idx + 1}: Transformed text (${step.value})."
                }
                MacroStepType.CONDITIONAL_CONTAINS -> {
                    logs += "Step ${idx + 1}: Evaluated condition '${step.value}'."
                }
                MacroStepType.OPEN_URL -> {
                    pendingUrl = substituteVars(step.value)
                    logs += "Step ${idx + 1}: Prepared external URL action ($pendingUrl)."
                }
            }
        }

        return MacroExecutionOutcome(
            macroName = macro.name,
            success = true,
            outputText = outputBuilder.toString(),
            actionUrlToLaunch = pendingUrl,
            logs = logs
        )
    }
}
