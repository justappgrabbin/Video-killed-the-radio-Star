package com.example.data

// JVM-only data adapters; original Android Room entities are unchanged.
data class VocabularyWordEntity(
    val word: String,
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

data class TypingMistakeEntity(
    val typed: String,
    val intended: String,
    val occurrences: Int = 1,
    val rejectedCount: Int = 0,
    val autoApply: Boolean = true,
    val updatedAt: Long = System.currentTimeMillis()
)

data class DiscoveryNodeEntity(
    val id: Long = 0,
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

data class DiscoveryEdgeEntity(
    val id: Long = 0,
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

