package com.example.app.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.app.CompanionViewModel
import com.example.ui.theme.*
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun KnowledgeScreen(viewModel: CompanionViewModel) {
    val sources by viewModel.sources.collectAsStateWithLifecycle()
    val documents by viewModel.documents.collectAsStateWithLifecycle()
    val claims by viewModel.claims.collectAsStateWithLifecycle()
    val nodes by viewModel.nodes.collectAsStateWithLifecycle()
    val edges by viewModel.edges.collectAsStateWithLifecycle()
    val settings by viewModel.settings.collectAsStateWithLifecycle()

    var docSearch by remember { mutableStateOf("") }
    var newTitle by remember { mutableStateOf("") }
    var newDomain by remember { mutableStateOf("Research") }
    var newContent by remember { mutableStateOf("") }
    var showAddDoc by remember { mutableStateOf(false) }

    val openDocLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let { viewModel.importLocalDocumentFromUri(it) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Knowledge & Discovery Graph", style = MaterialTheme.typography.headlineMedium)

        // Connection Manager
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalSurface), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Source Connection Manager", style = MaterialTheme.typography.titleMedium)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Allow Network-Based Research", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        Text("Required for external Wikipedia / Crossref / GitHub lookups in RECEIPTS.", fontSize = 11.sp, color = TextSecondary)
                    }
                    Switch(
                        checked = settings.networkResearchAllowed,
                        onCheckedChange = { allowed -> viewModel.updateSettings { it.copy(networkResearchAllowed = allowed) } }
                    )
                }
                HorizontalDivider(color = OutlineSubtle)
                sources.forEach { src ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(src.name, fontSize = 13.sp, color = TextPrimary)
                            Text("${src.sourceKind} · ${src.endpointOrUri}", fontSize = 10.sp, color = TextMuted)
                        }
                        Switch(checked = src.enabled, onCheckedChange = { viewModel.toggleSource(src, it) })
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { openDocLauncher.launch(arrayOf("text/*", "application/json")) }, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.FolderOpen, contentDescription = "Import local file", modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Import File", fontSize = 12.sp)
                    }
                    Button(onClick = { showAddDoc = !showAddDoc }, modifier = Modifier.weight(1f).testTag("btn_add_knowledge_note")) {
                        Icon(Icons.Default.Add, contentDescription = "Add note", modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Add Note", fontSize = 12.sp)
                    }
                }

                if (showAddDoc) {
                    OutlinedTextField(value = newTitle, onValueChange = { newTitle = it }, label = { Text("Title") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = newDomain, onValueChange = { newDomain = it }, label = { Text("Domain") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = newContent, onValueChange = { newContent = it }, label = { Text("Verified Content / Passage") }, minLines = 3, modifier = Modifier.fillMaxWidth())
                    Button(onClick = {
                        viewModel.addDocument(newTitle, "Personal Library", newDomain, newContent)
                        newTitle = ""; newContent = ""; showAddDoc = false
                    }) { Text("Index Document") }
                }
            }
        }

        // Discovery Graph Visualizer
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalSurface), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Persistent Discovery Graph (${nodes.size} nodes · ${edges.size} edges)", style = MaterialTheme.typography.titleMedium)
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(140.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(CharcoalDeep)
                ) {
                    val subset = nodes.take(10)
                    if (subset.isNotEmpty()) {
                        val cx = size.width / 2f
                        val cy = size.height / 2f
                        val positions = subset.mapIndexed { idx, _ ->
                            val a = idx * 2.0 * Math.PI / subset.size
                            Offset(cx + (size.width * 0.34f) * cos(a).toFloat(), cy + (size.height * 0.34f) * sin(a).toFloat())
                        }
                        val idMap = subset.mapIndexed { i, n -> n.id to positions[i] }.toMap()
                        edges.forEach { e ->
                            val p1 = idMap[e.fromNodeId]
                            val p2 = idMap[e.toNodeId]
                            if (p1 != null && p2 != null) drawLine(PrismCyan.copy(alpha = 0.65f), p1, p2, strokeWidth = 2.5f)
                        }
                        subset.forEachIndexed { idx, n ->
                            drawCircle(if (n.isNewlyDiscovered) UltravioletPrimary else MauveSecondary, radius = 12f, center = positions[idx])
                        }
                    }
                }
                nodes.take(6).forEach { n ->
                    Surface(color = CharcoalElevated, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(10.dp)) {
                            Text("${n.label} [${n.domain} · ${n.verificationStatus}]", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrismCyan)
                            Text(n.summary, fontSize = 11.sp, color = TextSecondary)
                        }
                    }
                }
            }
        }

        // Indexed Document Browser
        Card(colors = CardDefaults.cardColors(containerColor = CharcoalSurface), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Indexed Knowledge Library (${documents.size} docs · ${claims.size} saved receipts)", style = MaterialTheme.typography.titleMedium)
                OutlinedTextField(
                    value = docSearch,
                    onValueChange = { docSearch = it },
                    label = { Text("Search indexed knowledge") },
                    modifier = Modifier.fillMaxWidth()
                )
                documents.filter {
                    docSearch.isBlank() || it.title.contains(docSearch, true) || it.content.contains(docSearch, true)
                }.take(8).forEach { doc ->
                    Surface(color = CharcoalElevated, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(10.dp)) {
                            Text("${doc.title} (${doc.domain})", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Text("${doc.author} · ${doc.date}", fontSize = 10.sp, color = MauveSecondary)
                            Text(doc.content.take(150), fontSize = 11.sp, color = TextSecondary)
                        }
                    }
                }
            }
        }
    }
}
