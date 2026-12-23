package com.example.data

import android.content.Context
import com.squareup.moshi.Moshi
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.launch

data class PrismExportBundle(
    val exportedAt: Long,
    val vocabulary: List<VocabularyWordEntity>,
    val mistakes: List<TypingMistakeEntity>,
    val macros: List<TextMacroEntity>,
    val documents: List<KnowledgeDocumentEntity>,
    val claims: List<VerifiedClaimEntity>,
    val nodes: List<DiscoveryNodeEntity>,
    val edges: List<DiscoveryEdgeEntity>,
    val visualRecipes: List<VisualRecipeEntity>
)

class PrismRepository(context: Context) {
    private val appContext = context.applicationContext
    val db = PrismDatabase.getInstance(appContext)
    val settingsStore = SettingsDataStore(appContext)
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val moshi: Moshi = Moshi.Builder()
        .addLast(KotlinJsonAdapterFactory())
        .build()

    val settingsFlow: Flow<KeyboardSettings> = settingsStore.settingsFlow
    val vocabularyFlow: Flow<List<VocabularyWordEntity>> = db.vocabularyDao().observeAll()
    val mistakesFlow: Flow<List<TypingMistakeEntity>> = db.mistakeDao().observeAll()
    val macrosFlow: Flow<List<TextMacroEntity>> = db.macroDao().observeAll()
    val macroLogsFlow: Flow<List<MacroExecutionLogEntity>> = db.macroDao().observeLogs()
    val clipboardFlow: Flow<List<ClipboardEntryEntity>> = db.clipboardDao().observeAll()
    val documentsFlow: Flow<List<KnowledgeDocumentEntity>> = db.knowledgeDao().observeDocuments()
    val verifiedClaimsFlow: Flow<List<VerifiedClaimEntity>> = db.knowledgeDao().observeVerifiedClaims()
    val sourcesFlow: Flow<List<KnowledgeSourceConfigEntity>> = db.knowledgeDao().observeSources()
    val discoveryNodesFlow: Flow<List<DiscoveryNodeEntity>> = db.discoveryDao().observeNodes()
    val discoveryEdgesFlow: Flow<List<DiscoveryEdgeEntity>> = db.discoveryDao().observeEdges()
    val visualRecipesFlow: Flow<List<VisualRecipeEntity>> = db.visualRecipeDao().observeAll()
    val voiceProfilesFlow: Flow<List<VoiceProfileEntity>> = db.voiceProfileDao().observeAll()
    val privacyRulesFlow: Flow<List<AppPrivacyRuleEntity>> = db.privacyRuleDao().observeAll()

    init {
        ioScope.launch { ensureSeeded() }
    }

    suspend fun ensureSeeded() {
        val docs = db.knowledgeDao().getDocumentsOnce()
        if (docs.isEmpty()) {
            db.knowledgeDao().insertDocuments(StarterSeedData.documents)
        }
        val sources = db.knowledgeDao().getSourcesOnce()
        if (sources.isEmpty()) {
            StarterSeedData.sources.forEach { db.knowledgeDao().upsertSource(it) }
        }
        val macros = db.macroDao().getEnabledOnce()
        if (macros.isEmpty()) {
            StarterSeedData.macros.forEach { db.macroDao().upsert(it) }
        }
        val recipes = db.visualRecipeDao().getAllOnce()
        if (recipes.isEmpty()) {
            StarterSeedData.visualRecipes.forEach { db.visualRecipeDao().upsert(it) }
        }
        val nodes = db.discoveryDao().getNodesOnce()
        if (nodes.isEmpty()) {
            val n1 = db.discoveryDao().insertNode(
                DiscoveryNodeEntity(
                    label = "Fibonacci Sequence",
                    nodeType = "math_structure",
                    domain = "Mathematics",
                    summary = "Recurrence F(n) = F(n-1) + F(n-2) whose consecutive ratios converge to the golden ratio phi (~1.618034).",
                    provenance = "Built-in Corpus",
                    verificationStatus = "verified",
                    isNewlyDiscovered = false
                )
            )
            val n2 = db.discoveryDao().insertNode(
                DiscoveryNodeEntity(
                    label = "Phyllotaxis Spiral",
                    nodeType = "pattern",
                    domain = "Biology",
                    summary = "Botanical leaf/seed arrangement exhibiting Fibonacci parastichy counts and ~137.508 degree divergence angles.",
                    provenance = "Built-in Corpus",
                    verificationStatus = "verified",
                    isNewlyDiscovered = false
                )
            )
            db.discoveryDao().insertEdge(
                DiscoveryEdgeEntity(
                    fromNodeId = n1,
                    toNodeId = n2,
                    relationType = "structural_correspondence",
                    correspondenceScore = 0.94,
                    evidentiaryStatus = "verified",
                    testSummary = "Divergence angle 360*(1 - 1/phi) = 137.50776 deg minimizes packing overlap.",
                    assumptions = "Uniform radial growth with constant plastochron."
                )
            )
        }
    }

    suspend fun recordTypedWord(word: String, style: String, language: String, learningAllowed: Boolean) {
        if (!learningAllowed || word.length < 2) return
        val clean = word.trim()
        val existing = db.vocabularyDao().findByWord(clean)
        if (existing != null) {
            db.vocabularyDao().upsert(
                existing.copy(
                    frequency = existing.frequency + 1,
                    contextStyle = style,
                    language = language,
                    lastUsedAt = System.currentTimeMillis()
                )
            )
        } else {
            db.vocabularyDao().upsert(
                VocabularyWordEntity(
                    word = clean,
                    frequency = 1,
                    contextStyle = style,
                    language = language,
                    isPersonal = true
                )
            )
        }
    }

    suspend fun recordCorrectionFeedback(typed: String, intended: String, accepted: Boolean) {
        val cleanTyped = typed.trim()
        val cleanIntended = intended.trim()
        if (cleanTyped.isEmpty() || cleanIntended.isEmpty()) return
        val existing = db.mistakeDao().findByTyped(cleanTyped)
        if (accepted) {
            db.mistakeDao().upsert(
                TypingMistakeEntity(
                    typed = cleanTyped,
                    intended = cleanIntended,
                    occurrences = (existing?.occurrences ?: 0) + 1,
                    rejectedCount = existing?.rejectedCount ?: 0,
                    autoApply = (existing?.rejectedCount ?: 0) < 2
                )
            )
            val vocab = db.vocabularyDao().findByWord(cleanIntended)
            if (vocab != null) {
                db.vocabularyDao().upsert(vocab.copy(acceptedCount = vocab.acceptedCount + 1))
            }
        } else {
            val newReject = (existing?.rejectedCount ?: 0) + 1
            db.mistakeDao().upsert(
                TypingMistakeEntity(
                    typed = cleanTyped,
                    intended = cleanIntended,
                    occurrences = existing?.occurrences ?: 0,
                    rejectedCount = newReject,
                    autoApply = false
                )
            )
            // Preserve intentional personal spelling!
            val personal = db.vocabularyDao().findByWord(cleanTyped)
            db.vocabularyDao().upsert(
                (personal ?: VocabularyWordEntity(word = cleanTyped, isPersonal = true)).copy(
                    isSlangOrIntentional = true,
                    rejectedCount = (personal?.rejectedCount ?: 0) + 1,
                    frequency = (personal?.frequency ?: 0) + 2
                )
            )
        }
    }

    suspend fun addClipboardEntry(text: String) {
        if (text.isBlank()) return
        db.clipboardDao().insert(
            ClipboardEntryEntity(
                content = text,
                category = when {
                    text.startsWith("http") -> "link"
                    text.contains("{") && text.contains("}") -> "code"
                    text.any { it in setOf('=', '+', '*', '/', '^', '∑', '∫') } -> "math"
                    else -> "text"
                }
            )
        )
    }

    suspend fun exportAllToJson(): String {
        val bundle = PrismExportBundle(
            exportedAt = System.currentTimeMillis(),
            vocabulary = db.vocabularyDao().getAllOnce(),
            mistakes = db.mistakeDao().getAllOnce(),
            macros = db.macroDao().getEnabledOnce(),
            documents = db.knowledgeDao().getDocumentsOnce(),
            claims = db.knowledgeDao().getVerifiedClaimsOnce(),
            nodes = db.discoveryDao().getNodesOnce(),
            edges = db.discoveryDao().getEdgesOnce(),
            visualRecipes = db.visualRecipeDao().getAllOnce()
        )
        return moshi.adapter(PrismExportBundle::class.java).indent("  ").toJson(bundle)
    }

    suspend fun importBundleJson(json: String): Result<Int> = runCatching {
        val bundle = moshi.adapter(PrismExportBundle::class.java).fromJson(json)
            ?: error("Invalid export JSON")
        var imported = 0
        bundle.vocabulary.forEach { db.vocabularyDao().upsert(it); imported++ }
        bundle.mistakes.forEach { db.mistakeDao().upsert(it); imported++ }
        bundle.macros.forEach { db.macroDao().upsert(it.copy(id = 0)); imported++ }
        bundle.documents.forEach { db.knowledgeDao().insertDocument(it.copy(id = 0)); imported++ }
        bundle.visualRecipes.forEach { db.visualRecipeDao().upsert(it.copy(id = 0)); imported++ }
        bundle.nodes.forEach { db.discoveryDao().insertNode(it.copy(id = 0)); imported++ }
        imported
    }
}

object StarterSeedData {
    val sources = listOf(
        KnowledgeSourceConfigEntity(
            name = "Prism Offline Reference Corpus",
            sourceKind = "built_in",
            endpointOrUri = "internal://corpus",
            enabled = true,
            allowReceipts = true,
            allowDiscover = true,
            allowMath = true,
            docCount = 8
        ),
        KnowledgeSourceConfigEntity(
            name = "Wikipedia REST Summary API",
            sourceKind = "wikipedia_api",
            endpointOrUri = "https://en.wikipedia.org/api/rest_v1/page/summary/",
            enabled = false,
            allowReceipts = true,
            allowDiscover = true,
            allowMath = false,
            docCount = 0
        ),
        KnowledgeSourceConfigEntity(
            name = "Crossref Academic Works API",
            sourceKind = "crossref_api",
            endpointOrUri = "https://api.crossref.org/works",
            enabled = false,
            allowReceipts = true,
            allowDiscover = true,
            allowMath = true,
            docCount = 0
        ),
        KnowledgeSourceConfigEntity(
            name = "GitHub Public Repository Search",
            sourceKind = "github_api",
            endpointOrUri = "https://api.github.com/search/repositories",
            enabled = false,
            allowReceipts = true,
            allowDiscover = false,
            allowMath = false,
            docCount = 0
        )
    )

    val documents = listOf(
        KnowledgeDocumentEntity(
            title = "Speed of Light in Vacuum (CODATA 2022)",
            author = "NIST / BIPM",
            date = "2022",
            sourceType = "academic",
            sourceLocation = "https://physics.nist.gov/cgi-bin/cuu/Value?c",
            domain = "Physics",
            content = "The speed of light in vacuum, denoted c, is defined as an exact constant equal to 299,792,458 meters per second (approximately 300,000 km/s). Since the 2019 SI redefinition, the meter is defined in terms of c and the second.",
            entitiesCsv = "speed of light,c,299792458 m/s,NIST,SI meter"
        ),
        KnowledgeDocumentEntity(
            title = "Euler's Identity and Complex Exponential",
            author = "Leonhard Euler (Introductio in analysin infinitorum)",
            date = "1748",
            sourceType = "academic",
            sourceLocation = "internal://math/euler-identity",
            domain = "Mathematics",
            content = "Euler's formula states that e^(i*x) = cos(x) + i*sin(x) for any real number x. Evaluating at x = pi yields Euler's identity e^(i*pi) + 1 = 0, linking five fundamental constants: e, i, pi, 1, and 0.",
            entitiesCsv = "Euler's identity,e,pi,i,complex exponential"
        ),
        KnowledgeDocumentEntity(
            title = "Earth Mean Orbital Period and Axial Tilt",
            author = "IAU Astronomical Almanac",
            date = "2024",
            sourceType = "academic",
            sourceLocation = "internal://astronomy/earth-orbit",
            domain = "Astronomy",
            content = "Earth orbits the Sun at a mean distance of 1 AU (149,597,870.7 km) with a sidereal orbital period of 365.256 days and a tropical year of 365.2422 days. Its axial obliquity is approximately 23.439 degrees.",
            entitiesCsv = "Earth,orbit,AU,365.25 days,axial tilt,23.44 degrees"
        ),
        KnowledgeDocumentEntity(
            title = "Water Phase Transitions at Standard Atmospheric Pressure",
            author = "IAPWS Reference",
            date = "2018",
            sourceType = "academic",
            sourceLocation = "internal://chemistry/water-phases",
            domain = "Chemistry",
            content = "At standard atmospheric pressure (101.325 kPa), pure liquid water freezes at 0 degrees Celsius (273.15 K) and boils at 99.974 degrees Celsius (commonly rounded to 100 C or 212 F). Maximum density occurs near 3.98 C.",
            entitiesCsv = "water,boiling point,100 C,freezing point,0 C,101.325 kPa"
        ),
        KnowledgeDocumentEntity(
            title = "Pythagorean Theorem and Euclidean Metric",
            author = "Euclid (Elements Book I, Prop. 47)",
            date = "-300",
            sourceType = "academic",
            sourceLocation = "internal://math/pythagoras",
            domain = "Geometry",
            content = "In any right-angled triangle in Euclidean space, the square of the hypotenuse c equals the sum of the squares of the legs a and b: a^2 + b^2 = c^2. On curved surfaces (spherical or hyperbolic), this relation requires curvature correction.",
            entitiesCsv = "Pythagorean theorem,right triangle,hypotenuse,Euclidean geometry"
        ),
        KnowledgeDocumentEntity(
            title = "Golden Ratio and Fibonacci Convergence",
            author = "Fibonacci (Liber Abaci) & Kepler",
            date = "1611",
            sourceType = "academic",
            sourceLocation = "internal://math/fibonacci-phi",
            domain = "Mathematics",
            content = "The Fibonacci sequence F(0)=0, F(1)=1, F(n)=F(n-1)+F(n-2) satisfies lim F(n+1)/F(n) = phi = (1 + sqrt(5))/2 ≈ 1.6180339887. Spiral phyllotaxis in sunflowers and pinecones frequently manifests adjacent Fibonacci parastichy numbers.",
            entitiesCsv = "Fibonacci,golden ratio,phi,1.618,phyllotaxis"
        ),
        KnowledgeDocumentEntity(
            title = "Etymology of 'Algorithm' and 'Algebra'",
            author = "Oxford / Classical Arabic Philology",
            date = "2020",
            sourceType = "dictionary",
            sourceLocation = "internal://etymo/arabic-math-loans",
            domain = "Linguistics",
            content = "The English word 'algorithm' derives via Medieval Latin algorismus from the nisba of 9th-century mathematician Muhammad ibn Musa al-Khwarizmi. 'Algebra' enters via Latin algebra from Arabic al-jabr ('reunion of broken parts') in al-Khwarizmi's Kitab al-Jabr.",
            entitiesCsv = "algorithm,algebra,al-Khwarizmi,al-jabr,Arabic,etymology"
        ),
        KnowledgeDocumentEntity(
            title = "HTTP Status Codes and REST Semantics (RFC 9110)",
            author = "IETF HTTP Working Group",
            date = "2022",
            sourceType = "official_docs",
            sourceLocation = "https://www.rfc-editor.org/rfc/rfc9110",
            domain = "Computer Science",
            content = "HTTP status codes classify responses: 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 429 Too Many Requests, and 500 Internal Server Error. GET and HEAD are safe and idempotent; PUT and DELETE are idempotent.",
            entitiesCsv = "HTTP,RFC 9110,REST,404,200,idempotent"
        )
    )

    val macros = listOf(
        TextMacroEntity(
            name = "Timestamped Research Note",
            triggerAbbrev = ";note",
            voiceTrigger = "insert research note",
            category = "workflow",
            description = "Inserts a structured research timestamp header",
            stepsJson = """[{"type":"INSERT_TEXT","value":"[Research Note · {{DATE}} {{TIME}}]\nClaim: \nEvidence: \nStatus: "}]"""
        ),
        TextMacroEntity(
            name = "Solve & Append Math",
            triggerAbbrev = ";calc",
            voiceTrigger = "calculate clipboard",
            category = "math",
            description = "Evaluates current clipboard or selection as a mathematical expression",
            stepsJson = """[{"type":"MATH_EVAL","value":"{{INPUT}}"},{"type":"INSERT_TEXT","value":" = {{RESULT}}"}]"""
        ),
        TextMacroEntity(
            name = "Diplomatic Reframe",
            triggerAbbrev = ";dip",
            voiceTrigger = "make diplomatic",
            category = "linguistic",
            description = "Reframes current text diplomatically while preserving intent",
            stepsJson = """[{"type":"REPHRASE","value":"Diplomatic"}]"""
        ),
        TextMacroEntity(
            name = "Verify & Cite Receipts",
            triggerAbbrev = ";cite",
            voiceTrigger = "verify claim",
            category = "receipts",
            description = "Searches local knowledge library for the current sentence and appends citation",
            stepsJson = """[{"type":"RECEIPTS_VERIFY","value":"{{INPUT}}"},{"type":"INSERT_TEXT","value":"\n{{CITATION}}"}]"""
        )
    )

    val visualRecipes = listOf(
        VisualRecipeEntity(
            title = "Phyllotaxis Golden Spiral",
            category = "Fractals & Symmetry",
            promptOrRules = "draw golden spiral phyllotaxis 144 nodes",
            recipeJson = """{"kind":"PHYLLOTAXIS","count":144,"angleDeg":137.508,"scale":1.0,"palette":"ultraviolet"}""",
            seed = 137L
        ),
        VisualRecipeEntity(
            title = "Recursive Fractal Tree",
            category = "L-Systems & Fractals",
            promptOrRules = "fractal tree depth 7 angle 26",
            recipeJson = """{"kind":"LSYSTEM_TREE","depth":7,"angleDeg":26.0,"decay":0.72,"palette":"cyan"}""",
            seed = 72L
        ),
        VisualRecipeEntity(
            title = "3D Rotating Icosahedron",
            category = "Parametric 3D",
            promptOrRules = "3d icosahedron wireframe",
            recipeJson = """{"kind":"MESH_3D","shape":"icosahedron","rotX":0.45,"rotY":0.75,"palette":"ultraviolet"}""",
            seed = 20L
        ),
        VisualRecipeEntity(
            title = "Rule 30 Cellular Automaton",
            category = "Cellular Automata",
            promptOrRules = "cellular automaton rule 30 rows 32",
            recipeJson = """{"kind":"CELLULAR_AUTOMATON","rule":30,"rows":32,"palette":"mauve"}""",
            seed = 30L
        )
    )
}
