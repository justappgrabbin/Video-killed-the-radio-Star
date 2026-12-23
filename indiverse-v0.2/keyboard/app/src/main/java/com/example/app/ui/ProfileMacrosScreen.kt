package com.example.app.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.app.CompanionViewModel
import com.example.engine.automation.MacroStep
import com.example.engine.automation.MacroStepType
import com.example.ui.theme.*

@Composable
fun ProfileMacrosScreen(viewModel: CompanionViewModel) {
    val vocab by viewModel.vocabulary.collectAsStateWithLifecycle()
    val mistakes by viewModel.mistakes.collectAsStateWithLifecycle()
    val macros by viewModel.macros.collectAsStateWithLifecycle()
    val macroLogs by viewModel.macroLogs.collectAsStateWithLifecycle()
    val recipes by viewModel.visualRecipes.collectAsStateWithLifecycle()

    var customWord by remember { mutableStateOf("") }
    var customDef by remember { mutableStateOf("") }

    var macroName by remember { mutableStateOf("") }
    var macroTrigger by remember { mutableStateOf(";") }
    var macroStepType by remember { mutableStateOf(MacroStepType.INSERT_TEXT) }
    var macroStepValue by remember { mutableStateOf("") }

    val exportLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        uri?.let { viewModel.exportProfileToUri(it) }
    }
    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let { viewModel.importProfileFromUri(it) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Typing Profile, Macros & Recipes", style = MaterialTheme.typography.headlineMedium)

        // Export / Import Backup
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { exportLauncher.launch("prism_keys_backup.json") }, modifier = Modifier.weight(1f)) {
                Text("Export JSON", fontSize = 12.sp)
            }
            FilledTonalButton(onClick = { importLauncher.launch(arrayOf("application/json")) }, modifier = Modifier.weight(1f)) {
                Text("Import JSON", fontSize = 12.sp)
            }
            OutlinedButton(onClick = { viewModel.clearPersonalLearning() }, modifier = Modifier.weight(1f)) {
                Text("Reset Profile", fontSize = 12.sp)
            }
        }

        // Personal Vocabulary & Rejected Corrections
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalSurface), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Personal Typing Intelligence (${vocab.size} words · ${mistakes.size} fixes)", style = MaterialTheme.typography.titleMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = customWord, onValueChange = { customWord = it }, label = { Text("Word / Slang") }, modifier = Modifier.weight(1f))
                    OutlinedTextField(value = customDef, onValueChange = { customDef = it }, label = { Text("Meaning (opt)") }, modifier = Modifier.weight(1f))
                }
                Button(onClick = { viewModel.addCustomWord(customWord, customDef); customWord = ""; customDef = "" }) {
                    Text("Add to Personal Dictionary")
                }

                vocab.take(8).forEach { w ->
                    Surface(color = CharcoalElevated, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("${w.word} (freq=${w.frequency}${if (w.isSlangOrIntentional) " · protected" else ""})", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                if (w.definition.isNotBlank()) Text(w.definition, fontSize = 10.sp, color = TextSecondary)
                            }
                            IconButton(onClick = { viewModel.deleteWord(w.word) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete word", tint = TextMuted)
                            }
                        }
                    }
                }
                mistakes.take(5).forEach { m ->
                    Surface(color = CharcoalKeycapAlt, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text("${m.typed} → ${m.intended} (auto=${m.autoApply}, rejected=${m.rejectedCount})", fontSize = 11.sp, modifier = Modifier.weight(1f), color = TextSecondary)
                            IconButton(onClick = { viewModel.deleteMistake(m.typed) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete mistake", tint = TextMuted)
                            }
                        }
                    }
                }
            }
        }

        // Visual Macro Editor
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalSurface), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Visual Macro Editor (${macros.size} macros)", style = MaterialTheme.typography.titleMedium)
                OutlinedTextField(value = macroName, onValueChange = { macroName = it }, label = { Text("Macro Name") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = macroTrigger, onValueChange = { macroTrigger = it }, label = { Text("Abbreviation Trigger (e.g. ;sig)") }, modifier = Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(MacroStepType.INSERT_TEXT, MacroStepType.MATH_EVAL, MacroStepType.REPHRASE, MacroStepType.JS_EXEC).forEach { st ->
                        FilterChip(selected = macroStepType == st, onClick = { macroStepType = st }, label = { Text(st.label, fontSize = 10.sp) })
                    }
                }
                OutlinedTextField(value = macroStepValue, onValueChange = { macroStepValue = it }, label = { Text("Step Payload / Template") }, modifier = Modifier.fillMaxWidth())
                Button(onClick = {
                    viewModel.saveMacro(macroName, macroTrigger, macroName.lowercase(), "Custom workflow", listOf(MacroStep(macroStepType, macroStepValue)), false)
                    macroName = ""; macroTrigger = ";"; macroStepValue = ""
                }) { Text("Save Macro") }

                macros.forEach { m ->
                    Surface(color = CharcoalElevated, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("${m.name} (${m.triggerAbbrev}) · runs=${m.executionCount}", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                Text(m.description, fontSize = 10.sp, color = TextSecondary)
                            }
                            IconButton(onClick = { viewModel.deleteMacro(m.id) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete macro", tint = TextMuted)
                            }
                        }
                    }
                }

                if (macroLogs.isNotEmpty()) {
                    Text("Recent Execution Logs:", fontSize = 11.sp, color = PrismCyan)
                    macroLogs.take(4).forEach { log ->
                        Text("• ${log.macroName}: ${log.status} — ${log.outputSummary}", fontSize = 10.sp, color = TextSecondary)
                    }
                }
            }
        }

        // Procedural Visual Recipe Library
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalSurface), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Visual Recipe Library (${recipes.size})", style = MaterialTheme.typography.titleMedium)
                recipes.forEach { r ->
                    Surface(color = CharcoalElevated, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("${r.title} (${r.category})", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                Text(r.promptOrRules, fontSize = 10.sp, color = TextSecondary)
                            }
                            IconButton(onClick = { viewModel.deleteRecipe(r.id) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete recipe", tint = TextMuted)
                            }
                        }
                    }
                }
            }
        }
    }
}
