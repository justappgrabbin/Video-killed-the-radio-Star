package com.example.engine.visual

import com.example.data.DiscoveryEdgeEntity
import com.example.data.DiscoveryNodeEntity
import com.example.engine.etymology.EtymologyEngine
import com.example.engine.math.MathEngine
import com.squareup.moshi.Moshi
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import kotlin.math.*
import kotlin.random.Random

enum class VisualGeneratorKind(val label: String, val category: String) {
    PHYLLOTAXIS("Phyllotaxis Spiral", "Fractals & Symmetry"),
    LSYSTEM_TREE("L-System Fractal Tree", "Fractals & Fractals"),
    KOCH_SNOWFLAKE("Koch Fractal Snowflake", "Fractals & Recursive"),
    SIERPINSKI("Sierpinski Triangle", "Fractals & Recursive"),
    MANDELBROT("Mandelbrot Set Field", "Fractals & Recursive"),
    TESSELLATION_HEX("Hexagonal Tessellation", "Tessellations & Symmetry"),
    RADIAL_SYMMETRY("Kaleidoscope Symmetry", "Tessellations & Symmetry"),
    GEOMETRIC_CONSTRUCT("Geometric Construction", "Geometric Constructions"),
    MATH_PLOT("Mathematical Function Plot", "Math Plots & Graphs"),
    FLOWCHART("Flowchart / Diagram", "Flowcharts & Diagrams"),
    MORPHOLOGY_TREE("Linguistic Morphology Tree", "Linguistic Trees"),
    KNOWLEDGE_GRAPH("Knowledge Discovery Graph", "Knowledge Graphs"),
    LOGO_GLYPH("Parametric Emblem / Glyph", "Logos & Glyphs"),
    CELLULAR_AUTOMATON("Cellular Automaton (Rule 30/90/110)", "Procedural Textures"),
    NOISE_VORONOI("Procedural Noise & Voronoi", "Procedural Textures"),
    CHARACTER_SCENE("Procedural Bot & Environment", "Characters & Environments"),
    MESH_3D("Parametric 3D Model", "Parametric 3D Models"),
    DATA_CHART("Data Visualization Chart", "Data Visualization"),
    PARTICLE_ORBIT("Particle System Orbit", "Procedural Animation"),
    FREEHAND_SKETCH("Freehand Canvas", "Freehand Drawing")
}

data class Vec2(val x: Float, val y: Float)
data class Vec3(val x: Float, val y: Float, val z: Float)

sealed class VisualPrimitive {
    abstract val id: String
    abstract val colorHex: String
    abstract val strokeWidth: Float
    abstract val opacity: Float

    data class Line(
        override val id: String,
        val start: Vec2,
        val end: Vec2,
        override val colorHex: String = "#9D6BFF",
        override val strokeWidth: Float = 2f,
        override val opacity: Float = 1f,
        val arrow: Boolean = false
    ) : VisualPrimitive()

    data class Circle(
        override val id: String,
        val center: Vec2,
        val radius: Float,
        val filled: Boolean = true,
        override val colorHex: String = "#5CE1E6",
        override val strokeWidth: Float = 2f,
        override val opacity: Float = 1f
    ) : VisualPrimitive()

    data class Rect(
        override val id: String,
        val topLeft: Vec2,
        val width: Float,
        val height: Float,
        val cornerRadius: Float = 6f,
        val filled: Boolean = false,
        override val colorHex: String = "#C996B8",
        override val strokeWidth: Float = 2f,
        override val opacity: Float = 1f
    ) : VisualPrimitive()

    data class Polyline(
        override val id: String,
        val points: List<Vec2>,
        val closed: Boolean = false,
        val filled: Boolean = false,
        override val colorHex: String = "#9D6BFF",
        override val strokeWidth: Float = 2f,
        override val opacity: Float = 1f
    ) : VisualPrimitive()

    data class TextLabel(
        override val id: String,
        val position: Vec2,
        val text: String,
        val fontSize: Float = 12f,
        override val colorHex: String = "#F3EFFA",
        override val strokeWidth: Float = 1f,
        override val opacity: Float = 1f
    ) : VisualPrimitive()
}

data class VisualLayer(
    val id: String,
    val name: String,
    val visible: Boolean = true,
    val primitives: List<VisualPrimitive> = emptyList()
)

data class Mesh3DData(
    val vertices: List<Vec3>,
    val edges: List<Pair<Int, Int>>,
    val faces: List<List<Int>>
)

data class VisualRecipeParams(
    val kind: VisualGeneratorKind = VisualGeneratorKind.PHYLLOTAXIS,
    val prompt: String = "draw golden spiral phyllotaxis 120 nodes",
    val seed: Long = 42L,
    val count: Int = 120,
    val depth: Int = 6,
    val angleDeg: Float = 28f,
    val ruleNumber: Int = 30,
    val scale: Float = 1.0f,
    val rotX: Float = 0.45f,
    val rotY: Float = 0.65f,
    val palette: String = "ultraviolet",
    val expression: String = "sin(x) * cos(0.5*x)",
    val meshShape: String = "icosahedron"
)

data class VisualScene(
    val width: Float = 400f,
    val height: Float = 260f,
    val backgroundHex: String = "#120F1B",
    val params: VisualRecipeParams,
    val layers: List<VisualLayer>,
    val mesh3D: Mesh3DData? = null,
    val explanation: String = ""
)

class ProceduralVisualEngine(
    private val mathEngine: MathEngine = MathEngine(),
    private val etymologyEngine: EtymologyEngine = EtymologyEngine()
) {

    fun parsePromptToParams(prompt: String, current: VisualRecipeParams = VisualRecipeParams()): VisualRecipeParams {
        val lower = prompt.lowercase().trim()
        val nums = Regex("-?\\d+(?:\\.\\d+)?").findAll(lower).mapNotNull { it.value.toDoubleOrNull() }.toList()
        val firstInt = nums.firstOrNull()?.toInt()

        val kind = when {
            lower.contains("mandelbrot") -> VisualGeneratorKind.MANDELBROT
            lower.contains("sierpinski") -> VisualGeneratorKind.SIERPINSKI
            lower.contains("koch") || lower.contains("snowflake") -> VisualGeneratorKind.KOCH_SNOWFLAKE
            lower.contains("tree") || lower.contains("l-system") || lower.contains("fern") -> VisualGeneratorKind.LSYSTEM_TREE
            lower.contains("phyllotaxis") || lower.contains("golden spiral") || lower.contains("sunflower") -> VisualGeneratorKind.PHYLLOTAXIS
            lower.contains("hex") || lower.contains("tessellat") || lower.contains("honeycomb") -> VisualGeneratorKind.TESSELLATION_HEX
            lower.contains("kaleidoscope") || lower.contains("rosette") || lower.contains("symmetry") -> VisualGeneratorKind.RADIAL_SYMMETRY
            lower.contains("triangle") || lower.contains("compass") || lower.contains("construct") || lower.contains("polygon") -> VisualGeneratorKind.GEOMETRIC_CONSTRUCT
            lower.contains("plot") || lower.contains("sin(") || lower.contains("cos(") || lower.contains("x^") -> VisualGeneratorKind.MATH_PLOT
            lower.contains("->") || lower.contains("flowchart") || lower.contains("diagram") -> VisualGeneratorKind.FLOWCHART
            lower.contains("etymology") || lower.contains("morpheme") || lower.contains("morph") -> VisualGeneratorKind.MORPHOLOGY_TREE
            lower.contains("knowledge") || lower.contains("graph") -> VisualGeneratorKind.KNOWLEDGE_GRAPH
            lower.contains("logo") || lower.contains("icon") || lower.contains("glyph") || lower.contains("emblem") -> VisualGeneratorKind.LOGO_GLYPH
            lower.contains("rule ") || lower.contains("automaton") || lower.contains("cellular") -> VisualGeneratorKind.CELLULAR_AUTOMATON
            lower.contains("noise") || lower.contains("voronoi") || lower.contains("terrain") || lower.contains("texture") -> VisualGeneratorKind.NOISE_VORONOI
            lower.contains("character") || lower.contains("robot") || lower.contains("bot") || lower.contains("environment") -> VisualGeneratorKind.CHARACTER_SCENE
            lower.contains("3d") || lower.contains("icosahedron") || lower.contains("torus") || lower.contains("cube") || lower.contains("mobius") -> VisualGeneratorKind.MESH_3D
            lower.contains("chart") || lower.contains("bar") || lower.contains("data") -> VisualGeneratorKind.DATA_CHART
            lower.contains("particle") || lower.contains("orbit") -> VisualGeneratorKind.PARTICLE_ORBIT
            else -> current.kind
        }

        val meshShape = when {
            lower.contains("torus") -> "torus"
            lower.contains("cube") -> "cube"
            lower.contains("mobius") -> "mobius"
            else -> if (kind == VisualGeneratorKind.MESH_3D) "icosahedron" else current.meshShape
        }

        val expr = if (kind == VisualGeneratorKind.MATH_PLOT) {
            prompt.substringAfter("plot", "").trim().ifEmpty { current.expression }
        } else current.expression

        val ruleNo = if (kind == VisualGeneratorKind.CELLULAR_AUTOMATON && firstInt != null) {
            firstInt.coerceIn(0, 255)
        } else current.ruleNumber

        val palette = when {
            lower.contains("cyan") -> "cyan"
            lower.contains("mauve") -> "mauve"
            lower.contains("emerald") || lower.contains("mint") -> "emerald"
            lower.contains("amber") || lower.contains("gold") -> "amber"
            else -> current.palette
        }

        return current.copy(
            kind = kind,
            prompt = prompt,
            count = firstInt?.coerceIn(8, 300) ?: current.count,
            depth = if (kind == VisualGeneratorKind.LSYSTEM_TREE && firstInt != null) firstInt.coerceIn(2, 9) else current.depth,
            ruleNumber = ruleNo,
            meshShape = meshShape,
            expression = expr,
            palette = palette
        )
    }

    fun generate(
        params: VisualRecipeParams,
        timeT: Float = 0f,
        freehandStrokes: List<VisualPrimitive.Polyline> = emptyList(),
        graphNodes: List<DiscoveryNodeEntity> = emptyList(),
        graphEdges: List<DiscoveryEdgeEntity> = emptyList()
    ): VisualScene {
        val colors = paletteColors(params.palette)
        val w = 400f
        val h = 260f
        val cx = w / 2f
        val cy = h / 2f
        val rng = Random(params.seed)

        var mesh3D: Mesh3DData? = null
        val genPrimitives = mutableListOf<VisualPrimitive>()
        var explanation = ""

        when (params.kind) {
            VisualGeneratorKind.PHYLLOTAXIS -> {
                val n = params.count.coerceIn(20, 260)
                val goldenAngle = Math.toRadians(137.507764 + timeT * 8.0)
                val cScale = 8.5f * params.scale
                for (i in 0 until n) {
                    val r = cScale * sqrt(i.toDouble()).toFloat() * 0.85f
                    val theta = i * goldenAngle
                    val x = cx + r * cos(theta).toFloat()
                    val y = cy + r * sin(theta).toFloat()
                    val rad = (2.2f + 2.8f * (i.toFloat() / n)) * params.scale
                    genPrimitives += VisualPrimitive.Circle(
                        id = "phy_$i",
                        center = Vec2(x, y),
                        radius = rad,
                        filled = true,
                        colorHex = colors[i % colors.size],
                        opacity = 0.88f
                    )
                }
                explanation = "Phyllotaxis spiral: r=c√n, θ=n·137.508° ($n nodes)"
            }

            VisualGeneratorKind.LSYSTEM_TREE -> {
                val maxD = params.depth.coerceIn(2, 8)
                val baseAngle = Math.toRadians(params.angleDeg.toDouble() + sin(timeT * 2.0 * PI) * 5.0)
                var idCounter = 0
                fun branch(x: Float, y: Float, len: Float, angle: Double, d: Int) {
                    if (d <= 0 || len < 2f) return
                    val nx = x + (cos(angle) * len).toFloat()
                    val ny = y + (sin(angle) * len).toFloat()
                    genPrimitives += VisualPrimitive.Line(
                        id = "br_${idCounter++}",
                        start = Vec2(x, y),
                        end = Vec2(nx, ny),
                        colorHex = colors[(maxD - d) % colors.size],
                        strokeWidth = (d * 0.7f).coerceAtLeast(1f)
                    )
                    branch(nx, ny, len * 0.72f, angle - baseAngle, d - 1)
                    branch(nx, ny, len * 0.72f, angle + baseAngle, d - 1)
                }
                branch(cx, h - 18f, 62f * params.scale, -PI / 2.0, maxD)
                explanation = "L-System binary tree (depth=$maxD, angle=${params.angleDeg.toInt()}°)"
            }

            VisualGeneratorKind.KOCH_SNOWFLAKE -> {
                val iters = params.depth.coerceIn(1, 4)
                val r = 95f * params.scale
                val rot = timeT * 2f * PI.toFloat() * 0.25f
                var pts = (0..2).map { k ->
                    val a = rot + k * 2f * PI.toFloat() / 3f - PI.toFloat() / 2f
                    Vec2(cx + r * cos(a), cy + r * sin(a))
                }
                repeat(iters) {
                    val next = mutableListOf<Vec2>()
                    for (i in pts.indices) {
                        val a = pts[i]
                        val b = pts[(i + 1) % pts.size]
                        val dx = b.x - a.x
                        val dy = b.y - a.y
                        val p1 = Vec2(a.x + dx / 3f, a.y + dy / 3f)
                        val p3 = Vec2(a.x + 2f * dx / 3f, a.y + 2f * dy / 3f)
                        val p2 = Vec2(
                            (p1.x + p3.x) * 0.5f - (p3.y - p1.y) * sqrt(3f) / 2f,
                            (p1.y + p3.y) * 0.5f + (p3.x - p1.x) * sqrt(3f) / 2f
                        )
                        next += listOf(a, p1, p2, p3)
                    }
                    pts = next
                }
                genPrimitives += VisualPrimitive.Polyline("koch_0", pts, closed = true, colorHex = colors[0], strokeWidth = 2f)
                explanation = "Koch snowflake fractal ($iters recursive subdivisions, ${pts.size} vertices)"
            }

            VisualGeneratorKind.SIERPINSKI -> {
                val dMax = params.depth.coerceIn(2, 6)
                var idC = 0
                fun drawTri(a: Vec2, b: Vec2, c: Vec2, d: Int) {
                    if (d <= 0) {
                        genPrimitives += VisualPrimitive.Polyline("st_${idC++}", listOf(a, b, c), closed = true, filled = true, colorHex = colors[idC % colors.size], opacity = 0.85f)
                        return
                    }
                    val ab = Vec2((a.x + b.x) / 2f, (a.y + b.y) / 2f)
                    val bc = Vec2((b.x + c.x) / 2f, (b.y + c.y) / 2f)
                    val ca = Vec2((c.x + a.x) / 2f, (c.y + a.y) / 2f)
                    drawTri(a, ab, ca, d - 1)
                    drawTri(ab, b, bc, d - 1)
                    drawTri(ca, bc, c, d - 1)
                }
                val r = 105f * params.scale
                drawTri(Vec2(cx, cy - r), Vec2(cx - r * 0.9f, cy + r * 0.78f), Vec2(cx + r * 0.9f, cy + r * 0.78f), dMax)
                explanation = "Sierpinski gasket (Hausdorff dimension ≈ 1.585, depth=$dMax)"
            }

            VisualGeneratorKind.MANDELBROT -> {
                val cols = 38
                val rows = 24
                val cellW = w / cols
                val cellH = h / rows
                val zoom = 1.0 + timeT * 0.6
                for (r in 0 until rows) {
                    for (c in 0 until cols) {
                        val cr = (c - cols * 0.65) / (cols * 0.35 * zoom)
                        val ci = (r - rows * 0.5) / (rows * 0.45 * zoom)
                        var zr = 0.0
                        var zi = 0.0
                        var iter = 0
                        while (zr * zr + zi * zi <= 4.0 && iter < 24) {
                            val nr = zr * zr - zi * zi + cr
                            zi = 2.0 * zr * zi + ci
                            zr = nr
                            iter++
                        }
                        if (iter < 24) {
                            genPrimitives += VisualPrimitive.Rect(
                                id = "mb_${r}_$c",
                                topLeft = Vec2(c * cellW, r * cellH),
                                width = cellW + 0.5f,
                                height = cellH + 0.5f,
                                cornerRadius = 1f,
                                filled = true,
                                colorHex = colors[iter % colors.size],
                                opacity = (iter / 24f).coerceIn(0.2f, 0.95f)
                            )
                        }
                    }
                }
                explanation = "Mandelbrot escape-time set zₙ₊₁ = zₙ² + c"
            }

            VisualGeneratorKind.TESSELLATION_HEX -> {
                val r = 24f * params.scale
                val dx = r * 1.5f
                val dy = r * sqrt(3f)
                var idC = 0
                for (col in 0..11) {
                    for (row in 0..7) {
                        val hx = 22f + col * dx
                        val hy = 22f + row * dy + (if (col % 2 == 1) dy / 2f else 0f)
                        if (hx > w - 10 || hy > h - 10) continue
                        val pts = (0..5).map { k ->
                            val a = Math.toRadians(60.0 * k + timeT * 30.0)
                            Vec2(hx + (r * 0.92f) * cos(a).toFloat(), hy + (r * 0.92f) * sin(a).toFloat())
                        }
                        genPrimitives += VisualPrimitive.Polyline("hex_${idC++}", pts, closed = true, colorHex = colors[(col + row) % colors.size], strokeWidth = 1.6f)
                    }
                }
                explanation = "Periodic hexagonal Euclidean tessellation ({6,3})"
            }

            VisualGeneratorKind.RADIAL_SYMMETRY -> {
                val folds = (params.count % 12).coerceAtLeast(6)
                val arms = 5
                for (f in 0 until folds) {
                    val baseAngle = f * 2.0 * PI / folds + timeT * 0.8
                    val pts = (0..arms).map { k ->
                        val rad = 18f + k * 18f * params.scale
                        val wobble = sin(k * 1.3 + timeT * 4.0) * 0.25
                        Vec2(cx + rad * cos(baseAngle + wobble).toFloat(), cy + rad * sin(baseAngle + wobble).toFloat())
                    }
                    genPrimitives += VisualPrimitive.Polyline("sym_$f", pts, closed = false, colorHex = colors[f % colors.size], strokeWidth = 2.2f)
                }
                explanation = "Dihedral D_$folds rotational kaleidoscope symmetry"
            }

            VisualGeneratorKind.GEOMETRIC_CONSTRUCT -> {
                val sides = (params.count % 9).coerceAtLeast(5)
                val r = 88f * params.scale
                val pts = (0 until sides).map { k ->
                    val a = k * 2.0 * PI / sides - PI / 2.0 + timeT * 0.5
                    Vec2(cx + r * cos(a).toFloat(), cy + r * sin(a).toFloat())
                }
                genPrimitives += VisualPrimitive.Circle("gc_circ", Vec2(cx, cy), r, filled = false, colorHex = colors[1], strokeWidth = 1.5f)
                genPrimitives += VisualPrimitive.Polyline("gc_poly", pts, closed = true, colorHex = colors[0], strokeWidth = 2.2f)
                for (i in pts.indices) {
                    for (j in i + 2 until pts.size) {
                        if (i == 0 && j == pts.lastIndex) continue
                        genPrimitives += VisualPrimitive.Line("gc_d_${i}_$j", pts[i], pts[j], colorHex = colors[2], strokeWidth = 1f, opacity = 0.5f)
                    }
                }
                explanation = "Circumscribed regular $sides-gon with complete chordal diagonals"
            }

            VisualGeneratorKind.MATH_PLOT -> {
                // Axes
                genPrimitives += VisualPrimitive.Line("ax_x", Vec2(16f, cy), Vec2(w - 16f, cy), colorHex = "#7D748F", strokeWidth = 1f)
                genPrimitives += VisualPrimitive.Line("ax_y", Vec2(cx, 16f), Vec2(cx, h - 16f), colorHex = "#7D748F", strokeWidth = 1f)
                val pts = mathEngine.samplePlot(params.expression, -6.0, 6.0, 120)
                if (pts.isNotEmpty()) {
                    val minY = pts.minOf { it.second }.coerceAtMost(-1.0)
                    val maxY = pts.maxOf { it.second }.coerceAtLeast(1.0)
                    val spanY = (maxY - minY).coerceAtLeast(1e-3)
                    val mapped = pts.map { (x, y) ->
                        val px = 20f + ((x + 6.0) / 12.0).toFloat() * (w - 40f)
                        val py = (h - 22f) - ((y - minY) / spanY).toFloat() * (h - 44f)
                        Vec2(px, py)
                    }
                    genPrimitives += VisualPrimitive.Polyline("plot_0", mapped, colorHex = colors[0], strokeWidth = 2.6f)
                    genPrimitives += VisualPrimitive.TextLabel("plot_lbl", Vec2(22f, 24f), "y = ${params.expression}", 11f, colors[1])
                }
                explanation = "Sampled plot of y = ${params.expression} over [-6, 6]"
            }

            VisualGeneratorKind.FLOWCHART -> {
                val labels = params.prompt
                    .replace("flowchart", "", true)
                    .split("->")
                    .map { it.trim() }
                    .filter { it.isNotEmpty() }
                    .ifEmpty { listOf("Input", "Analyze", "Verify", "Emit") }
                    .take(5)
                val boxW = ((w - 40f) / labels.size) - 14f
                val boxH = 44f
                labels.forEachIndexed { idx, lbl ->
                    val x = 20f + idx * (boxW + 16f)
                    val y = cy - boxH / 2f
                    genPrimitives += VisualPrimitive.Rect("fc_box_$idx", Vec2(x, y), boxW, boxH, cornerRadius = 8f, filled = true, colorHex = "#211C2D", opacity = 0.95f)
                    genPrimitives += VisualPrimitive.Rect("fc_brd_$idx", Vec2(x, y), boxW, boxH, cornerRadius = 8f, filled = false, colorHex = colors[idx % colors.size], strokeWidth = 2f)
                    genPrimitives += VisualPrimitive.TextLabel("fc_txt_$idx", Vec2(x + 8f, cy + 4f), lbl.take(11), 10f, "#F3EFFA")
                    if (idx < labels.lastIndex) {
                        genPrimitives += VisualPrimitive.Line("fc_arr_$idx", Vec2(x + boxW, cy), Vec2(x + boxW + 16f, cy), colorHex = colors[1], strokeWidth = 2f, arrow = true)
                    }
                }
                explanation = "Directed process flowchart (${labels.size} stages)"
            }

            VisualGeneratorKind.MORPHOLOGY_TREE -> {
                val targetWord = params.prompt.split(" ").lastOrNull { it.length >= 3 } ?: "algorithm"
                val analysis = etymologyEngine.analyzeWord(targetWord)
                genPrimitives += VisualPrimitive.Rect("mt_root", Vec2(cx - 58f, 20f), 116f, 34f, 8f, true, "#282236")
                genPrimitives += VisualPrimitive.TextLabel("mt_root_t", Vec2(cx - 46f, 41f), analysis.word.uppercase(), 12f, colors[0])
                val parts = analysis.morphemes
                if (parts.isNotEmpty()) {
                    val step = (w - 40f) / parts.size
                    parts.forEachIndexed { idx, part ->
                        val nx = 20f + idx * step + step / 2f
                        val ny = 148f
                        genPrimitives += VisualPrimitive.Line("mt_e_$idx", Vec2(cx, 54f), Vec2(nx, ny - 18f), colorHex = colors[1], strokeWidth = 1.8f)
                        genPrimitives += VisualPrimitive.Rect("mt_n_$idx", Vec2(nx - 46f, ny - 18f), 92f, 42f, 8f, true, "#211C2D")
                        genPrimitives += VisualPrimitive.TextLabel("mt_t1_$idx", Vec2(nx - 38f, ny), part.text, 11f, colors[idx % colors.size])
                        genPrimitives += VisualPrimitive.TextLabel("mt_t2_$idx", Vec2(nx - 38f, ny + 15f), part.gloss.take(14), 9f, "#B7AEC8")
                    }
                }
                explanation = "Morphological tree for '${analysis.word}' (${analysis.system.label})"
            }

            VisualGeneratorKind.KNOWLEDGE_GRAPH -> {
                val nodesToDraw = graphNodes.take(7)
                if (nodesToDraw.isEmpty()) {
                    explanation = "Discovery graph currently empty"
                } else {
                    val positions = nodesToDraw.mapIndexed { idx, _ ->
                        val a = idx * 2.0 * PI / nodesToDraw.size + timeT * 0.3
                        val rx = 125f
                        val ry = 75f
                        Vec2(cx + rx * cos(a).toFloat(), cy + ry * sin(a).toFloat())
                    }
                    val idToPos = nodesToDraw.mapIndexed { idx, n -> n.id to positions[idx] }.toMap()
                    graphEdges.forEachIndexed { idx, e ->
                        val p1 = idToPos[e.fromNodeId]
                        val p2 = idToPos[e.toNodeId]
                        if (p1 != null && p2 != null) {
                            genPrimitives += VisualPrimitive.Line("kg_e_$idx", p1, p2, colorHex = colors[2], strokeWidth = 1.8f)
                        }
                    }
                    nodesToDraw.forEachIndexed { idx, node ->
                        val p = positions[idx]
                        genPrimitives += VisualPrimitive.Circle("kg_c_$idx", p, 22f, filled = true, colorHex = "#282236")
                        genPrimitives += VisualPrimitive.Circle("kg_r_$idx", p, 22f, filled = false, colorHex = colors[idx % colors.size], strokeWidth = 2f)
                        genPrimitives += VisualPrimitive.TextLabel("kg_l_$idx", Vec2(p.x - 24f, p.y + 34f), node.label.take(12), 9f, "#F3EFFA")
                    }
                    explanation = "Knowledge discovery graph (${nodesToDraw.size} nodes, ${graphEdges.size} edges)"
                }
            }

            VisualGeneratorKind.LOGO_GLYPH -> {
                val pts = listOf(Vec2(cx, 32f), Vec2(cx + 68f, cy + 12f), Vec2(cx, h - 32f), Vec2(cx - 68f, cy + 12f))
                genPrimitives += VisualPrimitive.Polyline("lg_outer", pts, closed = true, colorHex = colors[0], strokeWidth = 3f)
                genPrimitives += VisualPrimitive.Circle("lg_core", Vec2(cx, cy), 28f * params.scale, filled = false, colorHex = colors[1], strokeWidth = 2.5f)
                genPrimitives += VisualPrimitive.Line("lg_beam1", Vec2(cx, cy), Vec2(cx + 95f, cy - 42f), colorHex = colors[2], strokeWidth = 2.5f)
                genPrimitives += VisualPrimitive.Line("lg_beam2", Vec2(cx, cy), Vec2(cx + 95f, cy - 12f), colorHex = colors[1], strokeWidth = 2f)
                explanation = "Parametric geometric prism emblem"
            }

            VisualGeneratorKind.CELLULAR_AUTOMATON -> {
                val rule = params.ruleNumber.coerceIn(0, 255)
                val cols = 49
                val rows = 26
                val cellW = (w - 20f) / cols
                val cellH = (h - 20f) / rows
                var state = IntArray(cols) { if (it == cols / 2) 1 else 0 }
                for (r in 0 until rows) {
                    for (c in 0 until cols) {
                        if (state[c] == 1) {
                            genPrimitives += VisualPrimitive.Rect(
                                id = "ca_${r}_$c",
                                topLeft = Vec2(10f + c * cellW, 10f + r * cellH),
                                width = cellW - 0.6f,
                                height = cellH - 0.6f,
                                cornerRadius = 1f,
                                filled = true,
                                colorHex = colors[r % colors.size]
                            )
                        }
                    }
                    val next = IntArray(cols)
                    for (c in 0 until cols) {
                        val l = state[(c - 1 + cols) % cols]
                        val m = state[c]
                        val rgt = state[(c + 1) % cols]
                        val idx = (l shl 2) or (m shl 1) or rgt
                        next[c] = (rule shr idx) and 1
                    }
                    state = next
                }
                explanation = "1D Elementary Cellular Automaton Rule $rule ($rows generations)"
            }

            VisualGeneratorKind.NOISE_VORONOI -> {
                val sites = (0 until 12).map { Vec2(rng.nextFloat() * w, rng.nextFloat() * h) }
                val cols = 34
                val rows = 22
                val cw = w / cols
                val ch = h / rows
                for (r in 0 until rows) {
                    for (c in 0 until cols) {
                        val px = c * cw + cw / 2f
                        val py = r * ch + ch / 2f
                        val nearest = sites.indices.minByOrNull { i ->
                            val dx = sites[i].x - px
                            val dy = sites[i].y - py
                            dx * dx + dy * dy
                        } ?: 0
                        genPrimitives += VisualPrimitive.Rect(
                            id = "vr_${r}_$c",
                            topLeft = Vec2(c * cw, r * ch),
                            width = cw + 0.5f,
                            height = ch + 0.5f,
                            cornerRadius = 0f,
                            filled = true,
                            colorHex = colors[nearest % colors.size],
                            opacity = 0.55f
                        )
                    }
                }
                sites.forEachIndexed { idx, s ->
                    genPrimitives += VisualPrimitive.Circle("vr_s_$idx", s, 3f, filled = true, colorHex = "#F3EFFA")
                }
                explanation = "Procedural Voronoi cellular partition (${sites.size} seed sites)"
            }

            VisualGeneratorKind.CHARACTER_SCENE -> {
                // Ground horizon + procedural geometric companion bot
                genPrimitives += VisualPrimitive.Line("env_hor", Vec2(10f, h - 42f), Vec2(w - 10f, h - 42f), colorHex = colors[2], strokeWidth = 2f)
                val bob = sin(timeT * 2.0 * PI).toFloat() * 6f
                genPrimitives += VisualPrimitive.Rect("bot_body", Vec2(cx - 32f, cy - 10f + bob), 64f, 58f, 12f, true, colors[0])
                genPrimitives += VisualPrimitive.Rect("bot_head", Vec2(cx - 26f, cy - 58f + bob), 52f, 40f, 10f, true, "#282236")
                genPrimitives += VisualPrimitive.Circle("bot_e1", Vec2(cx - 10f, cy - 38f + bob), 5f, true, colors[1])
                genPrimitives += VisualPrimitive.Circle("bot_e2", Vec2(cx + 10f, cy - 38f + bob), 5f, true, colors[1])
                genPrimitives += VisualPrimitive.Line("bot_ant", Vec2(cx, cy - 58f + bob), Vec2(cx, cy - 78f + bob), colorHex = colors[2], strokeWidth = 2f)
                genPrimitives += VisualPrimitive.Circle("bot_orb", Vec2(cx, cy - 82f + bob), 5f, true, colors[2])
                explanation = "Parametric procedural character & horizon scene"
            }

            VisualGeneratorKind.MESH_3D -> {
                val m = buildMesh3D(params.meshShape)
                mesh3D = m
                val rx = params.rotX + timeT * 0.8f
                val ry = params.rotY + timeT * 2f * PI.toFloat()
                val projected = m.vertices.map { v -> project3D(v, rx, ry, cx, cy, 115f * params.scale) }
                m.edges.forEachIndexed { idx, (i, j) ->
                    genPrimitives += VisualPrimitive.Line(
                        id = "m3d_$idx",
                        start = projected[i],
                        end = projected[j],
                        colorHex = colors[idx % colors.size],
                        strokeWidth = 1.8f
                    )
                }
                explanation = "Parametric 3D ${params.meshShape} (${m.vertices.size} vertices, ${m.edges.size} edges, exportable as .obj)"
            }

            VisualGeneratorKind.DATA_CHART -> {
                val vals = Regex("-?\\d+(?:\\.\\d+)?").findAll(params.prompt).mapNotNull { it.value.toFloatOrNull() }.toList()
                    .ifEmpty { listOf(18f, 42f, 27f, 64f, 51f, 78f) }
                    .take(8)
                val maxV = vals.maxOrNull()?.coerceAtLeast(1f) ?: 1f
                val barW = ((w - 60f) / vals.size) - 8f
                genPrimitives += VisualPrimitive.Line("dc_base", Vec2(28f, h - 28f), Vec2(w - 20f, h - 28f), colorHex = "#7D748F", strokeWidth = 1.5f)
                vals.forEachIndexed { idx, v ->
                    val bh = (v / maxV) * (h - 68f)
                    val bx = 32f + idx * (barW + 8f)
                    val by = (h - 28f) - bh
                    genPrimitives += VisualPrimitive.Rect("dc_b_$idx", Vec2(bx, by), barW, bh, 4f, true, colors[idx % colors.size])
                    genPrimitives += VisualPrimitive.TextLabel("dc_l_$idx", Vec2(bx + 2f, by - 5f), v.toInt().toString(), 9f, "#F3EFFA")
                }
                explanation = "Procedural bar chart (${vals.size} data points)"
            }

            VisualGeneratorKind.PARTICLE_ORBIT -> {
                val count = 24
                genPrimitives += VisualPrimitive.Circle("po_sun", Vec2(cx, cy), 12f, true, colors[0])
                for (i in 0 until count) {
                    val r = 28f + (i % 5) * 18f * params.scale
                    val speed = 1f + (i % 4) * 0.5f
                    val a = i * 0.65f + timeT * 2f * PI.toFloat() * speed
                    val px = cx + r * cos(a)
                    val py = cy + r * 0.62f * sin(a)
                    genPrimitives += VisualPrimitive.Circle("po_$i", Vec2(px, py), 3.2f, true, colors[i % colors.size])
                }
                explanation = "Keplerian parametric particle orbital system ($count particles)"
            }

            VisualGeneratorKind.FREEHAND_SKETCH -> {
                explanation = "Freehand vector stroke layer (${freehandStrokes.size} strokes)"
            }
        }

        val layers = listOf(
            VisualLayer("layer_proc", params.kind.label, true, genPrimitives),
            VisualLayer("layer_sketch", "Freehand Ink", true, freehandStrokes)
        )
        return VisualScene(w, h, "#120F1B", params, layers, mesh3D, explanation)
    }

    private fun buildMesh3D(shape: String): Mesh3DData = when (shape) {
        "cube" -> {
            val v = listOf(
                Vec3(-1f, -1f, -1f), Vec3(1f, -1f, -1f), Vec3(1f, 1f, -1f), Vec3(-1f, 1f, -1f),
                Vec3(-1f, -1f, 1f), Vec3(1f, -1f, 1f), Vec3(1f, 1f, 1f), Vec3(-1f, 1f, 1f)
            )
            val e = listOf(0 to 1, 1 to 2, 2 to 3, 3 to 0, 4 to 5, 5 to 6, 6 to 7, 7 to 4, 0 to 4, 1 to 5, 2 to 6, 3 to 7)
            val f = listOf(listOf(0, 1, 2, 3), listOf(4, 5, 6, 7))
            Mesh3DData(v, e, f)
        }
        "torus" -> {
            val uSteps = 12
            val vSteps = 8
            val R = 1.0f
            val r = 0.42f
            val verts = mutableListOf<Vec3>()
            val edges = mutableListOf<Pair<Int, Int>>()
            for (i in 0 until uSteps) {
                val u = i * 2f * PI.toFloat() / uSteps
                for (j in 0 until vSteps) {
                    val v = j * 2f * PI.toFloat() / vSteps
                    verts += Vec3((R + r * cos(v)) * cos(u), (R + r * cos(v)) * sin(u), r * sin(v))
                    val idx = i * vSteps + j
                    val nextU = ((i + 1) % uSteps) * vSteps + j
                    val nextV = i * vSteps + ((j + 1) % vSteps)
                    edges += idx to nextU
                    edges += idx to nextV
                }
            }
            Mesh3DData(verts, edges, emptyList())
        }
        else -> {
            // Regular Icosahedron
            val t = ((1.0 + sqrt(5.0)) / 2.0).toFloat()
            val raw = listOf(
                Vec3(-1f, t, 0f), Vec3(1f, t, 0f), Vec3(-1f, -t, 0f), Vec3(1f, -t, 0f),
                Vec3(0f, -1f, t), Vec3(0f, 1f, t), Vec3(0f, -1f, -t), Vec3(0f, 1f, -t),
                Vec3(t, 0f, -1f), Vec3(t, 0f, 1f), Vec3(-t, 0f, -1f), Vec3(-t, 0f, 1f)
            ).map { v ->
                val len = sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
                Vec3(v.x / len * 1.3f, v.y / len * 1.3f, v.z / len * 1.3f)
            }
            val faces = listOf(
                listOf(0, 11, 5), listOf(0, 5, 1), listOf(0, 1, 7), listOf(0, 7, 10), listOf(0, 10, 11),
                listOf(1, 5, 9), listOf(5, 11, 4), listOf(11, 10, 2), listOf(10, 7, 6), listOf(7, 1, 8),
                listOf(3, 9, 4), listOf(3, 4, 2), listOf(3, 2, 6), listOf(3, 6, 8), listOf(3, 8, 9),
                listOf(4, 9, 5), listOf(2, 4, 11), listOf(6, 2, 10), listOf(8, 6, 7), listOf(9, 8, 1)
            )
            val edgeSet = linkedSetOf<Pair<Int, Int>>()
            for (f in faces) {
                for (k in 0..2) {
                    val a = f[k]
                    val b = f[(k + 1) % 3]
                    edgeSet += if (a < b) a to b else b to a
                }
            }
            Mesh3DData(raw, edgeSet.toList(), faces)
        }
    }

    private fun project3D(v: Vec3, rx: Float, ry: Float, cx: Float, cy: Float, scale: Float): Vec2 {
        val cosY = cos(ry)
        val sinY = sin(ry)
        val x1 = v.x * cosY - v.z * sinY
        val z1 = v.x * sinY + v.z * cosY
        val cosX = cos(rx)
        val sinX = sin(rx)
        val y2 = v.y * cosX - z1 * sinX
        val z2 = v.y * sinX + z1 * cosX
        val persp = 3.2f / (3.2f - z2 * 0.55f).coerceAtLeast(0.6f)
        return Vec2(cx + x1 * scale * persp, cy + y2 * scale * persp)
    }

    fun toSvg(scene: VisualScene): String = buildString {
        appendLine("""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width.toInt()} ${scene.height.toInt()}" width="${scene.width.toInt()}" height="${scene.height.toInt()}">""")
        appendLine("""  <rect width="100%" height="100%" fill="${scene.backgroundHex}"/>""")
        for (layer in scene.layers.filter { it.visible }) {
            appendLine("""  <g id="${layer.id}">""")
            for (p in layer.primitives) {
                when (p) {
                    is VisualPrimitive.Line -> appendLine("""    <line x1="${p.start.x}" y1="${p.start.y}" x2="${p.end.x}" y2="${p.end.y}" stroke="${p.colorHex}" stroke-width="${p.strokeWidth}" opacity="${p.opacity}"/>""")
                    is VisualPrimitive.Circle -> {
                        val fill = if (p.filled) p.colorHex else "none"
                        val stroke = if (p.filled) "none" else p.colorHex
                        appendLine("""    <circle cx="${p.center.x}" cy="${p.center.y}" r="${p.radius}" fill="$fill" stroke="$stroke" stroke-width="${p.strokeWidth}" opacity="${p.opacity}"/>""")
                    }
                    is VisualPrimitive.Rect -> {
                        val fill = if (p.filled) p.colorHex else "none"
                        val stroke = if (p.filled) "none" else p.colorHex
                        appendLine("""    <rect x="${p.topLeft.x}" y="${p.topLeft.y}" width="${p.width}" height="${p.height}" rx="${p.cornerRadius}" fill="$fill" stroke="$stroke" stroke-width="${p.strokeWidth}" opacity="${p.opacity}"/>""")
                    }
                    is VisualPrimitive.Polyline -> {
                        val ptsAttr = p.points.joinToString(" ") { "${it.x},${it.y}" }
                        val tag = if (p.closed) "polygon" else "polyline"
                        val fill = if (p.filled) p.colorHex else "none"
                        appendLine("""    <$tag points="$ptsAttr" fill="$fill" stroke="${p.colorHex}" stroke-width="${p.strokeWidth}" opacity="${p.opacity}"/>""")
                    }
                    is VisualPrimitive.TextLabel -> appendLine("""    <text x="${p.position.x}" y="${p.position.y}" fill="${p.colorHex}" font-size="${p.fontSize}" font-family="monospace">${escapeXml(p.text)}</text>""")
                }
            }
            appendLine("  </g>")
        }
        appendLine("</svg>")
    }

    fun toObj3D(scene: VisualScene): String {
        val mesh = scene.mesh3D ?: buildMesh3D("icosahedron")
        return buildString {
            appendLine("# Prism Keys Procedural 3D Export (${scene.params.kind.label})")
            mesh.vertices.forEach { v -> appendLine("v ${v.x} ${v.y} ${v.z}") }
            if (mesh.faces.isNotEmpty()) {
                mesh.faces.forEach { f -> appendLine("f ${f.joinToString(" ") { (it + 1).toString() }}") }
            } else {
                mesh.edges.forEach { (a, b) -> appendLine("l ${a + 1} ${b + 1}") }
            }
        }
    }

    private val moshi = Moshi.Builder().addLast(KotlinJsonAdapterFactory()).build()
    private val recipeAdapter = moshi.adapter(VisualRecipeParams::class.java).indent("  ")

    fun toRecipeJson(params: VisualRecipeParams): String = recipeAdapter.toJson(params)

    fun fromRecipeJson(json: String): VisualRecipeParams? = runCatching {
        recipeAdapter.fromJson(json)
    }.getOrNull()

    private fun paletteColors(palette: String): List<String> = when (palette) {
        "cyan" -> listOf("#5CE1E6", "#9D6BFF", "#5CE6A0", "#F3EFFA")
        "mauve" -> listOf("#C996B8", "#D68AB4", "#9D6BFF", "#FFC15E")
        "emerald" -> listOf("#5CE6A0", "#5CE1E6", "#B995FF", "#F3EFFA")
        "amber" -> listOf("#FFC15E", "#C996B8", "#5CE1E6", "#9D6BFF")
        else -> listOf("#9D6BFF", "#5CE1E6", "#C996B8", "#B995FF")
    }

    private fun escapeXml(s: String): String =
        s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
}
