package com.example.ime

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.inputmethodservice.InputMethodService
import android.net.Uri
import android.os.Build
import android.text.InputType
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import androidx.compose.runtime.getValue
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.core.view.inputmethod.EditorInfoCompat
import androidx.core.view.inputmethod.InputConnectionCompat
import androidx.core.view.inputmethod.InputContentInfoCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.lifecycle.setViewTreeViewModelStoreOwner
import androidx.savedstate.SavedStateRegistry
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import com.example.MainActivity
import com.example.data.PrismRepository
import com.example.engine.visual.VisualExporter
import com.example.ime.ui.ImeKeyboardShell
import com.example.ui.theme.AccentPreset
import com.example.ui.theme.PrismKeysTheme
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

class PrismKeysImeService :
    InputMethodService(),
    LifecycleOwner,
    ViewModelStoreOwner,
    SavedStateRegistryOwner,
    ImeHostBridge {

    private val lifecycleRegistry = LifecycleRegistry(this)
    private val store = ViewModelStore()
    private val savedStateController = SavedStateRegistryController.create(this)
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private lateinit var repository: PrismRepository
    private lateinit var stateHolder: ImeStateHolder
    private var acceptedMimeTypes: Array<String> = emptyArray()
    private var clipboardListener: ClipboardManager.OnPrimaryClipChangedListener? = null

    override val lifecycle: Lifecycle get() = lifecycleRegistry
    override val viewModelStore: ViewModelStore get() = store
    override val savedStateRegistry: SavedStateRegistry get() = savedStateController.savedStateRegistry

    override fun onCreate() {
        super.onCreate()
        savedStateController.performRestore(null)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_CREATE)

        repository = PrismRepository(applicationContext)
        stateHolder = ImeStateHolder(applicationContext, repository).apply {
            hostBridge = this@PrismKeysImeService
        }
        registerClipboardMonitor()
    }

    override fun onCreateInputView(): View {
        val decor = window?.window?.decorView
        if (decor != null) {
            decor.setViewTreeLifecycleOwner(this)
            decor.setViewTreeViewModelStoreOwner(this)
            decor.setViewTreeSavedStateRegistryOwner(this)
        }
        return ComposeView(this).apply {
            setViewTreeLifecycleOwner(this@PrismKeysImeService)
            setViewTreeViewModelStoreOwner(this@PrismKeysImeService)
            setViewTreeSavedStateRegistryOwner(this@PrismKeysImeService)
            setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)
            setContent {
                val settings by stateHolder.settings.collectAsStateWithLifecycle()
                PrismKeysTheme(
                    accentPreset = AccentPreset.fromId(settings.accentId),
                    darkTheme = settings.darkTheme
                ) {
                    ImeKeyboardShell(stateHolder = stateHolder)
                }
            }
        }
    }

    override fun onEvaluateFullscreenMode(): Boolean = false

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_START)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_RESUME)

        acceptedMimeTypes = info?.let { EditorInfoCompat.getContentMimeTypes(it) } ?: emptyArray()
        val isPassword = isSecurePasswordField(info)
        val pkg = info?.packageName.orEmpty()

        serviceScope.launch {
            val appRule = if (pkg.isNotEmpty()) repository.db.privacyRuleDao().findByPackage(pkg) else null
            val forcedIncognito = isPassword || (appRule?.incognitoForced == true)
            val before = currentInputConnection?.getTextBeforeCursor(400, 0)?.toString().orEmpty()
            val selected = currentInputConnection?.getSelectedText(0)?.toString().orEmpty()
            stateHolder.updateEditorContext(pkg, forcedIncognito, before, selected)
        }
    }

    override fun onUpdateSelection(
        oldSelStart: Int,
        oldSelEnd: Int,
        newSelStart: Int,
        newSelEnd: Int,
        candidatesStart: Int,
        candidatesEnd: Int
    ) {
        super.onUpdateSelection(oldSelStart, oldSelEnd, newSelStart, newSelEnd, candidatesStart, candidatesEnd)
        val before = currentInputConnection?.getTextBeforeCursor(400, 0)?.toString().orEmpty()
        val selected = currentInputConnection?.getSelectedText(0)?.toString().orEmpty()
        stateHolder.updateEditorContext(stateHolder.currentPackage.value, stateHolder.isSecureField.value, before, selected)
    }

    override fun onFinishInputView(finishingInput: Boolean) {
        super.onFinishInputView(finishingInput)
        stateHolder.voiceEngine.stopListening()
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_PAUSE)
    }

    override fun onDestroy() {
        unregisterClipboardMonitor()
        stateHolder.destroy()
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_STOP)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_DESTROY)
        store.clear()
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun isSecurePasswordField(info: EditorInfo?): Boolean {
        if (info == null) return false
        val cls = info.inputType and InputType.TYPE_MASK_CLASS
        val variation = info.inputType and InputType.TYPE_MASK_VARIATION
        return when (cls) {
            InputType.TYPE_CLASS_TEXT -> variation in setOf(
                InputType.TYPE_TEXT_VARIATION_PASSWORD,
                InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD,
                InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
            )
            InputType.TYPE_CLASS_NUMBER -> variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD
            else -> false
        }
    }

    private fun registerClipboardMonitor() {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        val listener = ClipboardManager.OnPrimaryClipChangedListener {
            if (stateHolder.isSecureField.value || stateHolder.settings.value.incognitoMode) return@OnPrimaryClipChangedListener
            val item = cm.primaryClip?.getItemAt(0)?.coerceToText(this)?.toString()
            if (!item.isNullOrBlank()) {
                serviceScope.launch { repository.addClipboardEntry(item) }
            }
        }
        clipboardListener = listener
        runCatching { cm.addPrimaryClipChangedListener(listener) }
    }

    private fun unregisterClipboardMonitor() {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        clipboardListener?.let { runCatching { cm.removePrimaryClipChangedListener(it) } }
    }

    // ---- ImeHostBridge implementation ----
    override fun commitText(text: String) {
        currentInputConnection?.commitText(text, 1)
    }

    override fun deleteBackward(count: Int) {
        val ic = currentInputConnection ?: return
        val selected = ic.getSelectedText(0)
        if (!selected.isNullOrEmpty()) {
            ic.commitText("", 1)
        } else {
            ic.deleteSurroundingText(count, 0)
        }
    }

    override fun replaceWordBeforeCursor(oldWord: String, newWord: String) {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(oldWord.length + 4, 0)?.toString().orEmpty()
        val idx = before.lastIndexOf(oldWord)
        if (idx >= 0) {
            val charsAfter = before.length - idx
            ic.beginBatchEdit()
            ic.deleteSurroundingText(charsAfter, 0)
            ic.commitText(newWord, 1)
            ic.endBatchEdit()
        } else {
            ic.commitText(newWord, 1)
        }
    }

    override fun replaceAllOrSelection(newText: String) {
        val ic = currentInputConnection ?: return
        val selected = ic.getSelectedText(0)
        ic.beginBatchEdit()
        if (!selected.isNullOrEmpty()) {
            ic.commitText(newText, 1)
        } else {
            val before = ic.getTextBeforeCursor(2000, 0)?.length ?: 0
            val after = ic.getTextAfterCursor(2000, 0)?.length ?: 0
            ic.deleteSurroundingText(before, after)
            ic.commitText(newText, 1)
        }
        ic.endBatchEdit()
    }

    override fun sendEnterOrAction() {
        val ic = currentInputConnection ?: return
        val action = currentInputEditorInfo?.imeOptions?.and(EditorInfo.IME_MASK_ACTION) ?: EditorInfo.IME_ACTION_NONE
        if (action != EditorInfo.IME_ACTION_NONE && action != EditorInfo.IME_ACTION_UNSPECIFIED &&
            (currentInputEditorInfo?.inputType ?: 0) and InputType.TYPE_TEXT_FLAG_MULTI_LINE == 0
        ) {
            ic.performEditorAction(action)
        } else {
            ic.commitText("\n", 1)
        }
    }

    override fun moveCursor(delta: Int) {
        val ic = currentInputConnection ?: return
        val keyCode = if (delta < 0) KeyEvent.KEYCODE_DPAD_LEFT else KeyEvent.KEYCODE_DPAD_RIGHT
        repeat(kotlin.math.abs(delta)) {
            ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, keyCode))
            ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, keyCode))
        }
    }

    override fun selectAll() {
        currentInputConnection?.performContextMenuAction(android.R.id.selectAll)
    }

    override fun copySelectionOrAll() {
        val ic = currentInputConnection ?: return
        val selected = ic.getSelectedText(0)?.toString()
        val text = if (!selected.isNullOrEmpty()) selected else ic.getTextBeforeCursor(1000, 0)?.toString().orEmpty()
        if (text.isNotEmpty()) {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("PrismKeys", text))
        }
    }

    override fun undoHostText() {
        currentInputConnection?.performContextMenuAction(android.R.id.undo)
    }

    override fun redoHostText() {
        currentInputConnection?.performContextMenuAction(android.R.id.redo)
    }

    override fun switchToNextIme() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            switchToNextInputMethod(false)
        } else {
            showImePicker()
        }
    }

    override fun showImePicker() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.showInputMethodPicker()
    }

    override fun commitVisualContent(bytes: ByteArray, mimeType: String, fileName: String, description: String): Boolean {
        val ic = currentInputConnection ?: return false
        val info = currentInputEditorInfo ?: return false
        val supportsMime = acceptedMimeTypes.any { accepted ->
            accepted == "*/*" || accepted == mimeType || (accepted.endsWith("/*") && mimeType.startsWith(accepted.removeSuffix("*")))
        }
        if (!supportsMime) return false

        return runCatching {
            val uri = VisualExporter.writeCacheFileAndGetUri(this, fileName, bytes)
            val contentInfo = InputContentInfoCompat(uri, android.content.ClipDescription(description, arrayOf(mimeType)), null)
            val flags = InputConnectionCompat.INPUT_CONTENT_GRANT_READ_URI_PERMISSION
            InputConnectionCompat.commitContent(ic, info, contentInfo, flags, null)
        }.getOrDefault(false)
    }

    override fun shareFileOrText(uri: Uri?, mimeType: String, text: String?) {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            if (uri != null) {
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            if (text != null) putExtra(Intent.EXTRA_TEXT, text)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching {
            startActivity(Intent.createChooser(intent, "Share from Prism Keys").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    override fun openExternalUrl(url: String) {
        val safeUrl = if (url.startsWith("http://") || url.startsWith("https://")) url else "https://$url"
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { startActivity(intent) }
    }

    override fun openCompanionSettings() {
        val intent = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { startActivity(intent) }
    }
}
