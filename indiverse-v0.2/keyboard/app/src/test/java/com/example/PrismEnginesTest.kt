package com.example

import com.example.data.KnowledgeDocumentEntity
import com.example.data.StarterSeedData
import com.example.data.TypingMistakeEntity
import com.example.data.VocabularyWordEntity
import com.example.engine.automation.AutomationEngine
import com.example.engine.clarity.ClarityEngine
import com.example.engine.clarity.MisunderstandingCategory
import com.example.engine.dev.DevLanguage
import com.example.engine.dev.DeveloperEngine
import com.example.engine.discovery.DiscoveryCoordinator
import com.example.engine.etymology.EtymologyEngine
import com.example.engine.etymology.MorphologicalSystem
import com.example.engine.linguistic.LinguisticEngine
import com.example.engine.math.MathEngine
import com.example.engine.pattern.PatternEngine
import com.example.engine.receipts.ClaimType
import com.example.engine.receipts.ReceiptsEngine
import com.example.engine.receipts.SupportStatus
import com.example.engine.rephrase.RephraseStyle
import com.example.engine.rephrase.RephrasingEngine
import com.example.engine.visual.ProceduralVisualEngine
import com.example.engine.visual.VisualGeneratorKind
import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test

class PrismEnginesTest {

    private val linguistic = LinguisticEngine()
    private val rephrase = RephrasingEngine()
    private val clarity = ClarityEngine()
    private val receipts = ReceiptsEngine()
    private val math = MathEngine()
    private val etymo = EtymologyEngine()
    private val pattern = PatternEngine()
    private val visual = ProceduralVisualEngine(math, etymo)
    private val dev = DeveloperEngine()
    private val automation = AutomationEngine(math, rephrase, receipts, dev)
    private val discovery = DiscoveryCoordinator(math, etymo, pattern, receipts)

    @Test
    fun `linguistic prediction autocorrect and intentional slang preservation`() {
        val typo = linguistic.analyze("I will recieve", emptyList(), emptyList())
        assertEquals("receive", typo.autocorrectCandidate?.word)

        val slang = linguistic.analyze("ngl", emptyList(), emptyList())
        assertTrue(slang.isIntentionalExpression)
        assertNull(slang.autocorrectCandidate)

        val rejectedPersonal = linguistic.analyze(
            "xenoform",
            listOf(VocabularyWordEntity("xenoform", frequency = 4, isSlangOrIntentional = true, rejectedCount = 1)),
            listOf(TypingMistakeEntity("xenoform", "xenon", rejectedCount = 2, autoApply = false))
        )
        assertNull(rejectedPersonal.autocorrectCandidate)

        val nextWord = linguistic.analyze("thank you ", emptyList(), emptyList())
        assertTrue(nextWord.predictions.any { it.word == "for" })
    }

    @Test
    fun `rephrasing preserves numbers across all 13 styles and clarity detects issues`() {
        val draft = "I think maybe we should just check the 42 servers."
        val all = rephrase.rephraseAll(draft, intensity = 0.7f)
        assertEquals(RephraseStyle.entries.size, all.size)
        assertTrue(all.all { it.preservedFacts && it.text.contains("42") })

        val report = clarity.analyze("It is ALWAYS broken.", incomingContext = "Let's schedule lunch tomorrow.")
        assertTrue(report.issues.any { it.category == MisunderstandingCategory.UNCLEAR_REFERENCE })
        assertTrue(report.issues.any { it.category == MisunderstandingCategory.TONE_RISK })
        assertTrue(report.issues.any { it.category == MisunderstandingCategory.SUBJECT_SHIFT })
    }

    @Test
    fun `receipts engine verifies support contradiction and refuses fabrication`() = runTest {
        val docs = StarterSeedData.documents
        val supported = receipts.investigateClaim(
            "The speed of light in vacuum is 299792458 m/s.",
            docs, emptyList(), emptyList(), networkResearchAllowed = false
        )
        assertEquals(ClaimType.SCIENTIFIC, supported.claimType)
        assertEquals(SupportStatus.DIRECT_SUPPORT, supported.overallStatus)
        assertTrue(supported.evidence.isNotEmpty())

        val contradicted = receipts.investigateClaim(
            "The speed of light in vacuum is 150000 m/s.",
            docs, emptyList(), emptyList(), networkResearchAllowed = false
        )
        assertEquals(SupportStatus.CONTRADICTION, contradicted.overallStatus)

        val unknown = receipts.investigateClaim(
            "Zorblaxian crystals vibrate at 99.4 megahertz on Mars.",
            docs, emptyList(), emptyList(), networkResearchAllowed = false
        )
        assertEquals(SupportStatus.INSUFFICIENT_EVIDENCE, unknown.overallStatus)
        assertTrue(unknown.evidence.isEmpty())
    }

    @Test
    fun `math engine performs exact rationals calculus equations counterexamples and nl disambiguation`() {
        val frac = math.analyze("3/4 + 5/6")
        assertEquals("19/12", frac.exactResult)

        val quad = math.analyze("x^2 - 5x + 6 = 0")
        assertTrue(quad.exactResult.contains("3") && quad.exactResult.contains("2"))

        val deriv = math.analyze("d/dx x^3")
        assertTrue(deriv.exactResult.contains("3") && deriv.exactResult.contains("x^2"))

        val counter = math.analyze("verify (a+b)^2 = a^2 + b^2")
        assertEquals("Disproved (Counterexample)", counter.verificationStatus)

        val ambig = math.analyze("difference of squares of 5 and 3")
        assertEquals(2, ambig.interpretations.size)

        val conv = math.analyze("convert 100 km to m")
        assertTrue(conv.exactResult.startsWith("100000"))
    }

    @Test
    fun `etymology decomposes multiple morphological systems and rejects false cognates`() {
        val algo = etymo.analyzeWord("algorithm")
        assertTrue(algo.pathway.any { it.form.contains("al-Khwārizmī") })

        val semitic = etymo.analyzeWord("kitab")
        assertEquals(MorphologicalSystem.ROOT_AND_PATTERN, semitic.system)

        val bantu = etymo.analyzeWord("watoto")
        assertEquals(MorphologicalSystem.NOUN_CLASS, bantu.system)

        val agglut = etymo.analyzeWord("evlerinizden")
        assertEquals(MorphologicalSystem.AGGLUTINATION, agglut.system)
        assertEquals(4, agglut.morphemes.size)

        val falseCog = etymo.compareWords("much", "mucho")
        assertTrue(falseCog.relationship.contains("False Cognate", ignoreCase = true))
    }

    @Test
    fun `pattern engine detects sequences symmetry cross domain isomorphisms and anomalies`() {
        val fib = pattern.analyze("1, 1, 2, 3, 5, 8, 13, 21")
        assertTrue(fib.patterns.any { it.title.contains("Golden Ratio") })

        val iso = pattern.analyze("alpha beta beta alpha", "1 2 2 1")
        assertTrue(iso.patterns.any { it.evidentiaryStatus.contains("Isomorphism") })

        val nonIso = pattern.analyze("a b c d e", "1 1 1 1 1")
        val cmp = nonIso.patterns.firstOrNull { it.title.contains("Cross-Domain") }
        assertTrue(cmp == null || !cmp.evidentiaryStatus.contains("Verified"))

        val cross = discovery.runCrossEngineInvestigation("1, 2, 3, 5, 8, 13")
        assertTrue(cross.suggestedConnections.isNotEmpty())
    }

    @Test
    fun `procedural visual engine generates svg obj json recipe and animated frames`() {
        val params = visual.parsePromptToParams("3d icosahedron")
        assertEquals(VisualGeneratorKind.MESH_3D, params.kind)
        val scene0 = visual.generate(params, timeT = 0f)
        val scene1 = visual.generate(params, timeT = 0.5f)
        assertNotEquals(scene0.layers.first().primitives, scene1.layers.first().primitives)

        val svg = visual.toSvg(scene0)
        assertTrue(svg.startsWith("<svg") && svg.contains("</svg>"))

        val obj = visual.toObj3D(scene0)
        assertTrue(obj.contains("v ") && obj.contains("f "))

        val json = visual.toRecipeJson(params)
        val parsed = visual.fromRecipeJson(json)
        assertEquals(params.kind, parsed?.kind)
    }

    @Test
    fun `developer engine executes sandboxed javascript safely and detects algorithms`() {
        val code = """
            function binarySearch(arr, target) {
              let l = 0, r = arr.length - 1;
              while (l <= r) {
                let m = Math.floor((l + r) / 2);
                if (arr[m] == target) return m;
                if (arr[m] < target) l = m + 1; else r = m - 1;
              }
              return -1;
            }
            console.log(binarySearch([2, 5, 8, 12, 16, 23], 16));
        """.trimIndent()
        val analysis = dev.analyzeCode(code)
        assertEquals(DevLanguage.JAVASCRIPT, analysis.language)
        assertTrue(analysis.syntaxValid)
        assertTrue(analysis.detectedAlgorithms.any { it.contains("Binary Search") })

        val exec = dev.executeSandboxedJs(code)
        assertTrue(exec.success)
        assertEquals("4", exec.stdout.trim())

        // Infinite loop guard must halt cleanly
        val infinite = dev.executeSandboxedJs("while (true) { let x = 1; }")
        assertFalse(infinite.success)
        assertTrue(infinite.error?.contains("budget") == true)
    }

    @Test
    fun `automation engine runs multi step workflow`() = runTest {
        val macro = StarterSeedData.macros.first { it.triggerAbbrev == ";calc" }
        val res = automation.executeMacro(macro, "12 * 12", "", emptyList<KnowledgeDocumentEntity>(), confirmed = true)
        assertTrue(res.success)
        assertTrue(res.outputText.contains("144"))
    }

    @Test
    fun `all 20 procedural visual generator kinds produce valid svg scenes cleanly`() {
        for (kind in VisualGeneratorKind.entries) {
            val params = com.example.engine.visual.VisualRecipeParams(
                kind = kind,
                prompt = "algorithm -> transform -> output",
                expression = "sin(x) + 0.5*cos(2*x)"
            )
            val scene = visual.generate(params, timeT = 0.25f)
            assertTrue("Expected non-empty primitives for $kind", scene.layers.isNotEmpty())
            val svg = visual.toSvg(scene)
            assertTrue("Expected valid SVG for $kind", svg.startsWith("<svg") && svg.contains("</svg>"))
        }
    }

    @Test
    fun `offline engines meet fast interactive latency bounds`() {
        val startMs = System.nanoTime() / 1_000_000.0
        repeat(5) {
            linguistic.analyze("The algorithm transforms the math problem", emptyList(), emptyList())
            rephrase.rephraseAll("We should check the 42 servers today.", intensity = 0.6f)
            math.analyze("2x + 6 = 14")
            etymo.analyzeWord("algorithm")
            pattern.analyze("1, 1, 2, 3, 5, 8, 13")
        }
        val elapsedMs = (System.nanoTime() / 1_000_000.0) - startMs
        // 5 full multi-engine passes must finish in well under 1500ms on JVM
        assertTrue("Expected fast deterministic latency (<1500ms), got $elapsedMs ms", elapsedMs < 1500.0)
    }
}
