package com.example.data

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "vocabulary_words")
data class VocabularyWordEntity(
    @PrimaryKey val word: String,
    val frequency: Int = 1,
    val acceptedCount: Int = 0,
    val rejectedCount: Int = 0,
    val contextStyle: String = "general",
    val language: String = "en",
    val isPersonal: Boolean = true,
    val isSlangOrIntentional: Boolean = false,
    val definition: String = "",
    val lastUsedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "typing_mistakes")
data class TypingMistakeEntity(
    @PrimaryKey val typed: String,
    val intended: String,
    val occurrences: Int = 1,
    val rejectedCount: Int = 0,
    val autoApply: Boolean = true,
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "text_macros")
data class TextMacroEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val triggerAbbrev: String,
    val voiceTrigger: String = "",
    val category: String = "workflow",
    val description: String = "",
    val stepsJson: String,
    val requiresConfirmation: Boolean = false,
    val enabled: Boolean = true,
    val executionCount: Int = 0,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "clipboard_entries")
data class ClipboardEntryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val content: String,
    val pinned: Boolean = false,
    val category: String = "text",
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "knowledge_documents")
data class KnowledgeDocumentEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val title: String,
    val author: String,
    val date: String,
    val sourceType: String, // "local_library", "local_file", "github", "academic", "dictionary"
    val sourceLocation: String,
    val domain: String,
    val content: String,
    val entitiesCsv: String = "",
    val indexedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "verified_claims")
data class VerifiedClaimEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val claimText: String,
    val classification: String,
    val supportStatus: String,
    val summary: String,
    val evidenceJson: String,
    val unresolvedQuestions: String = "",
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "discovery_nodes")
data class DiscoveryNodeEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val label: String,
    val nodeType: String, // "concept", "word", "morpheme", "math_structure", "formula", "pattern", "claim", "source", "finding"
    val domain: String,
    val summary: String,
    val propertiesJson: String = "{}",
    val provenance: String = "User Discovery",
    val verificationStatus: String = "observed", // "verified", "observed", "tested", "disputed"
    val isNewlyDiscovered: Boolean = true,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "discovery_edges")
data class DiscoveryEdgeEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val fromNodeId: Long,
    val toNodeId: Long,
    val relationType: String,
    val correspondenceScore: Double = 0.0,
    val evidentiaryStatus: String = "observed",
    val testSummary: String = "",
    val assumptions: String = "",
    val revisionNote: String = "Initial discovery",
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "visual_recipes")
data class VisualRecipeEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val title: String,
    val category: String,
    val promptOrRules: String,
    val recipeJson: String,
    val seed: Long = 42L,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "voice_profiles")
data class VoiceProfileEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val displayName: String,
    val pitchMeanHz: Double,
    val energyMean: Double,
    val spectralCentroidHz: Double,
    val sampleCount: Int = 1,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "macro_execution_logs")
data class MacroExecutionLogEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val macroId: Long,
    val macroName: String,
    val status: String,
    val outputSummary: String,
    val timestamp: Long = System.currentTimeMillis()
)

@Entity(tableName = "knowledge_source_configs")
data class KnowledgeSourceConfigEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val sourceKind: String, // "built_in", "local_saf", "wikipedia_api", "crossref_api", "github_api"
    val endpointOrUri: String,
    val enabled: Boolean = true,
    val allowReceipts: Boolean = true,
    val allowDiscover: Boolean = true,
    val allowMath: Boolean = true,
    val docCount: Int = 0,
    val lastSyncedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "app_privacy_rules")
data class AppPrivacyRuleEntity(
    @PrimaryKey val packageName: String,
    val incognitoForced: Boolean = false,
    val disableLearning: Boolean = false,
    val disableAutoDetect: Boolean = false,
    val updatedAt: Long = System.currentTimeMillis()
)
