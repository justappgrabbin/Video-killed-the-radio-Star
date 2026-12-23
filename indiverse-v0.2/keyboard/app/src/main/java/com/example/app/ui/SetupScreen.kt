package com.example.app.ui

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.R
import com.example.app.CompanionViewModel
import com.example.ui.theme.*

@Composable
fun SetupScreen(viewModel: CompanionViewModel) {
    val context = LocalContext.current
    val imeStatus by viewModel.imeStatus.collectAsStateWithLifecycle()
    var testFieldText by remember { mutableStateOf("Type or paste here with Prism Keys! Try: 2x + 6 = 14 or The speed of light is 299792458 m/s.") }
    var micGranted by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        )
    }

    val micLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        micGranted = granted
    }

    LaunchedEffect(Unit) {
        viewModel.refreshImeStatus()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Hero Banner
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(
                    Brush.linearGradient(
                        listOf(CharcoalElevated, UltravioletDim.copy(alpha = 0.65f), MauveContainer.copy(alpha = 0.6f))
                    )
                )
                .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.4f), RoundedCornerShape(18.dp))
                .padding(16.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Image(
                    painter = painterResource(id = R.drawable.prism_keys_icon_1797316941084),
                    contentDescription = "Prism Keys Emblem",
                    modifier = Modifier.size(60.dp).clip(RoundedCornerShape(14.dp))
                )
                Column(Modifier.weight(1f)) {
                    Text("PRISM KEYS", style = MaterialTheme.typography.headlineMedium, color = TextPrimary)
                    Text("System-Wide Offline Adaptive Keyboard & Analytical Discovery Engine (Zero-LLM)", fontSize = 12.sp, color = TextSecondary)
                }
            }
        }

        // Step-by-Step Android InputMethodService Activation
        Card(
            colors = CardDefaults.cardColors(containerColor = CharcoalSurface),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("1. System Keyboard Activation", style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                    IconButton(onClick = { viewModel.refreshImeStatus() }) {
                        Icon(Icons.Default.Refresh, contentDescription = "Refresh IME status")
                    }
                }

                StatusRow("Enabled in Android Settings", imeStatus.isEnabledInSystem)
                StatusRow("Selected as Active Keyboard", imeStatus.isSelectedAsDefault)
                StatusRow("Microphone Permission (TALK Mode)", micGranted)

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            context.startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                        },
                        modifier = Modifier.weight(1f).testTag("btn_enable_ime")
                    ) {
                        Text("Enable IME", fontSize = 12.sp)
                    }
                    FilledTonalButton(
                        onClick = {
                            val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                            imm?.showInputMethodPicker()
                            viewModel.refreshImeStatus()
                        },
                        modifier = Modifier.weight(1f).testTag("btn_select_ime")
                    ) {
                        Text("Select Keyboard", fontSize = 12.sp)
                    }
                }

                if (!micGranted) {
                    OutlinedButton(
                        onClick = { micLauncher.launch(Manifest.permission.RECORD_AUDIO) },
                        modifier = Modifier.fillMaxWidth().testTag("btn_grant_mic")
                    ) {
                        Icon(Icons.Default.Mic, contentDescription = "Grant microphone")
                        Spacer(Modifier.width(6.dp))
                        Text("Grant Microphone for Offline Voice & Diarization")
                    }
                }
            }
        }

        // Live Real-IME Test Sandbox Field
        Card(
            colors = CardDefaults.cardColors(containerColor = CharcoalSurface),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("2. Live System Keyboard Sandbox", style = MaterialTheme.typography.titleMedium)
                Text("Tap the text field below after selecting Prism Keys to test TYPE, DRAW, PRISM, RECEIPTS, MATH, ETYMO, DISCOVER, TALK, DEV, AUTOMATA, and HANDS directly in the Android IME.", fontSize = 12.sp, color = TextSecondary)
                OutlinedTextField(
                    value = testFieldText,
                    onValueChange = { testFieldText = it },
                    label = { Text("Live IME Test Editor") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth().testTag("sandbox_test_input")
                )
            }
        }

        // Transparent Scope & Android Platform Boundaries Card
        Card(
            colors = CardDefaults.cardColors(containerColor = CharcoalElevated),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Architecture & Platform Boundaries", style = MaterialTheme.typography.titleMedium, color = PrismCyan)
                Text("• Offline-first: Linguistic prediction, rephrasing, clarity, symbolic math, etymology, pattern detection, procedural visuals, and sandboxed JS run locally without an LLM.", fontSize = 12.sp, color = TextSecondary)
                Text("• Android boundaries: Reading incoming messages from third-party apps requires explicit copy/paste into Prism Clarity rather than invasive Accessibility eavesdropping. Direct image/GIF insertion uses InputConnectionCompat.commitContent and falls back to Share Sheet if a host app does not declare image MIME support.", fontSize = 12.sp, color = TextSecondary)
                Text("• Speech recognition uses Android's SpeechRecognizer (preferring offline packs) plus local acoustic pitch clustering; unknown speakers are labeled as unconfirmed clusters unless enrolled.", fontSize = 12.sp, color = TextSecondary)
            }
        }
    }
}

@Composable
private fun StatusRow(label: String, ok: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Icon(
            imageVector = if (ok) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
            contentDescription = label,
            tint = if (ok) PrismEmerald else PrismAmber,
            modifier = Modifier.size(18.dp)
        )
        Text(label, fontSize = 13.sp, color = TextPrimary)
    }
}
