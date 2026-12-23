package com.example.engine.etymology

enum class ProvenanceStatus(val label: String) {
    DOCUMENTED("Documented Historical"),
    RECONSTRUCTED("Reconstructed (*)") ,
    DISPUTED("Disputed / Uncertain")
}

enum class MorphologicalSystem(val label: String) {
    DERIVATION("Derivation (Prefix/Root/Suffix)"),
    INFLECTION("Inflectional Morphology"),
    COMPOUNDING("Compounding"),
    AGGLUTINATION("Agglutinative Suffix Chain"),
    ROOT_AND_PATTERN("Root-and-Pattern (Semitic Triliteral)"),
    NOUN_CLASS("Noun-Class Prefixing"),
    REDUPLICATION("Reduplication"),
    USER_DEFINED("User-Defined Morphological Rule")
}

data class MorphemePart(
    val text: String,
    val role: String, // "prefix", "root", "suffix", "infix", "templatic_vowels", "noun_class"
    val originLanguage: String,
    val gloss: String,
    val provenance: ProvenanceStatus
)

data class EtymologyStage(
    val era: String,
    val language: String,
    val form: String,
    val meaning: String,
    val status: ProvenanceStatus,
    val soundOrSemanticNote: String = ""
)

data class CognateEntry(
    val language: String,
    val form: String,
    val meaning: String,
    val relationshipType: String // "Documented Cognate", "Loanword", "False Cognate Warning"
)

data class EtymologyAnalysis(
    val word: String,
    val system: MorphologicalSystem,
    val morphemes: List<MorphemePart>,
    val pathway: List<EtymologyStage>,
    val cognates: List<CognateEntry>,
    val citation: String,
    val summary: String
)

data class ComparativeLinguisticResult(
    val wordA: String,
    val wordB: String,
    val relationship: String,
    val distinctionNote: String,
    val phoneticSimilarity: Double,
    val evidenceBasis: String
)

class EtymologyEngine {

    private data class RootRecord(
        val root: String,
        val originLang: String,
        val gloss: String,
        val status: ProvenanceStatus,
        val stages: List<EtymologyStage>,
        val cognates: List<CognateEntry>,
        val citation: String
    )

    private val prefixes = mapOf(
        "un" to ("Old English un-" to "not / reversal"),
        "re" to ("Latin re-" to "again / back"),
        "pre" to ("Latin prae-" to "before"),
        "post" to ("Latin post-" to "after"),
        "trans" to ("Latin trans-" to "across / beyond"),
        "inter" to ("Latin inter-" to "between / among"),
        "sub" to ("Latin sub-" to "under / beneath"),
        "super" to ("Latin super-" to "above / over"),
        "anti" to ("Ancient Greek ἀντί (antí)" to "against / opposite"),
        "auto" to ("Ancient Greek αὐτός (autós)" to "self"),
        "bio" to ("Ancient Greek βίος (bíos)" to "life"),
        "geo" to ("Ancient Greek γῆ (gê)" to "earth"),
        "tele" to ("Ancient Greek τῆλε (têle)" to "far / distant"),
        "micro" to ("Ancient Greek μικρός (mikrós)" to "small"),
        "macro" to ("Ancient Greek μακρός (makrós)" to "large / long"),
        "poly" to ("Ancient Greek πολύς (polýs)" to "many"),
        "mono" to ("Ancient Greek μόνος (mónos)" to "single"),
        "syn" to ("Ancient Greek σύν (sýn)" to "together / with"),
        "sym" to ("Ancient Greek σύν (sýn)" to "together (assimilated before b/p/m)"),
        "iso" to ("Ancient Greek ἴσος (ísos)" to "equal"),
        "morph" to ("Ancient Greek μορφή (morphḗ)" to "form / shape"),
        "meta" to ("Ancient Greek μετά (metá)" to "beyond / change"),
        "al" to ("Classical Arabic الـ (al-)" to "definite article 'the'")
    )

    private val suffixes = mapOf(
        "ology" to ("Greek -λογία (-logía)" to "study / discourse of"),
        "graphy" to ("Greek -γραφία (-graphía)" to "writing / representation"),
        "metry" to ("Greek -μετρία (-metría)" to "measurement"),
        "ism" to ("Greek -ισμός (-ismós)" to "doctrine / system / state"),
        "tion" to ("Latin -tiōnem" to "action / resulting state"),
        "ment" to ("Latin -mentum" to "instrument / result"),
        "able" to ("Latin -bilis" to "capable of"),
        "ness" to ("Old English -nes" to "quality / state"),
        "less" to ("Old English -lēas" to "without"),
        "ly" to ("Old English -līce" to "manner / resembling"),
        "ing" to ("Old English -ende / -ung" to "progressive / verbal noun"),
        "ed" to ("Old English -ed" to "past / completed participle")
    )

    private val lexiconRecords = listOf(
        RootRecord(
            root = "algorithm",
            originLang = "Classical Arabic -> Medieval Latin",
            gloss = "step-by-step computational procedure",
            status = ProvenanceStatus.DOCUMENTED,
            stages = listOf(
                EtymologyStage("9th c.", "Classical Arabic", "al-Khwārizmī (الخوارزمي)", "scholar from Khwarazm", ProvenanceStatus.DOCUMENTED, "Nisba surname of Muhammad ibn Musa al-Khwarizmi"),
                EtymologyStage("12th c.", "Medieval Latin", "Algorismus", "Hindu-Arabic decimal calculation", ProvenanceStatus.DOCUMENTED, "Latinized in translations of his arithmetic treatise"),
                EtymologyStage("17th-18th c.", "English", "algorism -> algorithm", "formal computation rule", ProvenanceStatus.DOCUMENTED, "Spelling reshaped by association with Greek ἀριθμός (arithmós, 'number')")
            ),
            cognates = listOf(
                CognateEntry("French", "algorithme", "algorithm", "Documented Loanword"),
                CognateEntry("Spanish", "algoritmo", "algorithm", "Documented Loanword")
            ),
            citation = "OED / Medieval Latin Algorismus (c. 1230)"
        ),
        RootRecord(
            root = "algebra",
            originLang = "Classical Arabic -> Medieval Latin",
            gloss = "reunion of broken parts / symbolic equation balancing",
            status = ProvenanceStatus.DOCUMENTED,
            stages = listOf(
                EtymologyStage("c. 820 CE", "Classical Arabic", "al-jabr (الجبر)", "restoration / completion", ProvenanceStatus.DOCUMENTED, "From Kitāb al-Jabr wa-l-Muqābala"),
                EtymologyStage("12th c.", "Medieval Latin", "algebra", "equation solving", ProvenanceStatus.DOCUMENTED, "Translated by Robert of Chester & Gerard of Cremona")
            ),
            cognates = listOf(
                CognateEntry("Arabic", "جَبْر (jabr)", "setting a bone / restoration", "Documented Source"),
                CognateEntry("Italian", "algebra", "algebra", "Documented Loanword")
            ),
            citation = "al-Khwarizmi, Kitāb al-Jabr (c. 820 CE)"
        ),
        RootRecord(
            root = "etymology",
            originLang = "Ancient Greek -> Latin -> Old French",
            gloss = "study of the true sense/origin of words",
            status = ProvenanceStatus.DOCUMENTED,
            stages = listOf(
                EtymologyStage("Classical", "Ancient Greek", "ἔτυμος (étymos) + -λογία", "true, real + account/study", ProvenanceStatus.DOCUMENTED),
                EtymologyStage("Hellenistic", "Ancient Greek", "ἐτυμολογία (etymología)", "analysis of true word sense", ProvenanceStatus.DOCUMENTED),
                EtymologyStage("14th c.", "Old French -> Middle English", "ethimologie -> etymology", "word origin history", ProvenanceStatus.DOCUMENTED)
            ),
            cognates = listOf(
                CognateEntry("Greek", "ἐτυμολογία", "etymology", "Documented Source"),
                CognateEntry("Latin", "etymologia", "etymology", "Documented Loanword")
            ),
            citation = "Liddell-Scott-Jones Greek Lexicon / OED"
        ),
        RootRecord(
            root = "phon",
            originLang = "Ancient Greek",
            gloss = "sound / voice",
            status = ProvenanceStatus.RECONSTRUCTED,
            stages = listOf(
                EtymologyStage("Prehistoric", "Proto-Indo-European", "*bʰeh₂-", "to speak, tell, shine", ProvenanceStatus.RECONSTRUCTED),
                EtymologyStage("Classical", "Ancient Greek", "φωνή (phōnḗ)", "voice, sound", ProvenanceStatus.DOCUMENTED)
            ),
            cognates = listOf(
                CognateEntry("Latin", "fārī / fāma", "to speak / rumor", "Documented Cognate via *bʰeh₂-"),
                CognateEntry("Sanskrit", "bhāṣā", "speech / language", "Disputed / Distinct root *bʰeh₂s-")
            ),
            citation = "Beekes Etymological Dictionary of Greek"
        ),
        RootRecord(
            root = "tele",
            originLang = "Ancient Greek",
            gloss = "far off, at a distance",
            status = ProvenanceStatus.RECONSTRUCTED,
            stages = listOf(
                EtymologyStage("Prehistoric", "Proto-Indo-European", "*kʷel-", "far, distant (in space/time)", ProvenanceStatus.RECONSTRUCTED),
                EtymologyStage("Classical", "Ancient Greek", "τῆλε (têle)", "far off", ProvenanceStatus.DOCUMENTED, "Labialization of *kʷ before front vowel in Aeolic/Ionic")
            ),
            cognates = listOf(
                CognateEntry("Sanskrit", "cirá-", "long (of time)", "Documented Cognate via *kʷel-")
            ),
            citation = "Chantraine, Dictionnaire étymologique de la langue grecque"
        ),
        RootRecord(
            root = "prism",
            originLang = "Ancient Greek -> Late Latin",
            gloss = "something sawed / geometric polyhedron",
            status = ProvenanceStatus.DOCUMENTED,
            stages = listOf(
                EtymologyStage("Classical", "Ancient Greek", "πρίειν (príein)", "to saw", ProvenanceStatus.DOCUMENTED),
                EtymologyStage("Hellenistic", "Ancient Greek", "πρίσμα (prísma)", "that which is sawn; geometric prism", ProvenanceStatus.DOCUMENTED, "Used by Euclid in Elements XI"),
                EtymologyStage("16th c.", "Late Latin -> English", "prisma -> prism", "optical dispersing block", ProvenanceStatus.DOCUMENTED)
            ),
            cognates = listOf(
                CognateEntry("French", "prisme", "prism", "Documented Loanword")
            ),
            citation = "Euclid Elements XI / OED"
        ),
        RootRecord(
            root = "kitab",
            originLang = "Arabic (Semitic Root k-t-b)",
            gloss = "book / written document",
            status = ProvenanceStatus.DOCUMENTED,
            stages = listOf(
                EtymologyStage("Semitic", "Proto-Semitic", "*k-t-b", "to write, bind together", ProvenanceStatus.RECONSTRUCTED),
                EtymologyStage("Classical", "Classical Arabic", "kitāb (كِتَاب)", "book (template CiCāC)", ProvenanceStatus.DOCUMENTED)
            ),
            cognates = listOf(
                CognateEntry("Arabic", "kātib (كَاتِب)", "writer / scribe (CāCiC)", "Root-and-Pattern Derivation"),
                CognateEntry("Arabic", "maktab (مَكْتَب)", "desk / office (maCCaC)", "Root-and-Pattern Derivation"),
                CognateEntry("Hebrew", "kātav (כָּתַב)", "wrote", "Documented Semitic Cognate")
            ),
            citation = "Lane's Arabic-English Lexicon"
        )
    )

    private val userCustomRules = mutableListOf<Triple<String, String, String>>()

    fun addUserMorphRule(affix: String, role: String, gloss: String) {
        userCustomRules += Triple(affix.lowercase(), role, gloss)
    }

    fun analyzeWord(rawWord: String): EtymologyAnalysis {
        val word = rawWord.trim().lowercase().filter { it.isLetter() || it == '-' }
        if (word.isEmpty()) {
            return EtymologyAnalysis("", MorphologicalSystem.DERIVATION, emptyList(), emptyList(), emptyList(), "", "Empty input")
        }

        // 1. Check Reduplication (e.g. "orang-orang", "bye-bye", "papa")
        if (word.contains("-")) {
            val parts = word.split("-")
            if (parts.size == 2 && parts[0] == parts[1]) {
                return EtymologyAnalysis(
                    word = word,
                    system = MorphologicalSystem.REDUPLICATION,
                    morphemes = listOf(
                        MorphemePart(parts[0], "base", "Cross-linguistic", "base stem", ProvenanceStatus.DOCUMENTED),
                        MorphemePart(parts[1], "reduplicant", "Cross-linguistic", "plurality / intensification / affective repetition", ProvenanceStatus.DOCUMENTED)
                    ),
                    pathway = listOf(EtymologyStage("Synchronic", "Morphological Rule", "$word = 2 × ${parts[0]}", "Full stem reduplication", ProvenanceStatus.DOCUMENTED)),
                    cognates = emptyList(),
                    citation = "Cross-linguistic Reduplication Analysis",
                    summary = "'$word' exhibits full morphological reduplication of '${parts[0]}'."
                )
            }
        }

        // 2. Check Semitic Root-and-Pattern (k-t-b family)
        if (word in setOf("kitab", "katib", "maktab", "maktaba", "kutub", "kataba")) {
            val rec = lexiconRecords.first { it.root == "kitab" }
            return EtymologyAnalysis(
                word = word,
                system = MorphologicalSystem.ROOT_AND_PATTERN,
                morphemes = listOf(
                    MorphemePart("k-t-b", "root (consonantal)", "Proto-Semitic / Arabic", "writing / inscribing", ProvenanceStatus.DOCUMENTED),
                    MorphemePart(word, "templatic_pattern", "Classical Arabic", "vocalic/prefixal template applied to k-t-b", ProvenanceStatus.DOCUMENTED)
                ),
                pathway = rec.stages,
                cognates = rec.cognates,
                citation = rec.citation,
                summary = "'$word' uses non-concatenative root-and-pattern morphology around triliteral root k-t-b."
            )
        }

        // 3. Check Bantu Noun-Class prefixing (Swahili m-/wa-/ki-/vi- examples)
        val bantuPairs = mapOf("mtoto" to ("m-" to "toto (Class 1 singular person)"), "watoto" to ("wa-" to "toto (Class 2 plural persons)"), "kitabu" to ("ki-" to "tabu (Class 7 object; borrowed via Arabic kitāb)"), "vitabu" to ("vi-" to "tabu (Class 8 plural objects)"))
        bantuPairs[word]?.let { (cls, stem) ->
            return EtymologyAnalysis(
                word = word,
                system = MorphologicalSystem.NOUN_CLASS,
                morphemes = listOf(
                    MorphemePart(cls, "noun_class", "Swahili (Bantu)", stem.substringAfter("(").substringBefore(")"), ProvenanceStatus.DOCUMENTED),
                    MorphemePart(stem.substringBefore(" "), "root", "Swahili", "lexical stem", ProvenanceStatus.DOCUMENTED)
                ),
                pathway = listOf(EtymologyStage("Modern", "Kiswahili", "$cls + ${stem.substringBefore(" ")}", stem, ProvenanceStatus.DOCUMENTED)),
                cognates = emptyList(),
                citation = "Bantu Noun-Class Morphology",
                summary = "'$word' uses Bantu noun-class prefix '$cls' rather than Indo-European gender/number suffixes."
            )
        }

        // 4. Agglutinative Turkish-style example (e.g., "evlerinizden", "kitaplar")
        if (word == "evlerinizden" || word == "kitaplar") {
            val parts = if (word == "evlerinizden") listOf(
                MorphemePart("ev", "root", "Turkish", "house", ProvenanceStatus.DOCUMENTED),
                MorphemePart("-ler", "suffix", "Turkish", "plural", ProvenanceStatus.DOCUMENTED),
                MorphemePart("-iniz", "suffix", "Turkish", "2nd pl. possessive 'your'", ProvenanceStatus.DOCUMENTED),
                MorphemePart("-den", "suffix", "Turkish", "ablative 'from'", ProvenanceStatus.DOCUMENTED)
            ) else listOf(
                MorphemePart("kitap", "root", "Turkish <- Arabic", "book", ProvenanceStatus.DOCUMENTED),
                MorphemePart("-lar", "suffix", "Turkish", "plural", ProvenanceStatus.DOCUMENTED)
            )
            return EtymologyAnalysis(
                word = word,
                system = MorphologicalSystem.AGGLUTINATION,
                morphemes = parts,
                pathway = listOf(EtymologyStage("Agglutinative", "Turkish", parts.joinToString(" + ") { it.text }, parts.joinToString(" · ") { it.gloss }, ProvenanceStatus.DOCUMENTED)),
                cognates = emptyList(),
                citation = "Turkish Agglutinative Suffix Chain",
                summary = "'$word' concatenates invariant grammatical morphemes in strict order (vowel-harmonic agglutination)."
            )
        }

        // 5. Direct dictionary record lookup
        lexiconRecords.firstOrNull { it.root == word }?.let { rec ->
            return EtymologyAnalysis(
                word = word,
                system = MorphologicalSystem.DERIVATION,
                morphemes = listOf(MorphemePart(rec.root, "root", rec.originLang, rec.gloss, rec.status)),
                pathway = rec.stages,
                cognates = rec.cognates,
                citation = rec.citation,
                summary = "'$word' (${rec.status.label}): ${rec.gloss} (${rec.originLang})."
            )
        }

        // 6. General morphological decomposition (user rules + prefix + stem + suffix)
        val morphemes = mutableListOf<MorphemePart>()
        var stem = word

        userCustomRules.firstOrNull { (affix, _, _) -> stem.startsWith(affix) || stem.endsWith(affix) }?.let { (affix, role, gloss) ->
            morphemes += MorphemePart(affix, role, "User Rule", gloss, ProvenanceStatus.DOCUMENTED)
            stem = stem.removePrefix(affix).removeSuffix(affix)
        }

        val foundPrefix = prefixes.entries.sortedByDescending { it.key.length }.firstOrNull { stem.startsWith(it.key) && stem.length > it.key.length + 2 }
        if (foundPrefix != null) {
            morphemes += MorphemePart("${foundPrefix.key}-", "prefix", foundPrefix.value.first, foundPrefix.value.second, ProvenanceStatus.DOCUMENTED)
            stem = stem.removePrefix(foundPrefix.key)
        }

        val foundSuffix = suffixes.entries.sortedByDescending { it.key.length }.firstOrNull { stem.endsWith(it.key) && stem.length > it.key.length + 2 }
        var suffixPart: MorphemePart? = null
        if (foundSuffix != null) {
            suffixPart = MorphemePart("-${foundSuffix.key}", "suffix", foundSuffix.value.first, foundSuffix.value.second, ProvenanceStatus.DOCUMENTED)
            stem = stem.removeSuffix(foundSuffix.key)
        }

        val rootMatch = lexiconRecords.firstOrNull { stem.contains(it.root) || it.root == stem }
        if (rootMatch != null) {
            morphemes += MorphemePart(stem, "root", rootMatch.originLang, rootMatch.gloss, rootMatch.status)
        } else {
            morphemes += MorphemePart(stem, "stem", "Lexical Core", "unresolved core stem (no fabricated origin)", ProvenanceStatus.DISPUTED)
        }
        if (suffixPart != null) morphemes += suffixPart

        val stages = rootMatch?.stages ?: listOf(
            EtymologyStage("Morphological", "Decomposed", morphemes.joinToString(" + ") { it.text }, morphemes.joinToString(" | ") { it.gloss }, if (foundPrefix != null || foundSuffix != null) ProvenanceStatus.DOCUMENTED else ProvenanceStatus.DISPUTED)
        )

        return EtymologyAnalysis(
            word = word,
            system = if (foundSuffix?.key in setOf("ing", "ed")) MorphologicalSystem.INFLECTION else MorphologicalSystem.DERIVATION,
            morphemes = morphemes,
            pathway = stages,
            cognates = rootMatch?.cognates ?: emptyList(),
            citation = rootMatch?.citation ?: "Morphological Affix Analyzer (Offline Lexicon)",
            summary = "Decomposed '$word' into ${morphemes.size} morpheme(s): ${morphemes.joinToString(" + ") { "${it.text} [${it.gloss}]" }}."
        )
    }

    fun compareWords(wordA: String, wordB: String): ComparativeLinguisticResult {
        val a = wordA.trim().lowercase()
        val b = wordB.trim().lowercase()
        val falseCognates = setOf(
            setOf("much", "mucho"),
            setOf("day", "dies"),
            setOf("bad", "bad"), // English vs Persian bad (false cognate)
            setOf("name", "namae"), // English vs Japanese namae
            setOf("theos", "teotl") // Greek vs Nahuatl
        )
        val phonetic = 1.0 - (levenshtein(a, b).toDouble() / maxOf(a.length, b.length, 1))
        if (setOf(a, b) in falseCognates) {
            return ComparativeLinguisticResult(
                wordA = wordA,
                wordB = wordB,
                relationship = "Independent Development / False Cognate",
                distinctionNote = "Superficial phonetic/orthographic resemblance does NOT establish common ancestry; historical sound laws demonstrate independent roots.",
                phoneticSimilarity = phonetic,
                evidenceBasis = "Comparative Historical Phonology (False Cognate Registry)"
            )
        }

        val anaA = analyzeWord(a)
        val anaB = analyzeWord(b)
        val sharedRoot = anaA.morphemes.any { mA -> anaB.morphemes.any { mB -> mA.text == mB.text && mA.originLanguage == mB.originLanguage && mA.originLanguage != "Lexical Core" } }
        val cognateMatch = anaA.cognates.any { it.form.lowercase().contains(b) } || anaB.cognates.any { it.form.lowercase().contains(a) }

        return when {
            cognateMatch -> ComparativeLinguisticResult(
                wordA, wordB,
                "Documented Common Ancestry / Loan Relation",
                "Verified historical link in etymological records rather than chance similarity.",
                phonetic,
                anaA.citation
            )
            sharedRoot -> ComparativeLinguisticResult(
                wordA, wordB,
                "Shared Documented Morpheme",
                "Both forms incorporate a documented shared morpheme; verify borrowing vs inheritance direction.",
                phonetic,
                "Morpheme Decomposition"
            )
            else -> ComparativeLinguisticResult(
                wordA, wordB,
                "Unverified Proposed Relationship (Phonetic Only)",
                "Surface similarity (${String.format(java.util.Locale.US, "%.0f%%", phonetic * 100)}) alone is insufficient to infer common ancestry or borrowing.",
                phonetic,
                "Guard against surface-resemblance fallacy"
            )
        }
    }

    private fun levenshtein(s1: String, s2: String): Int {
        val dp = Array(s1.length + 1) { IntArray(s2.length + 1) }
        for (i in 0..s1.length) dp[i][0] = i
        for (j in 0..s2.length) dp[0][j] = j
        for (i in 1..s1.length) {
            for (j in 1..s2.length) {
                val cost = if (s1[i - 1] == s2[j - 1]) 0 else 1
                dp[i][j] = minOf(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
            }
        }
        return dp[s1.length][s2.length]
    }
}
