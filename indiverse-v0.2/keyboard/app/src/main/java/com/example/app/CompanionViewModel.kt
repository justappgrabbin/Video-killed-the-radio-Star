package com.example.app

import android.app.Application
import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.*
import com.example.engine.automation.AutomationEngine
import com.example.engine.automation.MacroStep
import com.example.ime.PrismKeysImeService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class ImeActivationStatus(
    val isEnabledInSystem: Boolean = false,
    val isSelectedAsDefault: Boolean = false
)

class CompanionViewModel(application: Application) : AndroidViewModel(application) {
    val repository = PrismRepository(application)
    val automationEngine = AutomationEngine()

    private val _imeStatus = MutableStateFlow(ImeActivationStatus())
    val imeStatus: StateFlow<ImeActivationStatus> = _imeStatus.asStateFlow()

    private val _statusBanner = MutableStateFlow("")
    val statusBanner: StateFlow<String> = _statusBanner.asStateFlow()

    val settings = repository.settingsFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), KeyboardSettings())
    val vocabulary = repository.vocabularyFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val mistakes = repository.mistakesFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val macros = repository.macrosFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val macroLogs = repository.macroLogsFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val documents = repository.documentsFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val claims = repository.verifiedClaimsFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val sources = repository.sourcesFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val nodes = repository.discoveryNodesFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val edges = repository.discoveryEdgesFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val visualRecipes = repository.visualRecipesFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())
    val privacyRules = repository.privacyRulesFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    init {
        refreshImeStatus()
    }

    fun refreshImeStatus() {
        val ctx = getApplication<Application>()
        val imm = ctx.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        val expectedComponent = ComponentName(ctx, PrismKeysImeService::class.java)
        val enabled = imm?.enabledInputMethodList?.any { it.component == expectedComponent } == true
        val currentDefault = runCatching {
            Settings.Secure.getString(ctx.contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD)
        }.getOrNull().orEmpty()
        val isSelected = currentDefault == expectedComponent.flattenToShortString() ||
            currentDefault == expectedComponent.flattenToString()
        _imeStatus.value = ImeActivationStatus(enabled, isSelected)
    }

    fun updateSettings(transform: (KeyboardSettings) -> KeyboardSettings) {
        viewModelScope.launch { repository.settingsStore.update(transform) }
    }

    fun addDocument(title: String, author: String, domain: String, content: String) {
        if (title.isBlank() || content.isBlank()) return
        viewModelScope.launch {
            repository.db.knowledgeDao().insertDocument(
                KnowledgeDocumentEntity(
                    title = title.trim(),
                    author = author.ifBlank { "User" },
                    date = "Local",
                    sourceType = "local_library",
                    sourceLocation = "internal://user-notes",
                    domain = domain.ifBlank { "General" },
                    content = content.trim()
                )
            )
            _statusBanner.value = "Indexed '$title' into offline knowledge library."
        }
    }

    fun importLocalDocumentFromUri(uri: Uri) {
        viewModelScope.launch(Dispatchers.IO) {
            runCatching {
                val ctx = getApplication<Application>()
                val text = ctx.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }.orEmpty()
                if (text.isNotBlank()) {
                    val name = uri.lastPathSegment?.substringAfterLast('/') ?: "Imported Document"
                    repository.db.knowledgeDao().insertDocument(
                        KnowledgeDocumentEntity(
                            title = name,
                            author = "Local Device File",
                            date = "Imported",
                            sourceType = "local_file",
                            sourceLocation = uri.toString(),
                            domain = "Imported",
                            content = text.take(24000)
                        )
                    )
                    _statusBanner.value = "Imported '$name' (${text.length} chars) into local index."
                }
            }.onFailure {
                _statusBanner.value = "Could not read file: ${it.message}"
            }
        }
    }

    fun toggleSource(src: KnowledgeSourceConfigEntity, enabled: Boolean) {
        viewModelScope.launch {
            repository.db.knowledgeDao().upsertSource(src.copy(enabled = enabled))
        }
    }

    fun addCustomWord(word: String, definition: String) {
        if (word.isBlank()) return
        viewModelScope.launch {
            repository.db.vocabularyDao().upsert(
                VocabularyWordEntity(
                    word = word.trim(),
                    frequency = 10,
                    isPersonal = true,
                    isSlangOrIntentional = true,
                    definition = definition.trim()
                )
            )
            _statusBanner.value = "Added '$word' to personal dictionary."
        }
    }

    fun deleteWord(word: String) {
        viewModelScope.launch { repository.db.vocabularyDao().deleteWord(word) }
    }

    fun deleteMistake(typed: String) {
        viewModelScope.launch { repository.db.mistakeDao().deleteByTyped(typed) }
    }

    fun clearPersonalLearning() {
        viewModelScope.launch {
            repository.db.vocabularyDao().clearPersonalWords()
            repository.db.mistakeDao().clearAll()
            _statusBanner.value = "Cleared personal learned vocabulary and correction history."
        }
    }

    fun saveMacro(name: String, trigger: String, voiceTrigger: String, description: String, steps: List<MacroStep>, requiresConfirm: Boolean) {
        if (name.isBlank() || steps.isEmpty()) return
        viewModelScope.launch {
            repository.db.macroDao().upsert(
                TextMacroEntity(
                    name = name.trim(),
                    triggerAbbrev = trigger.trim(),
                    voiceTrigger = voiceTrigger.trim(),
                    description = description.trim(),
                    stepsJson = automationEngine.serializeSteps(steps),
                    requiresConfirmation = requiresConfirm
                )
            )
            _statusBanner.value = "Saved macro '$name'."
        }
    }

    fun deleteMacro(id: Long) {
        viewModelScope.launch { repository.db.macroDao().deleteById(id) }
    }

    fun addPrivacyRule(pkg: String, incognito: Boolean, disableLearn: Boolean) {
        if (pkg.isBlank()) return
        viewModelScope.launch {
            repository.db.privacyRuleDao().upsert(
                AppPrivacyRuleEntity(
                    packageName = pkg.trim(),
                    incognitoForced = incognito,
                    disableLearning = disableLearn,
                    disableAutoDetect = incognito
                )
            )
        }
    }

    fun deletePrivacyRule(pkg: String) {
        viewModelScope.launch { repository.db.privacyRuleDao().deleteByPackage(pkg) }
    }

    fun deleteRecipe(id: Long) {
        viewModelScope.launch { repository.db.visualRecipeDao().deleteById(id) }
    }

    fun exportProfileToUri(uri: Uri) {
        viewModelScope.launch(Dispatchers.IO) {
            runCatching {
                val json = repository.exportAllToJson()
                getApplication<Application>().contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(json.toByteArray(Charsets.UTF_8))
                }
                _statusBanner.value = "Exported full Prism Keys profile, macros, and graph to JSON."
            }.onFailure {
                _statusBanner.value = "Export failed: ${it.message}"
            }
        }
    }

    fun importProfileFromUri(uri: Uri) {
        viewModelScope.launch(Dispatchers.IO) {
            runCatching {
                val json = getApplication<Application>().contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }.orEmpty()
                val res = repository.importBundleJson(json)
                res.onSuccess { count -> _statusBanner.value = "Imported $count items from backup." }
                    .onFailure { _statusBanner.value = "Import error: ${it.message}" }
            }
        }
    }
}
