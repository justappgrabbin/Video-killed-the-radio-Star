package com.example.ime.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.engine.visual.Vec2
import com.example.engine.visual.VisualGeneratorKind
import com.example.engine.visual.VisualPrimitive
import com.example.engine.visual.VisualScene
import com.example.ime.ImeStateHolder
import com.example.ui.theme.*

@Composable
fun DrawModePanel(stateHolder: ImeStateHolder) {
    val scene by stateHolder.visualScene.collectAsStateWithLifecycle()
    val params by stateHolder.visualParams.collectAsStateWithLifecycle()
    val isAnimating by stateHolder.isAnimatingDraw.collectAsStateWithLifecycle()
    val drawStatus by stateHolder.drawStatus.collectAsStateWithLifecycle()
    val recipes by stateHolder.visualRecipes.collectAsStateWithLifecycle()

    var promptInput by remember(params.prompt) { mutableStateOf(params.prompt) }
    var activeBrushHex by remember { mutableStateOf("#5CE1E6") }
    var strokeWidth by remember { mutableFloatStateOf(3f) }
    var showLayers by remember { mutableStateOf(false) }
    var currentStrokePts by remember { mutableStateOf<List<Vec2>>(emptyList()) }

    val textMeasurer = rememberTextMeasurer()

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(330.dp)
            .background(CharcoalSurface)
            .padding(horizontal = 8.dp, vertical = 6.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        // Structured Natural-Language Visual Prompt Bar
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(10.dp))
                    .background(CharcoalElevated)
                    .border(1.dp, OutlineSubtle, RoundedCornerShape(10.dp))
                    .padding(horizontal = 10.dp, vertical = 8.dp)
            ) {
                BasicTextField(
                    value = promptInput,
                    onValueChange = { promptInput = it },
                    singleLine = true,
                    textStyle = TextStyle(color = TextPrimary, fontSize = 12.sp, fontFamily = JetBrainsMonoFontFamily),
                    cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                    modifier = Modifier.fillMaxWidth().testTag("draw_prompt_input")
                )
            }
            FilledTonalButton(
                onClick = { stateHolder.updateDrawPrompt(promptInput) },
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                modifier = Modifier.height(34.dp).testTag("draw_generate_button")
            ) {
                Icon(Icons.Default.AutoAwesome, contentDescription = "Generate visual", modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(4.dp))
                Text("Render", fontSize = 11.sp)
            }
        }

        // Generator Kind Quick Chips
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            VisualGeneratorKind.entries.forEach { kind ->
                val selected = params.kind == kind
                FilterChip(
                    selected = selected,
                    onClick = {
                        stateHolder.updateDrawParams { it.copy(kind = kind) }
                    },
                    label = { Text(kind.label, fontSize = 10.sp) },
                    modifier = Modifier.height(28.dp)
                )
            }
        }

        // Interactive Procedural + Freehand Canvas
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(150.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(Color(0xFF120F1B))
                .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                .pointerInput(activeBrushHex, strokeWidth) {
                    detectDragGestures(
                        onDragStart = { offset ->
                            val sx = scene.width / size.width.toFloat().coerceAtLeast(1f)
                            val sy = scene.height / size.height.toFloat().coerceAtLeast(1f)
                            currentStrokePts = listOf(Vec2(offset.x * sx, offset.y * sy))
                        },
                        onDrag = { change, _ ->
                            val sx = scene.width / size.width.toFloat().coerceAtLeast(1f)
                            val sy = scene.height / size.height.toFloat().coerceAtLeast(1f)
                            currentStrokePts = currentStrokePts + Vec2(change.position.x * sx, change.position.y * sy)
                        },
                        onDragEnd = {
                            if (currentStrokePts.size >= 2) {
                                stateHolder.addFreehandStroke(
                                    VisualPrimitive.Polyline(
                                        id = "ink_${System.currentTimeMillis()}",
                                        points = currentStrokePts,
                                        colorHex = activeBrushHex,
                                        strokeWidth = strokeWidth
                                    )
                                )
                            }
                            currentStrokePts = emptyList()
                        }
                    )
                }
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val sx = size.width / scene.width
                val sy = size.height / scene.height
                drawScenePrimitives(scene, sx, sy, textMeasurer)

                if (currentStrokePts.size >= 2) {
                    val path = Path().apply {
                        moveTo(currentStrokePts[0].x * sx, currentStrokePts[0].y * sy)
                        for (i in 1 until currentStrokePts.size) {
                            lineTo(currentStrokePts[i].x * sx, currentStrokePts[i].y * sy)
                        }
                    }
                    drawPath(path, color = parseColorSafe(activeBrushHex), style = Stroke(width = strokeWidth * sx))
                }
            }

            // Floating animation & clear overlay buttons
            Row(
                modifier = Modifier.align(Alignment.TopEnd).padding(6.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                SmallCanvasIconBtn(
                    icon = if (isAnimating) Icons.Default.Pause else Icons.Default.PlayArrow,
                    desc = "Toggle procedural animation",
                    onClick = { stateHolder.toggleDrawAnimation() }
                )
                SmallCanvasIconBtn(
                    icon = Icons.Default.Layers,
                    desc = "Toggle layers and parameters",
                    onClick = { showLayers = !showLayers }
                )
                SmallCanvasIconBtn(
                    icon = Icons.Default.CleaningServices,
                    desc = "Clear freehand ink",
                    onClick = { stateHolder.clearFreehandStrokes() }
                )
            }

            Text(
                text = scene.explanation,
                color = TextSecondary,
                fontSize = 9.sp,
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .background(CharcoalDeep.copy(alpha = 0.72f), RoundedCornerShape(topEnd = 6.dp))
                    .padding(horizontal = 6.dp, vertical = 2.dp)
            )
        }

        // Brush Color + Parameter Controls
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            listOf("#5CE1E6", "#9D6BFF", "#C996B8", "#5CE6A0", "#FFC15E", "#F3EFFA").forEach { hex ->
                Box(
                    modifier = Modifier
                        .size(20.dp)
                        .clip(CircleShape)
                        .background(parseColorSafe(hex))
                        .border(if (activeBrushHex == hex) 2.dp else 0.dp, Color.White, CircleShape)
                        .clickable { activeBrushHex = hex }
                )
            }
            Spacer(Modifier.weight(1f))
            Text("Scale", fontSize = 10.sp, color = TextSecondary)
            Slider(
                value = params.scale,
                onValueChange = { v -> stateHolder.updateDrawParams { it.copy(scale = v) } },
                valueRange = 0.5f..1.8f,
                modifier = Modifier.width(88.dp).height(24.dp)
            )
        }

        if (showLayers) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Count/Depth: ${params.count}", fontSize = 10.sp, color = TextSecondary)
                Slider(
                    value = params.count.toFloat(),
                    onValueChange = { v -> stateHolder.updateDrawParams { it.copy(count = v.toInt(), depth = (v.toInt() % 8).coerceAtLeast(2)) } },
                    valueRange = 12f..240f,
                    modifier = Modifier.weight(1f).height(24.dp)
                )
                Text("Angle: ${params.angleDeg.toInt()}°", fontSize = 10.sp, color = TextSecondary)
                Slider(
                    value = params.angleDeg,
                    onValueChange = { v -> stateHolder.updateDrawParams { it.copy(angleDeg = v) } },
                    valueRange = 5f..90f,
                    modifier = Modifier.weight(1f).height(24.dp)
                )
            }
            if (recipes.isNotEmpty()) {
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    recipes.forEach { rec ->
                        AssistChip(
                            onClick = { stateHolder.loadVisualRecipe(rec) },
                            label = { Text("Recipe: ${rec.title}", fontSize = 10.sp) }
                        )
                    }
                }
            }
        }

        // Export & App Insertion Bar
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Button(
                onClick = { stateHolder.insertVisualAsPng() },
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                modifier = Modifier.height(32.dp).testTag("draw_insert_png")
            ) {
                Text("Insert PNG", fontSize = 11.sp)
            }
            FilledTonalButton(
                onClick = { stateHolder.insertVisualAsAnimatedGif() },
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                modifier = Modifier.height(32.dp).testTag("draw_insert_gif")
            ) {
                Text("Insert GIF", fontSize = 11.sp)
            }
            OutlinedButton(
                onClick = { stateHolder.insertVisualAsSvgText() },
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                modifier = Modifier.height(32.dp).testTag("draw_insert_svg")
            ) {
                Text("SVG", fontSize = 11.sp)
            }
            OutlinedButton(
                onClick = { stateHolder.exportVisualObj3D() },
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                modifier = Modifier.height(32.dp)
            ) {
                Text(".OBJ 3D", fontSize = 11.sp)
            }
            OutlinedButton(
                onClick = { stateHolder.saveVisualRecipe(params.prompt.take(28)) },
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                modifier = Modifier.height(32.dp).testTag("draw_save_recipe")
            ) {
                Icon(Icons.Default.BookmarkAdd, contentDescription = "Save visual recipe", modifier = Modifier.size(14.dp))
                Spacer(Modifier.width(4.dp))
                Text("Save Recipe", fontSize = 11.sp)
            }
        }

        if (drawStatus.isNotEmpty()) {
            Text(drawStatus, fontSize = 10.sp, color = PrismCyan)
        }
    }
}

@Composable
private fun SmallCanvasIconBtn(icon: androidx.compose.ui.graphics.vector.ImageVector, desc: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(28.dp)
            .clip(CircleShape)
            .background(CharcoalElevated.copy(alpha = 0.85f))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = desc, tint = TextPrimary, modifier = Modifier.size(16.dp))
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawScenePrimitives(
    scene: VisualScene,
    sx: Float,
    sy: Float,
    textMeasurer: androidx.compose.ui.text.TextMeasurer
) {
    for (layer in scene.layers.filter { it.visible }) {
        for (p in layer.primitives) {
            val col = parseColorSafe(p.colorHex).copy(alpha = p.opacity.coerceIn(0f, 1f))
            when (p) {
                is VisualPrimitive.Line -> {
                    drawLine(
                        color = col,
                        start = Offset(p.start.x * sx, p.start.y * sy),
                        end = Offset(p.end.x * sx, p.end.y * sy),
                        strokeWidth = p.strokeWidth * sx
                    )
                }
                is VisualPrimitive.Circle -> {
                    if (p.filled) {
                        drawCircle(col, radius = p.radius * sx, center = Offset(p.center.x * sx, p.center.y * sy))
                    } else {
                        drawCircle(col, radius = p.radius * sx, center = Offset(p.center.x * sx, p.center.y * sy), style = Stroke(p.strokeWidth * sx))
                    }
                }
                is VisualPrimitive.Rect -> {
                    if (p.filled) {
                        drawRoundRect(
                            color = col,
                            topLeft = Offset(p.topLeft.x * sx, p.topLeft.y * sy),
                            size = Size(p.width * sx, p.height * sy),
                            cornerRadius = CornerRadius(p.cornerRadius * sx, p.cornerRadius * sy)
                        )
                    } else {
                        drawRoundRect(
                            color = col,
                            topLeft = Offset(p.topLeft.x * sx, p.topLeft.y * sy),
                            size = Size(p.width * sx, p.height * sy),
                            cornerRadius = CornerRadius(p.cornerRadius * sx, p.cornerRadius * sy),
                            style = Stroke(p.strokeWidth * sx)
                        )
                    }
                }
                is VisualPrimitive.Polyline -> {
                    if (p.points.size >= 2) {
                        val path = Path().apply {
                            moveTo(p.points[0].x * sx, p.points[0].y * sy)
                            for (i in 1 until p.points.size) {
                                lineTo(p.points[i].x * sx, p.points[i].y * sy)
                            }
                            if (p.closed) close()
                        }
                        if (p.filled) drawPath(path, col) else drawPath(path, col, style = Stroke(p.strokeWidth * sx))
                    }
                }
                is VisualPrimitive.TextLabel -> {
                    val measured = textMeasurer.measure(
                        p.text,
                        style = TextStyle(color = col, fontSize = (p.fontSize * 0.85f).sp, fontFamily = JetBrainsMonoFontFamily)
                    )
                    drawText(
                        measured,
                        topLeft = Offset(p.position.x * sx, (p.position.y - p.fontSize) * sy)
                    )
                }
            }
        }
    }
}

private fun parseColorSafe(hex: String): Color = runCatching {
    Color(android.graphics.Color.parseColor(hex))
}.getOrDefault(UltravioletPrimary)
