package com.example.engine.linguistic

import com.example.data.TypingMistakeEntity
import com.example.data.VocabularyWordEntity
import kotlin.math.min

data class PredictionCandidate(
    val word: String,
    val score: Double,
    val isAutocorrect: Boolean = false,
    val isCompletion: Boolean = false,
    val isPersonal: Boolean = false,
    val sourceTag: String = "corpus"
)

data class GrammarSuggestion(
    val original: String,
    val replacement: String,
    val reason: String,
    val rangeStart: Int,
    val rangeEnd: Int
)

data class LinguisticAnalysis(
    val detectedLanguage: String,
    val languageConfidence: Double,
    val predictions: List<PredictionCandidate>,
    val autocorrectCandidate: PredictionCandidate?,
    val sentenceCompletion: String?,
    val grammarSuggestions: List<GrammarSuggestion>,
    val isIntentionalExpression: Boolean
)

class LinguisticEngine {

    private class TrieNode {
        val children = HashMap<Char, TrieNode>()
        var isWord = false
        var frequency = 0
        var domain = "general"
    }

    private val root = TrieNode()
    private val wordFreq = HashMap<String, Int>()
    private val soundexIndex = HashMap<String, MutableList<String>>()
    private val bigramNext = HashMap<String, List<Pair<String, Int>>>()
    private val trigramNext = HashMap<String, List<Pair<String, Int>>>()

    private val intentionalSlang = setOf(
        "tbh", "imo", "imho", "ngl", "fyi", "brb", "idk", "lgtm", "afaik", "rn",
        "lowkey", "highkey", "vibe", "vibes", "sus", "goat", "yeet", "bruh", "lol",
        "lmao", "rofl", "smh", "irl", "tl;dr", "tldr", "fomo", "yolo", "wfh", "eta",
        "asap", "nvm", "omw", "hth", "ty", "np", "gg", "wp", "ikr", "fr", "bet",
        "slay", "cap", "nocap", "mid", "rizz", "delulu", "stan", "simp", "finna",
        "gonna", "wanna", "gotta", "kinda", "sorta", "lemme", "ain't", "y'all", "cuz"
    )

    private val contractions = mapOf(
        "dont" to "don't", "cant" to "can't", "wont" to "won't", "didnt" to "didn't",
        "doesnt" to "doesn't", "isnt" to "isn't", "arent" to "aren't", "wasnt" to "wasn't",
        "werent" to "weren't", "havent" to "haven't", "hasnt" to "hasn't", "hadnt" to "hadn't",
        "wouldnt" to "wouldn't", "couldnt" to "couldn't", "shouldnt" to "shouldn't",
        "im" to "I'm", "ive" to "I've", "ill" to "I'll", "id" to "I'd",
        "youre" to "you're", "youve" to "you've", "youll" to "you'll",
        "theyre" to "they're", "theyve" to "they've", "theyll" to "they'll",
        "were" to "we're", "weve" to "we've", "hes" to "he's", "shes" to "she's",
        "thats" to "that's", "whats" to "what's", "heres" to "here's", "theres" to "there's"
    )

    private val commonMisspellings = mapOf(
        "teh" to "the", "hte" to "the", "adn" to "and", "nad" to "and",
        "recieve" to "receive", "seperate" to "separate", "definately" to "definitely",
        "occured" to "occurred", "untill" to "until", "wich" to "which",
        "becuase" to "because", "beacuse" to "because", "thier" to "their",
        "freind" to "friend", "beleive" to "believe", "acheive" to "achieve",
        "accomodate" to "accommodate", "apparantly" to "apparently", "calender" to "calendar",
        "commitee" to "committee", "concious" to "conscious", "enviroment" to "environment",
        "existance" to "existence", "goverment" to "government", "independant" to "independent",
        "knowlege" to "knowledge", "maintainance" to "maintenance", "neccessary" to "necessary",
        "occassion" to "occasion", "persue" to "pursue", "posession" to "possession",
        "prefered" to "preferred", "recomend" to "recommend", "refered" to "referred",
        "rythm" to "rhythm", "succesful" to "successful", "tommorow" to "tomorrow",
        "truely" to "truly", "writting" to "writing", "algoithm" to "algorithm",
        "fuction" to "function", "retunr" to "return", "improt" to "import"
    )

    private val spanishMarkers = setOf("el", "la", "los", "las", "que", "de", "y", "en", "para", "con", "por", "como", "hola", "gracias", "buenos", "esta", "pero", "porque", "cuando")
    private val frenchMarkers = setOf("le", "la", "les", "de", "des", "et", "en", "pour", "avec", "dans", "que", "qui", "bonjour", "merci", "est", "sont", "mais", "nous", "vous")
    private val germanMarkers = setOf("der", "die", "das", "und", "ist", "ein", "eine", "mit", "für", "nicht", "ich", "du", "wir", "sie", "hallo", "danke", "aber", "oder", "weil")

    private val qwertyCoords = mapOf(
        'q' to (0.0 to 0.0), 'w' to (1.0 to 0.0), 'e' to (2.0 to 0.0), 'r' to (3.0 to 0.0),
        't' to (4.0 to 0.0), 'y' to (5.0 to 0.0), 'u' to (6.0 to 0.0), 'i' to (7.0 to 0.0),
        'o' to (8.0 to 0.0), 'p' to (9.0 to 0.0),
        'a' to (0.5 to 1.0), 's' to (1.5 to 1.0), 'd' to (2.5 to 1.0), 'f' to (3.5 to 1.0),
        'g' to (4.5 to 1.0), 'h' to (5.5 to 1.0), 'j' to (6.5 to 1.0), 'k' to (7.5 to 1.0),
        'l' to (8.5 to 1.0),
        'z' to (1.5 to 2.0), 'x' to (2.5 to 2.0), 'c' to (3.5 to 2.0), 'v' to (4.5 to 2.0),
        'b' to (5.5 to 2.0), 'n' to (6.5 to 2.0), 'm' to (7.5 to 2.0)
    )

    init {
        seedLexicon()
        seedNgrams()
    }

    private fun seedLexicon() {
        val coreWords = listOf(
            "the" to 10000, "be" to 8500, "to" to 8400, "of" to 8300, "and" to 8200,
            "a" to 8100, "in" to 7900, "that" to 7600, "have" to 7400, "i" to 7300,
            "it" to 7100, "for" to 7000, "not" to 6800, "on" to 6700, "with" to 6600,
            "he" to 6500, "as" to 6400, "you" to 6300, "do" to 6200, "at" to 6100,
            "this" to 6000, "but" to 5900, "his" to 5800, "by" to 5700, "from" to 5600,
            "they" to 5500, "we" to 5400, "say" to 5300, "her" to 5200, "she" to 5100,
            "or" to 5000, "an" to 4900, "will" to 4800, "my" to 4700, "one" to 4600,
            "all" to 4500, "would" to 4400, "there" to 4300, "their" to 4200, "what" to 4100,
            "so" to 4000, "up" to 3900, "out" to 3800, "if" to 3700, "about" to 3600,
            "who" to 3500, "get" to 3400, "which" to 3300, "go" to 3200, "me" to 3100,
            "when" to 3000, "make" to 2950, "can" to 2900, "like" to 2850, "time" to 2800,
            "no" to 2750, "just" to 2700, "him" to 2650, "know" to 2600, "take" to 2550,
            "people" to 2500, "into" to 2450, "year" to 2400, "your" to 2350, "good" to 2300,
            "some" to 2250, "could" to 2200, "them" to 2150, "see" to 2100, "other" to 2050,
            "than" to 2000, "then" to 1980, "now" to 1960, "look" to 1940, "only" to 1920,
            "come" to 1900, "its" to 1880, "over" to 1860, "think" to 1840, "also" to 1820,
            "back" to 1800, "after" to 1780, "use" to 1760, "two" to 1740, "how" to 1720,
            "our" to 1700, "work" to 1680, "first" to 1660, "well" to 1640, "way" to 1620,
            "even" to 1600, "new" to 1580, "want" to 1560, "because" to 1540, "any" to 1520,
            "these" to 1500, "give" to 1480, "day" to 1460, "most" to 1440, "us" to 1420,
            "is" to 7800, "are" to 7200, "was" to 6900, "were" to 5450, "been" to 4950,
            "has" to 5650, "had" to 5250, "did" to 4550, "does" to 4150, "going" to 2420,
            "should" to 2380, "need" to 2280, "help" to 2220, "please" to 2180, "thanks" to 2160,
            "hello" to 2140, "hey" to 2120, "today" to 2080, "tomorrow" to 1890, "yesterday" to 1450,
            "receive" to 1400, "separate" to 1380, "definitely" to 1360, "occurred" to 1340,
            "until" to 1320, "friend" to 1300, "believe" to 1280, "achieve" to 1260,
            "necessary" to 1240, "government" to 1220, "environment" to 1200, "knowledge" to 1180,
            "calendar" to 1160, "recommend" to 1140, "separate" to 1120, "independent" to 1100,
            "writing" to 1080, "rhythm" to 1060, "successful" to 1040, "evidence" to 1250,
            "claim" to 1230, "verify" to 1210, "source" to 1190, "citation" to 1170,
            "pattern" to 1150, "structure" to 1130, "symmetry" to 1110, "sequence" to 1090,
            "equation" to 1070, "function" to 1050, "integral" to 1030, "derivative" to 1010,
            "matrix" to 990, "vector" to 970, "probability" to 950, "statistics" to 930,
            "theorem" to 910, "proof" to 890, "hypothesis" to 870, "experiment" to 850,
            "etymology" to 830, "morpheme" to 810, "cognate" to 790, "lexicon" to 770,
            "syntax" to 750, "semantics" to 730, "pragmatics" to 710, "phonology" to 690,
            "algorithm" to 1120, "algebra" to 980, "geometry" to 940, "topology" to 820,
            "calculus" to 900, "isomorphism" to 760, "recursion" to 840, "entropy" to 800,
            "quantum" to 780, "photon" to 740, "electron" to 720, "molecule" to 700,
            "thermodynamics" to 680, "photosynthesis" to 660, "mitochondria" to 640,
            "chromosome" to 620, "compiler" to 880, "runtime" to 860, "database" to 840,
            "encryption" to 790, "protocol" to 770, "architecture" to 750, "abstraction" to 730,
            "polymorphism" to 710, "asynchronous" to 690, "deterministic" to 670,
            "fractal" to 740, "tessellation" to 700, "voronoi" to 680, "phyllotaxis" to 650,
            "fibonacci" to 760, "quaternion" to 640, "eigenvalue" to 630, "manifold" to 620,
            "hola" to 500, "gracias" to 500, "buenos" to 450, "dias" to 450, "como" to 450,
            "bonjour" to 500, "merci" to 500, "avec" to 450, "toujours" to 450,
            "hallo" to 500, "danke" to 500, "guten" to 450, "morgen" to 450
        )
        coreWords.forEach { (w, f) -> insertTrie(w, f, "core") }
        intentionalSlang.forEach { insertTrie(it, 600, "slang") }
    }

    private fun seedNgrams() {
        val bg = mapOf(
            "i" to listOf("am" to 90, "think" to 85, "have" to 80, "will" to 75, "need" to 70, "would" to 65),
            "you" to listOf("are" to 90, "can" to 85, "have" to 80, "want" to 75, "need" to 70),
            "we" to listOf("are" to 90, "can" to 85, "need" to 80, "should" to 75, "have" to 70),
            "this" to listOf("is" to 95, "will" to 80, "could" to 70, "pattern" to 65, "equation" to 60),
            "that" to listOf("is" to 95, "was" to 85, "would" to 80, "makes" to 70),
            "the" to listOf("same" to 80, "first" to 78, "most" to 76, "best" to 74, "pattern" to 72, "evidence" to 70),
            "in" to listOf("the" to 95, "this" to 85, "order" to 80, "terms" to 75, "general" to 70),
            "to" to listOf("be" to 90, "the" to 85, "make" to 80, "verify" to 75, "calculate" to 70),
            "for" to listOf("the" to 90, "example" to 85, "this" to 80, "all" to 70),
            "thank" to listOf("you" to 98),
            "thanks" to listOf("for" to 95),
            "let" to listOf("me" to 90, "us" to 85),
            "what" to listOf("is" to 92, "are" to 85, "do" to 80, "about" to 75),
            "how" to listOf("to" to 90, "does" to 85, "many" to 80, "much" to 78),
            "speed" to listOf("of" to 95),
            "of" to listOf("the" to 95, "light" to 80, "this" to 75, "all" to 70),
            "golden" to listOf("ratio" to 95, "spiral" to 85),
            "fractal" to listOf("tree" to 88, "geometry" to 82)
        )
        bigramNext.putAll(bg)

        val tg = mapOf(
            "thank you" to listOf("for" to 95, "so" to 80),
            "speed of" to listOf("light" to 98, "sound" to 88),
            "in order" to listOf("to" to 98),
            "as well" to listOf("as" to 98),
            "let me" to listOf("know" to 95, "check" to 85, "verify" to 80),
            "i think" to listOf("that" to 90, "this" to 85, "we" to 80),
            "what is" to listOf("the" to 95, "your" to 80, "a" to 75),
            "can you" to listOf("please" to 85, "check" to 80, "send" to 75, "verify" to 72)
        )
        trigramNext.putAll(tg)
    }

    private fun insertTrie(word: String, freq: Int, domain: String) {
        val lower = word.lowercase()
        var curr = root
        for (c in lower) {
            curr = curr.children.getOrPut(c) { TrieNode() }
        }
        curr.isWord = true
        curr.frequency = maxOf(curr.frequency, freq)
        curr.domain = domain
        wordFreq[lower] = maxOf(wordFreq[lower] ?: 0, freq)
        val sdx = soundex(lower)
        soundexIndex.getOrPut(sdx) { mutableListOf() }.apply {
            if (!contains(lower)) add(lower)
        }
    }

    fun analyze(
        textBeforeCursor: String,
        personalVocab: List<VocabularyWordEntity>,
        learnedMistakes: List<TypingMistakeEntity>,
        languagePreference: String = "auto"
    ): LinguisticAnalysis {
        val (lang, conf) = if (languagePreference != "auto") languagePreference to 1.0 else detectLanguage(textBeforeCursor)
        val tokens = tokenize(textBeforeCursor)
        val trailingSpace = textBeforeCursor.isEmpty() || textBeforeCursor.last().isWhitespace()
        val currentToken = if (trailingSpace) "" else tokens.lastOrNull().orEmpty()
        val prevTokens = if (trailingSpace) tokens else tokens.dropLast(1)

        val personalMap = personalVocab.associateBy { it.word.lowercase() }
        val mistakeMap = learnedMistakes.associateBy { it.typed.lowercase() }

        val predictions = mutableListOf<PredictionCandidate>()
        val isIntentional = currentToken.lowercase().let { tok ->
            tok in intentionalSlang ||
                personalMap[tok]?.isSlangOrIntentional == true ||
                (personalMap[tok]?.rejectedCount ?: 0) >= 1
        }

        if (currentToken.isNotEmpty()) {
            // Prefix trie completions
            val prefixMatches = collectPrefixMatches(currentToken.lowercase(), 18)
            for ((w, f) in prefixMatches) {
                val pBonus = (personalMap[w]?.frequency ?: 0) * 180.0
                predictions += PredictionCandidate(
                    word = matchCase(w, currentToken),
                    score = f + pBonus,
                    isCompletion = w != currentToken.lowercase(),
                    isPersonal = personalMap.containsKey(w),
                    sourceTag = if (personalMap.containsKey(w)) "personal" else "lexicon"
                )
            }
            // Personal vocab prefix matches not in core trie
            personalVocab.filter { it.word.lowercase().startsWith(currentToken.lowercase()) }
                .take(8)
                .forEach { pv ->
                    if (predictions.none { it.word.equals(pv.word, ignoreCase = true) }) {
                        predictions += PredictionCandidate(
                            word = pv.word,
                            score = 4000.0 + pv.frequency * 250.0,
                            isCompletion = true,
                            isPersonal = true,
                            sourceTag = "personal"
                        )
                    }
                }

            // Autocorrect lookup (respecting intentional slang & rejected corrections!)
            val autocorrect = if (!isIntentional) {
                findBestCorrection(currentToken, personalMap, mistakeMap)
            } else null

            if (autocorrect != null && predictions.none { it.word.equals(autocorrect.word, ignoreCase = true) }) {
                predictions.add(0, autocorrect)
            }

            val sorted = predictions.distinctBy { it.word.lowercase() }.sortedByDescending { it.score }.take(6)
            val completion = suggestSentenceCompletion(prevTokens + currentToken, personalVocab)
            val grammar = checkGrammar(textBeforeCursor)
            return LinguisticAnalysis(
                detectedLanguage = lang,
                languageConfidence = conf,
                predictions = sorted,
                autocorrectCandidate = autocorrect,
                sentenceCompletion = completion,
                grammarSuggestions = grammar,
                isIntentionalExpression = isIntentional
            )
        } else {
            // Next-word prediction from trigram / bigram / personal frequency
            val last1 = prevTokens.lastOrNull()?.lowercase()
            val last2 = if (prevTokens.size >= 2) "${prevTokens[prevTokens.size - 2].lowercase()} $last1" else null

            if (last2 != null) {
                trigramNext[last2]?.forEach { (w, s) ->
                    predictions += PredictionCandidate(w, s * 100.0 + 5000.0, sourceTag = "trigram")
                }
            }
            if (last1 != null) {
                bigramNext[last1]?.forEach { (w, s) ->
                    predictions += PredictionCandidate(w, s * 60.0 + 2000.0, sourceTag = "bigram")
                }
            }
            personalVocab.sortedByDescending { it.frequency }.take(6).forEach { pv ->
                predictions += PredictionCandidate(
                    word = pv.word,
                    score = 1200.0 + pv.frequency * 120.0,
                    isPersonal = true,
                    sourceTag = "personal"
                )
            }
            if (predictions.isEmpty()) {
                listOf("I", "The", "We", "Please", "Can", "How").forEachIndexed { idx, w ->
                    predictions += PredictionCandidate(w, 1000.0 - idx * 50, sourceTag = "starter")
                }
            }
            val sorted = predictions.distinctBy { it.word.lowercase() }.sortedByDescending { it.score }.take(6)
            val completion = suggestSentenceCompletion(prevTokens, personalVocab)
            val grammar = checkGrammar(textBeforeCursor)
            return LinguisticAnalysis(
                detectedLanguage = lang,
                languageConfidence = conf,
                predictions = sorted,
                autocorrectCandidate = null,
                sentenceCompletion = completion,
                grammarSuggestions = grammar,
                isIntentionalExpression = false
            )
        }
    }

    private fun findBestCorrection(
        token: String,
        personalMap: Map<String, VocabularyWordEntity>,
        mistakeMap: Map<String, TypingMistakeEntity>
    ): PredictionCandidate? {
        val lower = token.lowercase()
        if (lower.length < 2 || lower.all { it.isDigit() }) return null
        if (wordFreq.containsKey(lower) || personalMap.containsKey(lower)) return null

        mistakeMap[lower]?.let { learned ->
            if (learned.autoApply && learned.rejectedCount < 2) {
                return PredictionCandidate(
                    word = matchCase(learned.intended, token),
                    score = 15000.0,
                    isAutocorrect = true,
                    sourceTag = "learned_fix"
                )
            }
        }
        contractions[lower]?.let { contracted ->
            return PredictionCandidate(
                word = contracted,
                score = 14000.0,
                isAutocorrect = true,
                sourceTag = "contraction"
            )
        }
        commonMisspellings[lower]?.let { fixed ->
            return PredictionCandidate(
                word = matchCase(fixed, token),
                score = 13500.0,
                isAutocorrect = true,
                sourceTag = "spelling"
            )
        }

        // Phonetic + weighted Damerau-Levenshtein over candidate pool
        val pool = HashSet<String>()
        soundexIndex[soundex(lower)]?.let { pool.addAll(it) }
        for ((w, f) in wordFreq) {
            if (f >= 650 && kotlin.math.abs(w.length - lower.length) <= 2) {
                pool.add(w)
            }
        }
        personalMap.keys.forEach { if (kotlin.math.abs(it.length - lower.length) <= 2) pool.add(it) }

        var bestWord: String? = null
        var bestScore = Double.NEGATIVE_INFINITY
        for (cand in pool) {
            val dist = weightedDamerauLevenshtein(lower, cand)
            val maxAllowed = if (lower.length <= 4) 1.35 else 2.25
            if (dist <= maxAllowed) {
                val freq = (wordFreq[cand] ?: 500) + (personalMap[cand]?.frequency ?: 0) * 300
                val score = 10000.0 - dist * 2800.0 + kotlin.math.ln(freq.toDouble() + 1.0) * 220.0
                if (score > bestScore) {
                    bestScore = score
                    bestWord = cand
                }
            }
        }
        return bestWord?.let {
            PredictionCandidate(
                word = matchCase(it, token),
                score = bestScore,
                isAutocorrect = true,
                sourceTag = "edit_phonetic"
            )
        }
    }

    private fun suggestSentenceCompletion(
        tokens: List<String>,
        personalVocab: List<VocabularyWordEntity>
    ): String? {
        if (tokens.isEmpty()) return null
        val tail = tokens.takeLast(3).joinToString(" ").lowercase()
        val templates = listOf(
            "thank you for" to "your help with this.",
            "let me know" to "what works best for you.",
            "speed of light" to "in vacuum is 299,792,458 m/s.",
            "in order to" to "verify this hypothesis rigorously.",
            "according to the" to "documented primary source,",
            "can you please" to "confirm the updated timeline?",
            "the golden ratio" to "equals (1 + sqrt(5)) / 2."
        )
        templates.firstOrNull { (prefix, _) -> tail.endsWith(prefix) }?.let { return it.second }
        val last = tokens.last().lowercase()
        val next = bigramNext[last]?.firstOrNull()?.first ?: return null
        val next2 = bigramNext[next]?.firstOrNull()?.first
        return if (next2 != null) "$next $next2" else null
    }

    fun checkGrammar(text: String): List<GrammarSuggestion> {
        data class GrammarRule(val regex: Regex, val reason: String, val replacer: (MatchResult) -> String?)
        val suggestions = mutableListOf<GrammarSuggestion>()
        val rules = listOf(
            GrammarRule(Regex("\\b(a)\\s+([aeiouAEIOU][a-zA-Z]+)\\b"), "Use 'an' before vowel sounds") { m ->
                val word = m.groupValues[2].lowercase()
                if (word.startsWith("uni") || word.startsWith("use") || word.startsWith("eu")) null else "an ${m.groupValues[2]}"
            },
            GrammarRule(Regex("\\b(\\w+)\\s+\\1\\b", RegexOption.IGNORE_CASE), "Repeated consecutive word") { m ->
                m.groupValues[1]
            },
            GrammarRule(Regex("\\b(they|we|you)\\s+was\\b", RegexOption.IGNORE_CASE), "Subject-verb agreement ('were')") { m ->
                "${m.groupValues[1]} were"
            },
            GrammarRule(Regex("\\b(he|she|it)\\s+don't\\b", RegexOption.IGNORE_CASE), "Subject-verb agreement ('doesn't')") { m ->
                "${m.groupValues[1]} doesn't"
            },
            GrammarRule(Regex("(^|[.!?]\\s+)(i)\\b"), "Capitalize pronoun 'I'") { m ->
                "${m.groupValues[1]}I"
            }
        )
        for ((regex, reason, replacer) in rules) {
            regex.findAll(text).forEach { match ->
                val rep = replacer(match)
                if (rep != null && rep != match.value) {
                    suggestions += GrammarSuggestion(
                        original = match.value,
                        replacement = rep,
                        reason = reason,
                        rangeStart = match.range.first,
                        rangeEnd = match.range.last + 1
                    )
                }
            }
        }
        return suggestions.take(4)
    }

    fun detectLanguage(text: String): Pair<String, Double> {
        val tokens = tokenize(text).map { it.lowercase() }
        if (tokens.isEmpty()) return "en" to 0.5
        if (text.contains("fun ") || text.contains("const ") || text.contains("=>") || text.contains("def ")) {
            return "code" to 0.92
        }
        var enScore = 0
        var esScore = 0
        var frScore = 0
        var deScore = 0
        for (t in tokens) {
            if (wordFreq.containsKey(t) && t !in spanishMarkers && t !in frenchMarkers && t !in germanMarkers) enScore++
            if (t in spanishMarkers) esScore += 2
            if (t in frenchMarkers) frScore += 2
            if (t in germanMarkers) deScore += 2
        }
        if (text.any { it in listOf('ñ', '¿', '¡') }) esScore += 4
        if (text.any { it in listOf('ç', 'œ', 'ê', 'à') }) frScore += 4
        if (text.any { it in listOf('ß', 'ä', 'ö', 'ü') }) deScore += 4

        val best = listOf("en" to enScore, "es" to esScore, "fr" to frScore, "de" to deScore)
            .maxByOrNull { it.second } ?: ("en" to 1)
        val total = (enScore + esScore + frScore + deScore).coerceAtLeast(1)
        return best.first to (best.second.toDouble() / total).coerceIn(0.45, 0.99)
    }

    private fun collectPrefixMatches(prefix: String, limit: Int): List<Pair<String, Int>> {
        var curr = root
        for (c in prefix) {
            curr = curr.children[c] ?: return emptyList()
        }
        val out = mutableListOf<Pair<String, Int>>()
        fun dfs(node: TrieNode, sb: StringBuilder) {
            if (out.size >= limit * 3) return
            if (node.isWord) {
                out += sb.toString() to node.frequency
            }
            for ((ch, next) in node.children) {
                sb.append(ch)
                dfs(next, sb)
                sb.deleteCharAt(sb.length - 1)
            }
        }
        dfs(curr, StringBuilder(prefix))
        return out.sortedByDescending { it.second }.take(limit)
    }

    private fun weightedDamerauLevenshtein(a: String, b: String): Double {
        val m = a.length
        val n = b.length
        val dp = Array(m + 1) { DoubleArray(n + 1) }
        for (i in 0..m) dp[i][0] = i.toDouble()
        for (j in 0..n) dp[0][j] = j.toDouble()
        for (i in 1..m) {
            for (j in 1..n) {
                val cost = if (a[i - 1] == b[j - 1]) 0.0 else keyProximityCost(a[i - 1], b[j - 1])
                dp[i][j] = min(
                    min(dp[i - 1][j] + 1.0, dp[i][j - 1] + 1.0),
                    dp[i - 1][j - 1] + cost
                )
                if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) {
                    dp[i][j] = min(dp[i][j], dp[i - 2][j - 2] + 0.65)
                }
            }
        }
        return dp[m][n]
    }

    private fun keyProximityCost(c1: Char, c2: Char): Double {
        val p1 = qwertyCoords[c1] ?: return 1.0
        val p2 = qwertyCoords[c2] ?: return 1.0
        val dx = p1.first - p2.first
        val dy = p1.second - p2.second
        val dist = kotlin.math.sqrt(dx * dx + dy * dy)
        return if (dist <= 1.5) 0.55 else 1.0
    }

    fun soundex(word: String): String {
        val clean = word.uppercase().filter { it in 'A'..'Z' }
        if (clean.isEmpty()) return "0000"
        val map = mapOf(
            'B' to '1', 'F' to '1', 'P' to '1', 'V' to '1',
            'C' to '2', 'G' to '2', 'J' to '2', 'K' to '2', 'Q' to '2', 'S' to '2', 'X' to '2', 'Z' to '2',
            'D' to '3', 'T' to '3',
            'L' to '4',
            'M' to '5', 'N' to '5',
            'R' to '6'
        )
        val sb = StringBuilder().append(clean[0])
        var prevCode = map[clean[0]] ?: '0'
        for (i in 1 until clean.length) {
            val code = map[clean[i]] ?: '0'
            if (code != '0' && code != prevCode) {
                sb.append(code)
            }
            prevCode = code
        }
        while (sb.length < 4) sb.append('0')
        return sb.substring(0, 4)
    }

    private fun matchCase(candidate: String, typed: String): String {
        if (typed.all { it.isUpperCase() } && typed.length > 1) return candidate.uppercase()
        if (typed.firstOrNull()?.isUpperCase() == true) {
            return candidate.replaceFirstChar { it.uppercase() }
        }
        return candidate
    }

    fun tokenize(text: String): List<String> =
        Regex("[\\p{L}0-9'_\\-]+").findAll(text).map { it.value }.toList()
}
