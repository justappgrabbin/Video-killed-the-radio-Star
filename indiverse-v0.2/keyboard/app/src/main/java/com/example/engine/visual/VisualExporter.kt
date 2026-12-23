package com.example.engine.visual

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.OutputStream

object VisualExporter {

    fun renderSceneToBitmap(scene: VisualScene, outWidth: Int = 800, outHeight: Int = 520): Bitmap {
        val bmp = Bitmap.createBitmap(outWidth, outHeight, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        canvas.drawColor(Color.parseColor(scene.backgroundHex))

        val sx = outWidth / scene.width
        val sy = outHeight / scene.height
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)

        for (layer in scene.layers.filter { it.visible }) {
            for (p in layer.primitives) {
                paint.color = runCatching { Color.parseColor(p.colorHex) }.getOrDefault(Color.WHITE)
                paint.alpha = (p.opacity.coerceIn(0f, 1f) * 255).toInt()
                when (p) {
                    is VisualPrimitive.Line -> {
                        paint.style = Paint.Style.STROKE
                        paint.strokeWidth = p.strokeWidth * sx
                        canvas.drawLine(p.start.x * sx, p.start.y * sy, p.end.x * sx, p.end.y * sy, paint)
                    }
                    is VisualPrimitive.Circle -> {
                        paint.style = if (p.filled) Paint.Style.FILL else Paint.Style.STROKE
                        paint.strokeWidth = p.strokeWidth * sx
                        canvas.drawCircle(p.center.x * sx, p.center.y * sy, p.radius * sx, paint)
                    }
                    is VisualPrimitive.Rect -> {
                        paint.style = if (p.filled) Paint.Style.FILL else Paint.Style.STROKE
                        paint.strokeWidth = p.strokeWidth * sx
                        canvas.drawRoundRect(
                            p.topLeft.x * sx,
                            p.topLeft.y * sy,
                            (p.topLeft.x + p.width) * sx,
                            (p.topLeft.y + p.height) * sy,
                            p.cornerRadius * sx,
                            p.cornerRadius * sy,
                            paint
                        )
                    }
                    is VisualPrimitive.Polyline -> {
                        if (p.points.size >= 2) {
                            paint.style = if (p.filled) Paint.Style.FILL else Paint.Style.STROKE
                            paint.strokeWidth = p.strokeWidth * sx
                            val path = Path()
                            path.moveTo(p.points[0].x * sx, p.points[0].y * sy)
                            for (i in 1 until p.points.size) {
                                path.lineTo(p.points[i].x * sx, p.points[i].y * sy)
                            }
                            if (p.closed) path.close()
                            canvas.drawPath(path, paint)
                        }
                    }
                    is VisualPrimitive.TextLabel -> {
                        paint.style = Paint.Style.FILL
                        paint.textSize = p.fontSize * sy
                        canvas.drawText(p.text, p.position.x * sx, p.position.y * sy, paint)
                    }
                }
            }
        }
        return bmp
    }

    fun exportPngBytes(scene: VisualScene): ByteArray {
        val bmp = renderSceneToBitmap(scene)
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
        bmp.recycle()
        return out.toByteArray()
    }

    fun exportAnimatedGifBytes(
        engine: ProceduralVisualEngine,
        params: VisualRecipeParams,
        freehandStrokes: List<VisualPrimitive.Polyline>,
        frameCount: Int = 10,
        delayCs: Int = 10
    ): ByteArray {
        val w = 320
        val h = 208
        val out = ByteArrayOutputStream()
        val encoder = AnimatedGifEncoder(w, h, delayCs)
        encoder.start(out)
        for (i in 0 until frameCount) {
            val t = i.toFloat() / frameCount
            val frameScene = engine.generate(params, timeT = t, freehandStrokes = freehandStrokes)
            val bmp = renderSceneToBitmap(frameScene, w, h)
            encoder.addFrame(bmp)
            bmp.recycle()
        }
        encoder.finish(out)
        return out.toByteArray()
    }

    fun writeCacheFileAndGetUri(context: Context, fileName: String, bytes: ByteArray): Uri {
        val dir = File(context.cacheDir, "prism_visuals").apply { mkdirs() }
        val file = File(dir, fileName)
        file.writeBytes(bytes)
        return FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
    }
}

/**
 * Pure-Kotlin GIF89a + LZW encoder for procedural animation export without external native binaries.
 */
private class AnimatedGifEncoder(
    private val width: Int,
    private val height: Int,
    private val delayCs: Int
) {
    // 6-bit RGB palette (64 colors: 2 bits R, 2 bits G, 2 bits B) + dark charcoal index 0
    private val palette = IntArray(64) { idx ->
        if (idx == 0) 0x120F1B
        else {
            val r = ((idx shr 4) and 3) * 85
            val g = ((idx shr 2) and 3) * 85
            val b = (idx and 3) * 85
            (r shl 16) or (g shl 8) or b
        }
    }

    fun start(out: OutputStream) {
        out.write("GIF89a".toByteArray(Charsets.US_ASCII))
        writeShort(out, width)
        writeShort(out, height)
        // Global Color Table Flag=1, ColorRes=5, Sort=0, Size=5 (2^(5+1) = 64 colors)
        out.write(0xD5)
        out.write(0) // Background index
        out.write(0) // Aspect ratio
        for (c in palette) {
            out.write((c shr 16) and 0xFF)
            out.write((c shr 8) and 0xFF)
            out.write(c and 0xFF)
        }
        // Netscape 2.0 looping extension
        out.write(byteArrayOf(0x21, 0xFF.toByte(), 0x0B))
        out.write("NETSCAPE2.0".toByteArray(Charsets.US_ASCII))
        out.write(byteArrayOf(0x03, 0x01, 0x00, 0x00, 0x00))
    }

    fun addFrame(bmp: Bitmap) {
        // Defer writing in finish() unless buffered; actually write directly via ByteArrayOutputStream?
        // Store frames in memory is small (320x208 = 66KB/frame)
        frames += bmp.let {
            val pixels = IntArray(width * height)
            it.getPixels(pixels, 0, width, 0, 0, width, height)
            ByteArray(pixels.size) { i -> quantize(pixels[i]).toByte() }
        }
    }

    private val frames = mutableListOf<ByteArray>()

    fun finish(out: OutputStream) {
        for (indexed in frames) {
            // Graphic Control Extension
            out.write(byteArrayOf(0x21, 0xF9.toByte(), 0x04, 0x04))
            writeShort(out, delayCs)
            out.write(0x00)
            out.write(0x00)
            // Image Descriptor
            out.write(0x2C)
            writeShort(out, 0)
            writeShort(out, 0)
            writeShort(out, width)
            writeShort(out, height)
            out.write(0x00)
            // LZW Image Data (min code size = 6 for 64-color palette)
            writeLzw(out, indexed, 6)
        }
        out.write(0x3B) // GIF Trailer
        frames.clear()
    }

    private fun quantize(argb: Int): Int {
        val r = (argb shr 16) and 0xFF
        val g = (argb shr 8) and 0xFF
        val b = argb and 0xFF
        if (r < 32 && g < 32 && b < 36) return 0
        val qr = (r * 3 + 127) / 255
        val qg = (g * 3 + 127) / 255
        val qb = (b * 3 + 127) / 255
        return ((qr shl 4) or (qg shl 2) or qb).coerceIn(1, 63)
    }

    private fun writeLzw(out: OutputStream, indices: ByteArray, minCodeSize: Int) {
        out.write(minCodeSize)
        val clearCode = 1 shl minCodeSize
        val eoiCode = clearCode + 1
        var codeSize = minCodeSize + 1
        var nextCode = eoiCode + 1

        val bitBuf = ByteArrayOutputStream()
        var acc = 0
        var accBits = 0

        fun emit(code: Int, bits: Int) {
            acc = acc or (code shl accBits)
            accBits += bits
            while (accBits >= 8) {
                bitBuf.write(acc and 0xFF)
                acc = acc shr 8
                accBits -= 8
            }
        }

        val dict = HashMap<Long, Int>(4096)
        emit(clearCode, codeSize)
        var prefix = indices[0].toInt() and 0xFF
        for (i in 1 until indices.size) {
            val k = indices[i].toInt() and 0xFF
            val key = (prefix.toLong() shl 8) or k.toLong()
            val hit = dict[key]
            if (hit != null) {
                prefix = hit
            } else {
                emit(prefix, codeSize)
                if (nextCode < 4096) {
                    dict[key] = nextCode++
                    if (nextCode > (1 shl codeSize) && codeSize < 12) codeSize++
                } else {
                    emit(clearCode, codeSize)
                    dict.clear()
                    codeSize = minCodeSize + 1
                    nextCode = eoiCode + 1
                }
                prefix = k
            }
        }
        emit(prefix, codeSize)
        emit(eoiCode, codeSize)
        if (accBits > 0) bitBuf.write(acc and 0xFF)

        val bytes = bitBuf.toByteArray()
        var offset = 0
        while (offset < bytes.size) {
            val chunk = minOf(255, bytes.size - offset)
            out.write(chunk)
            out.write(bytes, offset, chunk)
            offset += chunk
        }
        out.write(0x00) // Block terminator
    }

    private fun writeShort(out: OutputStream, v: Int) {
        out.write(v and 0xFF)
        out.write((v shr 8) and 0xFF)
    }
}
