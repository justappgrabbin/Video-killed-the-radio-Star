package prism.bridge

import com.example.engine.visual.*
import com.example.engine.linguistic.LinguisticEngine
import com.example.engine.pattern.PatternEngine
import com.squareup.moshi.Moshi
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory

data class Input(val prompt: String, val context: String? = null, val recipe: String? = null)
class Prism {
    private val visual = ProceduralVisualEngine()
    private val linguistic = LinguisticEngine()
    private val pattern = PatternEngine()
    private val moshi = Moshi.Builder().addLast(KotlinJsonAdapterFactory()).build()
    private val input = moshi.adapter(Input::class.java)
    private val any = moshi.adapter(Any::class.java)
    fun error(message: String) = any.toJson(mapOf("error" to message))
    @Synchronized fun execute(path: String, body: String): String {
        val req = requireNotNull(input.fromJson(body))
        require(req.prompt.length <= 1500 && (req.context?.length ?: 0) <= 3000 && (req.recipe?.length ?: 0) <= 12000) { "Input too long" }
        val result = when (path) {
            "/analyze" -> {
                val l = linguistic.analyze(req.prompt, emptyList(), emptyList())
                val p = pattern.analyze(req.prompt, req.context)
                mapOf("language" to l.detectedLanguage, "confidence" to l.languageConfidence, "predictions" to l.predictions.take(6).map { it.word }, "grammar" to l.grammarSuggestions.map { it.reason }, "patterns" to p.patterns.map { mapOf("title" to it.title, "category" to it.category.name, "status" to it.evidentiaryStatus, "confidence" to it.confidence) }, "hash" to p.structuralHash)
            }
            "/visual" -> {
                val r = if (req.recipe != null) requireNotNull(visual.fromRecipeJson(req.recipe)) { "Invalid recipe" } else visual.parsePromptToParams(req.prompt)
                require(r.count in 1..300 && r.depth in 1..9 && r.scale.isFinite() && r.scale in 0.1f..3f && r.angleDeg.isFinite() && r.rotX.isFinite() && r.rotY.isFinite() && r.expression.length <= 200 && r.prompt.length <= 1500) { "Recipe outside prototype limits" }
                val scene = visual.generate(r)
                val svg = visual.toSvg(scene).replaceFirst(Regex("""<rect width="100%" height="100%" fill="[^"]*"/>"""), "")
                mapOf("recipe" to visual.toRecipeJson(r), "svg" to svg, "explanation" to scene.explanation, "kind" to r.kind.name)
            }
            else -> error("Unknown operation")
        }
        return any.toJson(result)
    }
}
