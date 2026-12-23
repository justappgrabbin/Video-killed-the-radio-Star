package com.example.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        VocabularyWordEntity::class,
        TypingMistakeEntity::class,
        TextMacroEntity::class,
        ClipboardEntryEntity::class,
        KnowledgeDocumentEntity::class,
        VerifiedClaimEntity::class,
        DiscoveryNodeEntity::class,
        DiscoveryEdgeEntity::class,
        VisualRecipeEntity::class,
        VoiceProfileEntity::class,
        MacroExecutionLogEntity::class,
        KnowledgeSourceConfigEntity::class,
        AppPrivacyRuleEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class PrismDatabase : RoomDatabase() {
    abstract fun vocabularyDao(): VocabularyDao
    abstract fun mistakeDao(): MistakeDao
    abstract fun macroDao(): MacroDao
    abstract fun clipboardDao(): ClipboardDao
    abstract fun knowledgeDao(): KnowledgeDao
    abstract fun discoveryDao(): DiscoveryDao
    abstract fun visualRecipeDao(): VisualRecipeDao
    abstract fun voiceProfileDao(): VoiceProfileDao
    abstract fun privacyRuleDao(): PrivacyRuleDao

    companion object {
        @Volatile
        private var INSTANCE: PrismDatabase? = null

        fun getInstance(context: Context): PrismDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    PrismDatabase::class.java,
                    "prism_keys_local.db"
                )
                    .fallbackToDestructiveMigration(dropAllTables = true)
                    .build()
                    .also { INSTANCE = it }
            }
        }
    }
}
