package com.example.engine.voice

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.content.ContextCompat
import com.example.data.VoiceProfileEntity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs
import kotlin.math.sqrt

enum class TranscriptFormat(val label: String) {
    TRANSCRIPT("Timestamped Transcript"),
    DIALOGUE("Labeled Dialogue"),
    MEETING_NOTES("Meeting Notes"),
    MESSAGES("Clean Messages")
}

data class DiarizedSegment(
    val id: Long,
    val timestampMs: Long,
    val speakerLabel: String,
    val isConfirmedIdentity: Boolean,
    val estimatedPitchHz: Double,
    val text: String
)

sealed class VoiceCommandAction {
    data class CommitText(val text: String) : VoiceCommandAction()
    data object DeleteLastWord : VoiceCommandAction()
    data object Undo : VoiceCommandAction()
    data object NewLine : VoiceCommandAction()
    data class SwitchMode(val modeName: String) : VoiceCommandAction()
    data class TriggerMacro(val trigger: String) : VoiceCommandAction()
}

data class VoiceUiState(
    val isListening: Boolean = false,
    val hasMicPermission: Boolean = false,
    val offlinePreferred: Boolean = true,
    val partialText: String = "",
    val amplitudeLevel: Float = 0f,
    val currentPitchHz: Double = 0.0,
    val activeSpeakerLabel: String = "Speaker 1 (Acoustic Cluster)",
    val segments: List<DiarizedSegment> = emptyList(),
    val statusMessage: String = "Ready (local-only audio; never transmitted without permission)"
)

class VoiceAndDiarizationEngine(private val context: Context) {

    private val _state = MutableStateFlow(VoiceUiState(hasMicPermission = checkMicPermission()))
    val state: StateFlow<VoiceUiState> = _state.asStateFlow()

    private var speechRecognizer: SpeechRecognizer? = null
    private var audioMonitorJob: Job? = null
    private val scope = CoroutineScope(Dispatchers.Main.immediate)

    private var clusterCentersHz = mutableListOf<Double>()
    private var enrolledProfiles: List<VoiceProfileEntity> = emptyList()
    private var latestPitchHz = 0.0
    private var latestRms = 0.0
    private var latestCentroid = 0.0
    private var onCommandCallback: ((VoiceCommandAction) -> Unit)? = null

    fun updateEnrolledProfiles(profiles: List<VoiceProfileEntity>) {
        enrolledProfiles = profiles
    }

    fun checkMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    fun refreshPermission() {
        _state.value = _state.value.copy(hasMicPermission = checkMicPermission())
    }

    fun startListening(onAction: (VoiceCommandAction) -> Unit) {
        refreshPermission()
        if (!_state.value.hasMicPermission) {
            _state.value = _state.value.copy(statusMessage = "Microphone permission required. Grant RECORD_AUDIO in Prism Keys Setup.")
            return
        }
        onCommandCallback = onAction
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            _state.value = _state.value.copy(
                isListening = true,
                statusMessage = "System SpeechRecognizer unavailable on this device/emulator; local acoustic pitch monitor active."
            )
            startLocalAcousticMonitor()
            return
        }

        stopListening()
        val recognizer = SpeechRecognizer.createSpeechRecognizer(context)
        speechRecognizer = recognizer
        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                _state.value = _state.value.copy(isListening = true, statusMessage = "Listening (offline preferred)...")
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {
                val norm = ((rmsdB + 2f) / 12f).coerceIn(0f, 1f)
                _state.value = _state.value.copy(amplitudeLevel = norm)
            }

            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}

            override fun onError(error: Int) {
                _state.value = _state.value.copy(
                    isListening = false,
                    statusMessage = "Voice recognition paused (code $error). Tap mic to resume."
                )
            }

            override fun onResults(results: Bundle?) {
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val spoken = matches?.firstOrNull().orEmpty()
                if (spoken.isNotBlank()) {
                    handleFinalUtterance(spoken)
                }
                if (_state.value.isListening) {
                    launchRecognitionIntent()
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val partial = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                _state.value = _state.value.copy(partialText = partial)
            }

            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        _state.value = _state.value.copy(isListening = true)
        launchRecognitionIntent()
    }

    private fun launchRecognitionIntent() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }
        runCatching { speechRecognizer?.startListening(intent) }
    }

    fun stopListening() {
        audioMonitorJob?.cancel()
        audioMonitorJob = null
        runCatching {
            speechRecognizer?.stopListening()
            speechRecognizer?.destroy()
        }
        speechRecognizer = null
        _state.value = _state.value.copy(isListening = false, amplitudeLevel = 0f, partialText = "")
    }

    private fun startLocalAcousticMonitor() {
        audioMonitorJob?.cancel()
        audioMonitorJob = scope.launch(Dispatchers.Default) {
            val sampleRate = 16000
            val bufSize = AudioRecord.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT).coerceAtLeast(2048)
            val recorder = runCatching {
                AudioRecord(MediaRecorder.AudioSource.MIC, sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, bufSize)
            }.getOrNull() ?: return@launch

            val buffer = ShortArray(bufSize / 2)
            runCatching { recorder.startRecording() }
            try {
                while (isActive && _state.value.isListening) {
                    val read = recorder.read(buffer, 0, buffer.size)
                    if (read > 0) {
                        val features = extractAcousticFeatures(buffer, read, sampleRate)
                        latestPitchHz = features.first
                        latestRms = features.second
                        latestCentroid = features.third
                        val (label, confirmed) = classifySpeaker(features.first, features.second, features.third)
                        _state.value = _state.value.copy(
                            amplitudeLevel = (features.second / 4000.0).toFloat().coerceIn(0f, 1f),
                            currentPitchHz = features.first,
                            activeSpeakerLabel = if (confirmed) "$label (Enrolled)" else label
                        )
                    }
                }
            } finally {
                runCatching { recorder.stop() }
                runCatching { recorder.release() }
            }
        }
    }

    fun handleFinalUtterance(rawSpoken: String) {
        val (processed, action) = parseSpokenCommandsAndPunctuation(rawSpoken)
        val (speakerLabel, confirmed) = classifySpeaker(latestPitchHz, latestRms, latestCentroid)

        if (processed.isNotBlank()) {
            val seg = DiarizedSegment(
                id = System.currentTimeMillis(),
                timestampMs = System.currentTimeMillis(),
                speakerLabel = speakerLabel,
                isConfirmedIdentity = confirmed,
                estimatedPitchHz = latestPitchHz,
                text = processed
            )
            _state.value = _state.value.copy(
                segments = (_state.value.segments + seg).takeLast(50),
                partialText = "",
                activeSpeakerLabel = if (confirmed) "$speakerLabel (Enrolled)" else speakerLabel
            )
        }
        action?.let { onCommandCallback?.invoke(it) }
    }

    fun parseSpokenCommandsAndPunctuation(raw: String): Pair<String, VoiceCommandAction?> {
        val lower = raw.trim().lowercase()
        when (lower) {
            "delete last word" -> return "" to VoiceCommandAction.DeleteLastWord
            "undo" -> return "" to VoiceCommandAction.Undo
            "new line", "newline" -> return "" to VoiceCommandAction.NewLine
            "open math", "switch to math" -> return "" to VoiceCommandAction.SwitchMode("MATH")
            "open receipts", "verify this" -> return "" to VoiceCommandAction.SwitchMode("RECEIPTS")
            "open draw", "draw mode" -> return "" to VoiceCommandAction.SwitchMode("DRAW")
        }
        if (lower.startsWith("run macro ")) {
            return "" to VoiceCommandAction.TriggerMacro(lower.removePrefix("run macro ").trim())
        }

        var text = raw.trim()
            .replace(Regex("\\s+period\\b", RegexOption.IGNORE_CASE), ".")
            .replace(Regex("\\s+comma\\b", RegexOption.IGNORE_CASE), ",")
            .replace(Regex("\\s+question mark\\b", RegexOption.IGNORE_CASE), "?")
            .replace(Regex("\\s+exclamation point\\b", RegexOption.IGNORE_CASE), "!")
            .replace(Regex("\\s+colon\\b", RegexOption.IGNORE_CASE), ":")
            .replace(Regex("\\s+new line\\b", RegexOption.IGNORE_CASE), "\n")
            .replaceFirstChar { it.uppercase() }

        if (text.isNotEmpty() && text.last() !in listOf('.', '!', '?', ':')) {
            text += if (Regex("^(who|what|when|where|why|how|is|are|can|do)\\b", RegexOption.IGNORE_CASE).containsMatchIn(text)) "?" else "."
        }
        return text to VoiceCommandAction.CommitText("$text ")
    }

    fun classifySpeaker(pitchHz: Double, rms: Double, centroidHz: Double): Pair<String, Boolean> {
        if (pitchHz <= 0.0) {
            return (_state.value.segments.lastOrNull()?.speakerLabel ?: "Speaker 1 (Acoustic Cluster)") to false
        }
        // Check enrolled speaker profiles first (confirmed identity only within tight acoustic distance)
        val enrolledHit = enrolledProfiles.minByOrNull { abs(it.pitchMeanHz - pitchHz) }
        if (enrolledHit != null && abs(enrolledHit.pitchMeanHz - pitchHz) < 18.0) {
            return enrolledHit.displayName to true
        }
        // Unsupervised online acoustic clusterer (never claims confirmed identity!)
        val matchIdx = clusterCentersHz.indexOfFirst { abs(it - pitchHz) < 28.0 }
        return if (matchIdx >= 0) {
            clusterCentersHz[matchIdx] = clusterCentersHz[matchIdx] * 0.7 + pitchHz * 0.3
            "Speaker ${matchIdx + 1} (Acoustic Cluster)" to false
        } else {
            clusterCentersHz += pitchHz
            "Speaker ${clusterCentersHz.size} (Acoustic Cluster)" to false
        }
    }

    fun formatConversation(format: TranscriptFormat): String {
        val segs = _state.value.segments
        if (segs.isEmpty()) return ""
        val timeFmt = SimpleDateFormat("HH:mm:ss", Locale.US)
        return when (format) {
            TranscriptFormat.TRANSCRIPT -> segs.joinToString("\n") { s ->
                val tag = if (s.isConfirmedIdentity) s.speakerLabel else "${s.speakerLabel} [unconfirmed]"
                "[${timeFmt.format(Date(s.timestampMs))}] $tag: ${s.text}"
            }
            TranscriptFormat.DIALOGUE -> segs.joinToString("\n") { "${it.speakerLabel}: ${it.text}" }
            TranscriptFormat.MEETING_NOTES -> buildString {
                appendLine("Meeting Notes (${timeFmt.format(Date(segs.first().timestampMs))})")
                segs.forEach { appendLine("• [${it.speakerLabel}] ${it.text}") }
            }
            TranscriptFormat.MESSAGES -> segs.joinToString(" ") { it.text }
        }
    }

    fun clearSegments() {
        _state.value = _state.value.copy(segments = emptyList())
        clusterCentersHz.clear()
    }

    private fun extractAcousticFeatures(samples: ShortArray, count: Int, sampleRate: Int): Triple<Double, Double, Double> {
        var sumSq = 0.0
        var zcr = 0
        for (i in 0 until count) {
            val v = samples[i].toDouble()
            sumSq += v * v
            if (i > 0 && ((samples[i] >= 0) != (samples[i - 1] >= 0))) zcr++
        }
        val rms = sqrt(sumSq / count)
        val centroid = (zcr.toDouble() / count) * (sampleRate / 2.0)

        // Simple autocorrelation pitch estimate in human voice band (75 Hz .. 350 Hz)
        val minLag = sampleRate / 350
        val maxLag = (sampleRate / 75).coerceAtMost(count / 2)
        var bestLag = 0
        var bestCorr = Double.NEGATIVE_INFINITY
        for (lag in minLag..maxLag) {
            var corr = 0.0
            for (i in 0 until (count - lag)) {
                corr += samples[i].toDouble() * samples[i + lag].toDouble()
            }
            if (corr > bestCorr) {
                bestCorr = corr
                bestLag = lag
            }
        }
        val pitchHz = if (bestLag > 0 && rms > 180.0) sampleRate.toDouble() / bestLag else 0.0
        return Triple(pitchHz, rms, centroid)
    }
}
