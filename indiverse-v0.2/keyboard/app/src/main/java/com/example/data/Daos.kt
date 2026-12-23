package com.example.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface VocabularyDao {
    @Query("SELECT * FROM vocabulary_words ORDER BY frequency DESC, lastUsedAt DESC")
    fun observeAll(): Flow<List<VocabularyWordEntity>>

    @Query("SELECT * FROM vocabulary_words ORDER BY frequency DESC")
    suspend fun getAllOnce(): List<VocabularyWordEntity>

    @Query("SELECT * FROM vocabulary_words WHERE word = :word LIMIT 1")
    suspend fun findByWord(word: String): VocabularyWordEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: VocabularyWordEntity)

    @Query("DELETE FROM vocabulary_words WHERE word = :word")
    suspend fun deleteWord(word: String)

    @Query("DELETE FROM vocabulary_words WHERE isPersonal = 1")
    suspend fun clearPersonalWords()
}

@Dao
interface MistakeDao {
    @Query("SELECT * FROM typing_mistakes ORDER BY occurrences DESC")
    fun observeAll(): Flow<List<TypingMistakeEntity>>

    @Query("SELECT * FROM typing_mistakes")
    suspend fun getAllOnce(): List<TypingMistakeEntity>

    @Query("SELECT * FROM typing_mistakes WHERE typed = :typed LIMIT 1")
    suspend fun findByTyped(typed: String): TypingMistakeEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: TypingMistakeEntity)

    @Query("DELETE FROM typing_mistakes WHERE typed = :typed")
    suspend fun deleteByTyped(typed: String)

    @Query("DELETE FROM typing_mistakes")
    suspend fun clearAll()
}

@Dao
interface MacroDao {
    @Query("SELECT * FROM text_macros ORDER BY executionCount DESC, id ASC")
    fun observeAll(): Flow<List<TextMacroEntity>>

    @Query("SELECT * FROM text_macros WHERE enabled = 1")
    suspend fun getEnabledOnce(): List<TextMacroEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(macro: TextMacroEntity): Long

    @Query("DELETE FROM text_macros WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("SELECT * FROM macro_execution_logs ORDER BY timestamp DESC LIMIT 100")
    fun observeLogs(): Flow<List<MacroExecutionLogEntity>>

    @Insert
    suspend fun insertLog(log: MacroExecutionLogEntity)
}

@Dao
interface ClipboardDao {
    @Query("SELECT * FROM clipboard_entries ORDER BY pinned DESC, createdAt DESC LIMIT 100")
    fun observeAll(): Flow<List<ClipboardEntryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(entry: ClipboardEntryEntity)

    @Update
    suspend fun update(entry: ClipboardEntryEntity)

    @Query("DELETE FROM clipboard_entries WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("DELETE FROM clipboard_entries WHERE pinned = 0")
    suspend fun clearUnpinned()
}

@Dao
interface KnowledgeDao {
    @Query("SELECT * FROM knowledge_documents ORDER BY indexedAt DESC")
    fun observeDocuments(): Flow<List<KnowledgeDocumentEntity>>

    @Query("SELECT * FROM knowledge_documents")
    suspend fun getDocumentsOnce(): List<KnowledgeDocumentEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertDocument(doc: KnowledgeDocumentEntity): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertDocuments(docs: List<KnowledgeDocumentEntity>)

    @Query("DELETE FROM knowledge_documents WHERE id = :id")
    suspend fun deleteDocument(id: Long)

    @Query("SELECT * FROM verified_claims ORDER BY createdAt DESC")
    fun observeVerifiedClaims(): Flow<List<VerifiedClaimEntity>>

    @Query("SELECT * FROM verified_claims ORDER BY createdAt DESC")
    suspend fun getVerifiedClaimsOnce(): List<VerifiedClaimEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertVerifiedClaim(claim: VerifiedClaimEntity): Long

    @Query("SELECT * FROM knowledge_source_configs ORDER BY id ASC")
    fun observeSources(): Flow<List<KnowledgeSourceConfigEntity>>

    @Query("SELECT * FROM knowledge_source_configs")
    suspend fun getSourcesOnce(): List<KnowledgeSourceConfigEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSource(source: KnowledgeSourceConfigEntity): Long

    @Query("DELETE FROM knowledge_source_configs WHERE id = :id")
    suspend fun deleteSource(id: Long)
}

@Dao
interface DiscoveryDao {
    @Query("SELECT * FROM discovery_nodes ORDER BY createdAt DESC")
    fun observeNodes(): Flow<List<DiscoveryNodeEntity>>

    @Query("SELECT * FROM discovery_nodes")
    suspend fun getNodesOnce(): List<DiscoveryNodeEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertNode(node: DiscoveryNodeEntity): Long

    @Query("DELETE FROM discovery_nodes WHERE id = :id")
    suspend fun deleteNode(id: Long)

    @Query("SELECT * FROM discovery_edges ORDER BY createdAt DESC")
    fun observeEdges(): Flow<List<DiscoveryEdgeEntity>>

    @Query("SELECT * FROM discovery_edges")
    suspend fun getEdgesOnce(): List<DiscoveryEdgeEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertEdge(edge: DiscoveryEdgeEntity): Long

    @Query("DELETE FROM discovery_edges WHERE id = :id")
    suspend fun deleteEdge(id: Long)
}

@Dao
interface VisualRecipeDao {
    @Query("SELECT * FROM visual_recipes ORDER BY createdAt DESC")
    fun observeAll(): Flow<List<VisualRecipeEntity>>

    @Query("SELECT * FROM visual_recipes ORDER BY createdAt DESC")
    suspend fun getAllOnce(): List<VisualRecipeEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(recipe: VisualRecipeEntity): Long

    @Query("DELETE FROM visual_recipes WHERE id = :id")
    suspend fun deleteById(id: Long)
}

@Dao
interface VoiceProfileDao {
    @Query("SELECT * FROM voice_profiles ORDER BY displayName ASC")
    fun observeAll(): Flow<List<VoiceProfileEntity>>

    @Query("SELECT * FROM voice_profiles")
    suspend fun getAllOnce(): List<VoiceProfileEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(profile: VoiceProfileEntity): Long

    @Query("DELETE FROM voice_profiles WHERE id = :id")
    suspend fun deleteById(id: Long)
}

@Dao
interface PrivacyRuleDao {
    @Query("SELECT * FROM app_privacy_rules ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<AppPrivacyRuleEntity>>

    @Query("SELECT * FROM app_privacy_rules WHERE packageName = :pkg LIMIT 1")
    suspend fun findByPackage(pkg: String): AppPrivacyRuleEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(rule: AppPrivacyRuleEntity)

    @Query("DELETE FROM app_privacy_rules WHERE packageName = :pkg")
    suspend fun deleteByPackage(pkg: String)
}
