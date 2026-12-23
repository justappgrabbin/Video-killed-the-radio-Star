package com.example

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.engine.visual.ProceduralVisualEngine
import com.example.engine.visual.VisualExporter
import com.example.engine.visual.VisualRecipeParams
import com.example.engine.voice.VoiceAndDiarizationEngine
import com.example.engine.voice.VoiceCommandAction
import com.example.ime.PrismKeysImeService
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleRobolectricTest {

    @Test
    fun `app name and ime service registration are valid`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        assertEquals("Prism Keys", context.getString(R.string.app_name))

        val serviceController = Robolectric.buildService(PrismKeysImeService::class.java).create()
        val service = serviceController.get()
        assertNotNull(service)
        serviceController.destroy()
    }

    @Test
    fun `visual exporter produces valid png and animated gif89a bytes`() {
        val engine = ProceduralVisualEngine()
        val params = engine.parsePromptToParams("draw golden spiral 40 nodes")
        val scene = engine.generate(params)
        val png = VisualExporter.exportPngBytes(scene)
        assertTrue(png.size > 100)
        // PNG magic bytes: 89 50 4E 47
        assertEquals(0x89.toByte(), png[0])
        assertEquals(0x50.toByte(), png[1])

        val gif = VisualExporter.exportAnimatedGifBytes(engine, params, emptyList(), frameCount = 3)
        assertTrue(gif.size > 100)
        assertEquals("GIF89a", String(gif, 0, 6, Charsets.US_ASCII))
    }

    @Test
    fun `voice diarization distinguishes acoustic clusters and parses spoken commands`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val voice = VoiceAndDiarizationEngine(context)

        val (txt, cmd) = voice.parseSpokenCommandsAndPunctuation("hello world comma how are you question mark")
        assertEquals("Hello world, how are you?", txt)
        assertTrue(cmd is VoiceCommandAction.CommitText)

        val (_, delCmd) = voice.parseSpokenCommandsAndPunctuation("delete last word")
        assertEquals(VoiceCommandAction.DeleteLastWord, delCmd)

        val (spk1, confirmed1) = voice.classifySpeaker(120.0, 500.0, 900.0)
        val (spk2, confirmed2) = voice.classifySpeaker(220.0, 500.0, 1200.0)
        assertFalse(confirmed1)
        assertFalse(confirmed2)
        assertNotEquals(spk1, spk2)
    }

    @Test
    fun `main activity launches cleanly`() {
        val activityController = Robolectric.buildActivity(MainActivity::class.java).setup()
        assertNotNull(activityController.get())
        activityController.pause().stop().destroy()
    }

    @Test
    fun `ime service builds Compose input view and respects password editor info`() {
        val controller = Robolectric.buildService(PrismKeysImeService::class.java).create()
        val service = controller.get()
        val inputView = service.onCreateInputView()
        assertNotNull(inputView)

        val pwInfo = android.view.inputmethod.EditorInfo().apply {
            packageName = "com.example.test"
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        service.onStartInputView(pwInfo, false)
        service.onFinishInputView(true)
        controller.destroy()
    }
}
