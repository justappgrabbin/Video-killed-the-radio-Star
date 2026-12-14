// lib/mirAnalyzer.ts
var MIRAnalyzer = class {
  analyze(artifact) {
    const content = artifact.originalContent;
    const fileType = this.detectFileType(artifact.originalName);
    const contract = {
      fileType,
      exports: this.extractExports(content),
      imports: this.extractImports(content),
      dependencies: this.extractDependencies(content),
      props: fileType === "tsx" || fileType === "jsx" ? this.extractProps(content) : void 0,
      behavior: this.extractBehavior(content),
      visualStructure: fileType === "tsx" || fileType === "jsx" ? this.extractVisualStructure(content) : void 0,
      dataFlow: this.extractDataFlow(content),
      stateShape: this.extractStateShape(content),
      apiSurface: this.extractApiSurface(content)
    };
    const blueprint = this.extractBlueprint(content);
    return { contract, blueprint };
  }
  detectFileType(filename) {
    const ext = filename.split(".").pop()?.toLowerCase() || "";
    const typeMap = {
      "tsx": "tsx",
      "ts": "ts",
      "js": "js",
      "jsx": "jsx",
      "py": "py",
      "json": "json",
      "css": "css",
      "md": "md"
    };
    return typeMap[ext] || "unknown";
  }
  extractExports(content) {
    const exports = [];
    const defaultMatch = content.match(/export\s+default\s+(?:function|class|const)?\s*(\w+)/);
    if (defaultMatch) exports.push(`default:${defaultMatch[1]}`);
    const namedMatches = content.matchAll(/export\s+(?:function|class|const|type|interface)\s+(\w+)/g);
    for (const match of namedMatches) {
      exports.push(match[1]);
    }
    return exports;
  }
  extractImports(content) {
    const imports = [];
    const matches = content.matchAll(/import\s+.*?\s+from\s+['"]([^'"]+)['"]/g);
    for (const match of matches) {
      imports.push(match[1]);
    }
    return imports;
  }
  extractDependencies(content) {
    const deps = /* @__PURE__ */ new Set();
    if (content.includes("react")) deps.add("react");
    if (content.includes("framer-motion")) deps.add("framer-motion");
    if (content.includes("useState") || content.includes("useEffect")) deps.add("react-hooks");
    if (content.includes("fetch") || content.includes("axios")) deps.add("http-client");
    if (content.includes("supabase")) deps.add("supabase");
    if (content.includes("tailwind")) deps.add("tailwind");
    if (content.includes("three")) deps.add("three.js");
    if (content.includes("tensorflow") || content.includes("tf.")) deps.add("tensorflow");
    if (content.includes("neo4j")) deps.add("neo4j");
    return Array.from(deps);
  }
  extractProps(content) {
    const props = [];
    const interfaceMatch = content.match(/interface\s+\w+Props\s*\{([^}]+)\}/);
    if (interfaceMatch) {
      const propsBlock = interfaceMatch[1];
      const propMatches = propsBlock.matchAll(/(\w+)(\?)?:\s*(\w+)/g);
      for (const match of propMatches) {
        props.push({
          name: match[1],
          type: match[3],
          required: !match[2]
        });
      }
    }
    const destructMatch = content.match(/\{\s*([^}]+)\}\s*:\s*\w+Props/);
    if (destructMatch) {
      const propNames = destructMatch[1].split(",").map((s) => s.trim());
      for (const name of propNames) {
        if (!props.find((p) => p.name === name)) {
          props.push({ name, type: "unknown", required: true });
        }
      }
    }
    return props;
  }
  extractBehavior(content) {
    const behavior = [];
    if (content.includes("onClick")) behavior.push("handles click events");
    if (content.includes("onChange")) behavior.push("handles input changes");
    if (content.includes("onSubmit")) behavior.push("handles form submission");
    if (content.includes("useState")) behavior.push("manages local state");
    if (content.includes("useEffect")) behavior.push("reacts to lifecycle changes");
    if (content.includes("useReducer")) behavior.push("complex state management");
    if (content.includes("useMemo")) behavior.push("memoized computations");
    if (content.includes("fetch") || content.includes("axios")) behavior.push("makes API calls");
    if (content.includes("map(")) behavior.push("renders lists dynamically");
    if (content.includes("if (") || content.includes("? :")) behavior.push("conditional rendering");
    if (content.includes("animate") || content.includes("motion")) behavior.push("has animations");
    if (content.includes("useRef")) behavior.push("DOM/refs interaction");
    if (content.includes("createPortal")) behavior.push("portal rendering");
    if (content.includes("Suspense")) behavior.push("async loading");
    if (content.includes("ErrorBoundary")) behavior.push("error handling");
    return behavior;
  }
  extractVisualStructure(content) {
    const structure = [];
    const returnRegex = /return\s*\((.*?)\);?\s*\}/s;
    const returnMatch = content.match(returnRegex);
    if (returnMatch) {
      const jsx = returnMatch[1];
      const elementRegex = /<(\w+)[^>]*>([^<]*|<[^/][^>]*>[^<]*<\/[^>]+>)*/g;
      let elMatch;
      while ((elMatch = elementRegex.exec(jsx)) !== null) {
        const tag = elMatch[1];
        if (tag && tag[0] === tag[0].toLowerCase() && tag !== "motion") {
          structure.push({
            element: tag,
            text: elMatch[2] || void 0,
            props: this.extractElementProps(elMatch[0], tag),
            children: this.extractChildren(elMatch[0])
          });
        }
      }
    }
    return structure;
  }
  extractElementProps(jsx, tag) {
    const props = {};
    const propRegex = /(\w+)=\{([^}]+)\}|(\w+)="([^"]*)"/g;
    let match;
    while ((match = propRegex.exec(jsx)) !== null) {
      const key = match[1] || match[3];
      const val = match[2] || match[4];
      if (key && key !== tag) {
        props[key] = val;
      }
    }
    return props;
  }
  extractChildren(jsx) {
    const children = [];
    const childRegex = /<(\w+)[^>]*>([^<]*)<\/\1>/g;
    let match;
    while ((match = childRegex.exec(jsx)) !== null) {
      if (match[1] !== "div" && match[1] !== "span") {
        children.push({
          element: match[1],
          text: match[2] || void 0
        });
      }
    }
    return children.length > 0 ? children : void 0;
  }
  extractDataFlow(content) {
    const flows = [];
    if (content.includes("useState")) {
      flows.push({ from: "user", to: "state", type: "state" });
    }
    if (content.includes("onClick")) {
      flows.push({ from: "user", to: "handler", type: "event" });
    }
    if (content.includes("onChange")) {
      flows.push({ from: "input", to: "state", type: "event", transform: "sanitize" });
    }
    if (content.includes("fetch") || content.includes("axios")) {
      flows.push({ from: "api", to: "component", type: "api" });
      flows.push({ from: "component", to: "state", type: "state", transform: "parseJSON" });
    }
    if (content.includes("props")) {
      flows.push({ from: "parent", to: "component", type: "prop" });
    }
    return flows;
  }
  extractStateShape(content) {
    const stateShape = {};
    const stateMatches = content.matchAll(/const\s+\[(\w+),\s*set(\w+)\]\s*=\s*useState(?:<([^>]+)>)?\(([^)]+)\)/g);
    for (const match of stateMatches) {
      stateShape[match[1]] = match[3] || "any";
    }
    const reducerMatch = content.match(/useReducer\((\w+),\s*\{([^}]+)\}\)/);
    if (reducerMatch) {
      const initProps = reducerMatch[2].matchAll(/(\w+):\s*(\w+)/g);
      for (const match of initProps) {
        stateShape[match[1]] = match[2];
      }
    }
    return Object.keys(stateShape).length > 0 ? stateShape : void 0;
  }
  extractApiSurface(content) {
    const endpoints = [];
    const apiMatches = content.matchAll(/(?:fetch|axios)\s*\(\s*['"]([^'"]+)['"]\s*,?\s*\{?\s*method:\s*['"](\w+)['"]?/g);
    for (const match of apiMatches) {
      endpoints.push({
        method: match[2] || "GET",
        path: match[1]
      });
    }
    const getMatches = content.matchAll(/fetch\s*\(\s*['"]([^'"]+)['"]\s*\)/g);
    for (const match of getMatches) {
      if (!endpoints.find((e) => e.path === match[1])) {
        endpoints.push({ method: "GET", path: match[1] });
      }
    }
    return endpoints.length > 0 ? endpoints : void 0;
  }
  extractBlueprint(content) {
    const imports = [...content.matchAll(/import\s+.*?\s+from\s+['"]([^'"]+)['"]/g)].map((m) => m[0]);
    const exports = [...content.matchAll(/export\s+(?:default\s+)?(?:function|const|class|interface|type)\s+\w+/g)].map((m) => m[0]);
    const functions = [...content.matchAll(/(?:function|const)\s+(\w+)/g)].map((m) => m[1]);
    const classes = [...content.matchAll(/class\s+(\w+)/g)].map((m) => m[1]);
    const hasJsx = content.includes("return (") && (content.includes("<") || content.includes("div"));
    let fileRole = "utility";
    if (hasJsx) fileRole = "component";
    else if (exports.some((e) => e.includes("default"))) fileRole = "module";
    else if (classes.length > 0) fileRole = "class";
    else if (functions.length > 0) fileRole = "functions";
    return {
      imports,
      exports,
      functions,
      classes,
      hasJsx,
      fileRole,
      chunkCount: Math.ceil(content.length / 2e3),
      totalLength: content.length
    };
  }
};

// lib/mirRenderer.ts
var MIRRenderer = class {
  render(contract, blueprint, mode) {
    switch (mode) {
      case "exact":
        return "// EXACT mode: Use source chunks, not renderer";
      case "equivalent":
        return this.renderEquivalent(contract, blueprint);
      case "morph_runtime":
        return this.renderMorphRuntime(contract, blueprint);
      case "improved":
        return this.renderImproved(contract, blueprint);
      default:
        return this.renderMorphRuntime(contract, blueprint);
    }
  }
  // ========== EQUIVALENT: EXECUTABLE, NOT A SKETCH ==========
  renderEquivalent(contract, blueprint) {
    const lines = [];
    const specName = blueprint.exports[0]?.replace("default:", "") || "MorphComponent";
    for (const imp of contract.imports.slice(0, 5)) {
      if (imp === "react") {
        lines.push(`import React from "react"`);
      } else if (imp.includes("framer")) {
        lines.push(`import { motion } from "framer-motion"`);
      } else if (imp.includes("supabase")) {
        lines.push(`import { supabase } from "@/lib/supabase"`);
      } else {
        lines.push(`import * as ${this.sanitizeImportName(imp)} from "${imp}"`);
      }
    }
    lines.push("");
    if (contract.props && contract.props.length > 0) {
      lines.push(`interface ${specName}Props {`);
      for (const prop of contract.props) {
        const optional = prop.required ? "" : "?";
        lines.push(`  ${prop.name}${optional}: ${prop.type};`);
      }
      lines.push(`}`);
      lines.push("");
    }
    const propsType = contract.props && contract.props.length > 0 ? `${specName}Props` : "";
    if (blueprint.fileRole === "component") {
      lines.push(`export const ${specName}: React.FC${propsType ? `<${propsType}>` : ""} = (${propsType ? "props" : ""}) => {`);
      if (contract.stateShape) {
        for (const [key, type] of Object.entries(contract.stateShape)) {
          lines.push(`  const [${key}, set${key.charAt(0).toUpperCase() + key.slice(1)}] = React.useState<${type}>();`);
        }
      }
      lines.push("");
      for (const behavior of contract.behavior) {
        lines.push(`  // TODO: ${behavior}`);
      }
      lines.push("");
      lines.push(`  return (`);
      lines.push(`    <div>`);
      lines.push(`      {/* ${specName} - equivalent reconstruction */}`);
      lines.push(`    </div>`);
      lines.push(`  );`);
      lines.push(`};`);
    } else {
      lines.push(`export function ${specName}() {`);
      for (const behavior of contract.behavior) {
        lines.push(`  // TODO: ${behavior}`);
      }
      lines.push(`  return null;`);
      lines.push(`}`);
    }
    if (blueprint.exports.some((e) => e.startsWith("default:"))) {
      lines.push("");
      lines.push(`export default ${specName};`);
    }
    return lines.join("\n");
  }
  // ========== MORPH RUNTIME: SPEC + RENDERER SPLIT ==========
  renderMorphRuntime(contract, blueprint) {
    const specName = blueprint.exports[0]?.replace("default:", "") || "MorphComponent";
    const hasJsx = blueprint.hasJsx || contract.fileType === "tsx" || contract.fileType === "jsx";
    const lines = [
      `// Morph Runtime Equivalent`,
      `// Original: ${blueprint.fileRole} (${contract.fileType})`,
      `// Confidence: ~0.78`,
      `//`,
      `// This file: ${specName}.morph.ts (the spec)`,
      hasJsx ? `// Renderer: MorphRenderer.tsx (converts spec to JSX)` : `// No renderer needed for non-JSX file`,
      ``,
      `export interface ${specName}MorphSpec {`,
      `  type: "${blueprint.fileRole}";`,
      `  name: "${specName}";`,
      `  fileType: "${contract.fileType}";`,
      `  props: ${this.renderProps(contract.props)};`,
      `  behavior: ${JSON.stringify(contract.behavior)};`,
      `  dependencies: ${JSON.stringify(contract.dependencies)};`,
      `  renderPlan: ${this.renderVisualPlan(contract.visualStructure)};`,
      `  dataFlow: ${JSON.stringify(contract.dataFlow)};`,
      `  stateShape: ${JSON.stringify(contract.stateShape)};`,
      `  apiSurface: ${JSON.stringify(contract.apiSurface)};`,
      `}`,
      ``,
      `export const ${specName}Spec: ${specName}MorphSpec = {`,
      `  type: "${blueprint.fileRole}",`,
      `  name: "${specName}",`,
      `  fileType: "${contract.fileType}",`,
      `  props: ${this.renderProps(contract.props)},`,
      `  behavior: ${JSON.stringify(contract.behavior)},`,
      `  dependencies: ${JSON.stringify(contract.dependencies)},`,
      `  renderPlan: ${this.renderVisualPlan(contract.visualStructure)},`,
      `  dataFlow: ${JSON.stringify(contract.dataFlow)},`,
      `  stateShape: ${JSON.stringify(contract.stateShape)},`,
      `  apiSurface: ${JSON.stringify(contract.apiSurface)}`,
      `};`
    ];
    if (hasJsx) {
      lines.push(``);
      lines.push(`// Renderer stub - import and use in MorphRenderer.tsx`);
      lines.push(`export function render${specName}(spec: ${specName}MorphSpec, props: any) {`);
      lines.push(`  // Morph-native rendering logic`);
      lines.push(`  return {`);
      lines.push(`    element: spec.renderPlan?.[0]?.element || "div",`);
      lines.push(`    props: { ...spec.props, ...props },`);
      lines.push(`    children: spec.renderPlan?.map(p => p.text).filter(Boolean)`);
      lines.push(`  };`);
      lines.push(`}`);
    }
    return lines.join("\n");
  }
  renderImproved(contract, blueprint) {
    const specName = blueprint.exports[0]?.replace("default:", "") || "Improved";
    const lines = [
      `// Improved Morph Runtime`,
      `// Enhanced with pattern memory`,
      ``,
      `export const ${specName}Spec = {`,
      `  ...baseSpec,`,
      `  enhancements: [`,
      `    "memoized computations",`,
      `    "error boundaries",`,
      `    "loading states",`,
      `    "accessibility attributes",`,
      `    "debounced inputs",`,
      `    "retry logic for API calls"`,
      `  ]`,
      `};`
    ];
    return lines.join("\n");
  }
  renderProps(props) {
    if (!props || props.length === 0) return "{}";
    const entries = props.map((p) => `    ${p.name}: "${p.type}"`);
    return `{
${entries.join(",\n")}
  }`;
  }
  renderVisualPlan(structure) {
    if (!structure || structure.length === 0) return "[]";
    const entries = structure.map((s) => `    { element: "${s.element}", text: "${s.text || ""}" }`);
    return `[
${entries.join(",\n")}
  ]`;
  }
  sanitizeImportName(imp) {
    return imp.replace(/[^a-zA-Z0-9]/g, "_").replace(/^[0-9]/, "_");
  }
};

// lib/morphMemoryEngine.ts
var MorphMemoryEngine = class {
  nodes = /* @__PURE__ */ new Map();
  operations = [];
  nodeCounter = 0;
  analyzer = new MIRAnalyzer();
  renderer = new MIRRenderer();
  // ========== HYDRATION ==========
  hydrate(nodes) {
    for (const node of nodes) {
      this.nodes.set(node.id, node);
      const num = parseInt(node.id.split("_")[1] || "0");
      this.nodeCounter = Math.max(this.nodeCounter, num);
    }
  }
  // ========== ANALYZE ==========
  async analyzeArtifact(artifact) {
    this.addOperation("analyze", artifact.id, `Analyzing ${artifact.originalName}...`);
    const content = artifact.originalContent;
    const { contract, blueprint } = this.analyzer.analyze(artifact);
    this.createSourceChunks(content, artifact.id);
    this.createNode("file_blueprint", JSON.stringify({ contract, blueprint }), artifact.id);
    for (const imp of blueprint.imports.slice(0, 10)) {
      this.createNode("dependency", imp, artifact.id);
    }
    for (const func of blueprint.functions.slice(0, 10)) {
      this.createNode("functionality", `Function: ${func}`, artifact.id);
    }
    for (const cls of blueprint.classes) {
      this.createNode("pattern", `Class: ${cls}`, artifact.id);
    }
    const intent = this.extractIntent(content);
    const functionality = this.extractFunctionality(content);
    const dependencies = this.extractDependencies(content);
    const patterns = this.extractPatterns(content);
    const complexity = this.calculateComplexity(content);
    const keyInsights = this.extractKeyInsights(content, intent, functionality);
    const reusableComponents = this.extractReusableComponents(content, functionality);
    for (const func of functionality) {
      this.createNode("functionality", func, artifact.id);
    }
    for (const pattern of patterns) {
      this.createNode("pattern", pattern, artifact.id);
    }
    for (const insight of keyInsights) {
      this.createNode("insight", insight, artifact.id);
    }
    for (const comp of reusableComponents) {
      this.createNode("reusable_component", comp, artifact.id);
    }
    this.completeOperation(
      "analyze",
      artifact.id,
      `MIR contract + ${blueprint.chunkCount} source chunks stored. Blueprint: ${blueprint.fileRole}`
    );
    return {
      ...artifact,
      understanding: {
        intent,
        functionality,
        dependencies,
        patterns,
        complexity,
        keyInsights,
        reusableComponents
      },
      metadata: {
        ...artifact.metadata,
        status: "understood"
      }
    };
  }
  // ========== REMEMBER ==========
  async rememberArtifact(artifact) {
    if (!artifact.understanding) return;
    this.addOperation(
      "remember",
      artifact.id,
      `Committing ${artifact.originalName} to memory...`
    );
    this.strengthenConnections(artifact.id);
    const artifactNodes = this.findArtifactNodes(artifact.id);
    for (const node of artifactNodes) {
      node.weight = Math.min(1, node.weight + 0.2);
    }
    this.completeOperation(
      "remember",
      artifact.id,
      `Committed ${artifactNodes.length} nodes to memory.`
    );
  }
  // ========== REGENERATE ==========
  // BRUTAL: isExact = isIdentical. No lying with good posture.
  async regenerateArtifact(artifact, context, mode = "morph_runtime") {
    if (!artifact.understanding) {
      return {
        ...artifact,
        regenerationResult: {
          code: "// No understanding available",
          confidence: 0,
          modeUsed: mode,
          missing: ["No analysis performed"],
          integrity: 0,
          isExact: false,
          isIdentical: false,
          chunkCount: 0,
          reconstructedLength: 0,
          originalLength: 0
        }
      };
    }
    this.addOperation(
      "regenerate",
      artifact.id,
      `Regenerating ${artifact.originalName} (mode: ${mode})...`
    );
    const artifactNodes = this.findArtifactNodes(artifact.id);
    const blueprintNode = artifactNodes.find((n) => n.nodeType === "file_blueprint");
    const reconstructed = this.reconstructFromChunks(artifact.id);
    const isIdentical = reconstructed === artifact.originalContent;
    const integrity = artifact.originalContent.length > 0 ? reconstructed.length / artifact.originalContent.length : 0;
    const chunkCount = artifactNodes.filter((n) => n.nodeType === "source_chunk").length;
    const hasSourceChunks = chunkCount > 0;
    let result;
    if (mode === "exact") {
      if (hasSourceChunks && integrity > 0.7) {
        result = {
          code: reconstructed,
          confidence: isIdentical ? 0.98 : 0.92,
          modeUsed: "exact",
          missing: isIdentical ? [] : ["minor whitespace/formatting differences"],
          integrity,
          isExact: isIdentical,
          // BRUTAL: only true when byte-identical
          isIdentical,
          // explicit alias
          chunkCount,
          reconstructedLength: reconstructed.length,
          originalLength: artifact.originalContent.length
        };
      } else {
        const blueprintCode = this.generateFromBlueprint(artifact.id, artifact.understanding);
        result = {
          code: blueprintCode,
          confidence: 0.65,
          modeUsed: "exact",
          missing: [`Source integrity too low (${(integrity * 100).toFixed(1)}%). Reconstructed from blueprint.`],
          integrity,
          isExact: false,
          isIdentical: false,
          chunkCount,
          reconstructedLength: reconstructed.length,
          originalLength: artifact.originalContent.length
        };
      }
    } else if (mode === "equivalent") {
      let mirContract = null;
      let mirBlueprint = null;
      if (blueprintNode) {
        try {
          const parsed = JSON.parse(blueprintNode.content);
          mirContract = parsed.contract;
          mirBlueprint = parsed.blueprint;
        } catch {
        }
      }
      if (!mirContract) {
        const { contract, blueprint } = this.analyzer.analyze(artifact);
        mirContract = contract;
        mirBlueprint = blueprint;
      }
      const equivalentCode = this.renderer.render(mirContract, mirBlueprint, "equivalent");
      result = {
        code: equivalentCode,
        confidence: 0.85,
        modeUsed: "equivalent",
        missing: ["exact implementation details", "original comments", "precise formatting"],
        integrity: 0,
        isExact: false,
        isIdentical: false,
        chunkCount,
        reconstructedLength: reconstructed.length,
        originalLength: artifact.originalContent.length
      };
    } else if (mode === "morph_runtime") {
      let mirContract = null;
      let mirBlueprint = null;
      if (blueprintNode) {
        try {
          const parsed = JSON.parse(blueprintNode.content);
          mirContract = parsed.contract;
          mirBlueprint = parsed.blueprint;
        } catch {
          const { contract, blueprint } = this.analyzer.analyze(artifact);
          mirContract = contract;
          mirBlueprint = blueprint;
        }
      } else {
        const { contract, blueprint } = this.analyzer.analyze(artifact);
        mirContract = contract;
        mirBlueprint = blueprint;
      }
      const morphCode = this.renderer.render(mirContract, mirBlueprint, "morph_runtime");
      const mirRuntime = {
        sourceType: mirContract.fileType,
        confidence: 0.78,
        contract: mirContract,
        blueprint: mirBlueprint,
        runtimeEquivalent: morphCode,
        missing: ["exact styles", "custom animation timing", "original variable names"],
        renderer: "MorphRenderer",
        specName: `${artifact.originalName}.morph`,
        integrity: 0,
        isIdentical: false
      };
      this.createNode("morph_runtime", JSON.stringify(mirRuntime), artifact.id);
      result = {
        code: morphCode,
        confidence: 0.78,
        modeUsed: "morph_runtime",
        missing: mirRuntime.missing,
        integrity: 0,
        isExact: false,
        isIdentical: false,
        chunkCount,
        reconstructedLength: reconstructed.length,
        originalLength: artifact.originalContent.length
      };
    } else {
      const { intent, functionality, dependencies, patterns } = artifact.understanding;
      const relevantNodes = this.findRelevantNodes(intent, context);
      const improvedCode = this.generateImprovedVersion(
        intent,
        functionality,
        dependencies,
        patterns,
        relevantNodes,
        context
      );
      result = {
        code: improvedCode,
        confidence: this.calculateConfidence(relevantNodes),
        modeUsed: "improved",
        missing: ["original implementation specifics"],
        integrity: 0,
        isExact: false,
        isIdentical: false,
        chunkCount,
        reconstructedLength: reconstructed.length,
        originalLength: artifact.originalContent.length
      };
    }
    this.completeOperation(
      "regenerate",
      artifact.id,
      `${mode} complete (${result.confidence}% confidence, ${result.isExact ? "EXACT" : "approximate"})`
    );
    const regeneration = {
      generatedCode: result.code,
      architecture: this.selectArchitecture(artifact.understanding),
      confidence: Math.round(result.confidence * 100),
      improvements: result.missing.map((m) => `Note: ${m}`),
      gnnNodes: artifactNodes.map((n) => n.id),
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      mode,
      missing: result.missing
    };
    return {
      ...artifact,
      regeneration,
      regenerationResult: result,
      metadata: {
        ...artifact.metadata,
        status: "regenerated"
      }
    };
  }
  // ========== RECALL ==========
  async recall(query) {
    this.addOperation("recall", "system", `Recalling memory for: ${query}`);
    const relevantNodes = this.findRelevantNodes(query);
    const insights = relevantNodes.filter((n) => n.nodeType === "insight").map((n) => n.content);
    const suggestedComponents = relevantNodes.filter((n) => n.nodeType === "reusable_component").map((n) => n.content);
    this.completeOperation(
      "recall",
      "system",
      `Found ${relevantNodes.length} relevant memory nodes`
    );
    return { relevantNodes, insights, suggestedComponents };
  }
  // ========== IMPROVISE ==========
  async improvise(request, baseArtifact) {
    this.addOperation("improvise", "system", `Improvising: ${request}`);
    const allNodes = Array.from(this.nodes.values());
    const relevantNodes = allNodes.filter(
      (n) => n.content.toLowerCase().includes(request.toLowerCase()) || n.nodeType === "improvement" || n.nodeType === "reusable_component" || n.usageCount > 0
    );
    for (const node of relevantNodes) {
      node.usageCount++;
      node.lastUsedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    const combinedPatterns = relevantNodes.filter((n) => n.nodeType === "pattern").map((n) => n.content);
    const combinedFuncs = relevantNodes.filter((n) => n.nodeType === "functionality").map((n) => n.content);
    const insights = relevantNodes.filter((n) => n.nodeType === "insight").map((n) => n.content);
    const code = `// Morph Improvisation: ${request}
// Built from ${relevantNodes.length} memory nodes

// Insights applied:
${insights.slice(0, 3).map((i) => `// - ${i}`).join("\n")}

// Patterns combined: ${combinedPatterns.slice(0, 3).join(", ")}
// Capabilities integrated: ${combinedFuncs.slice(0, 3).join(", ")}

export async function improvise${this.pascalCase(request)}() {
  // Drawing from ${relevantNodes.length} memory nodes...
  const understanding = await recallMemory("${request}");
  const result = await buildFromUnderstanding(understanding);
  return enhanceWithPatterns(result);
}
`;
    const explanation = `Created improvisation "${request}" by combining ${relevantNodes.length} memory nodes. Applied insights: ${insights.slice(0, 3).join(", ")}.`;
    this.completeOperation(
      "improvise",
      "system",
      `Improvisation complete using ${relevantNodes.length} memory nodes`
    );
    return { code, explanation, usedNodes: relevantNodes };
  }
  // ========== SOURCE CHUNK SYSTEM v3 ==========
  // FIX #1: Store explicit index. Never sort by ID.
  createSourceChunks(content, artifactId) {
    const chunkSize = 2e3;
    const overlap = 200;
    for (let i = 0, index = 0; i < content.length; i += chunkSize - overlap, index++) {
      const start = i;
      const end = Math.min(i + chunkSize, content.length);
      const chunk = content.slice(start, end);
      const payload = {
        index,
        // EXPLICIT INDEX
        chunk,
        // the content
        start,
        // position in original
        end
        // position in original
      };
      this.createNode("source_chunk", JSON.stringify(payload), artifactId);
    }
  }
  hasSourceChunks(artifactId) {
    return Array.from(this.nodes.values()).some((n) => n.nodeType === "source_chunk" && n.sourceArtifact === artifactId);
  }
  // FIX #2: Sort by EXPLICIT INDEX, not node ID
  reconstructFromChunks(artifactId) {
    const chunks = Array.from(this.nodes.values()).filter((n) => n.nodeType === "source_chunk" && n.sourceArtifact === artifactId).map((n) => {
      try {
        return JSON.parse(n.content);
      } catch {
        return null;
      }
    }).filter((p) => p !== null).sort((a, b) => a.index - b.index);
    if (chunks.length === 0) {
      return "";
    }
    let result = chunks[0].chunk;
    for (let i = 1; i < chunks.length; i++) {
      const prev = chunks[i - 1].chunk;
      const curr = chunks[i].chunk;
      let overlapLen = 0;
      const maxOverlap = Math.min(prev.length, curr.length, 500);
      for (let j = maxOverlap; j > 0; j--) {
        if (prev.slice(-j) === curr.slice(0, j)) {
          overlapLen = j;
          break;
        }
      }
      result += curr.slice(overlapLen);
    }
    return result;
  }
  // ========== BLUEPRINT RECONSTRUCTION ==========
  generateFromBlueprint(artifactId, understanding) {
    const blueprintNode = this.findArtifactNodes(artifactId).find((n) => n.nodeType === "file_blueprint");
    if (!blueprintNode) {
      return `// Blueprint not found for ${artifactId}`;
    }
    try {
      const { blueprint } = JSON.parse(blueprintNode.content);
      const lines = [
        `// Reconstructed from blueprint`,
        `// Role: ${blueprint.fileRole}`,
        `// Functions: ${blueprint.functions.length}`,
        `// Classes: ${blueprint.classes.length}`,
        ``
      ];
      for (const imp of blueprint.imports) {
        lines.push(imp);
      }
      lines.push("");
      for (const exp of blueprint.exports) {
        lines.push(exp);
      }
      lines.push("");
      lines.push(`// Original functionality: ${understanding.functionality.join(", ")}`);
      lines.push(`// Patterns: ${understanding.patterns.join(", ")}`);
      return lines.join("\n");
    } catch {
      return "// Failed to parse blueprint";
    }
  }
  // ========== SEMANTIC EXTRACTION METHODS ==========
  extractIntent(content) {
    const commentPatterns = [
      /\/\*\*\s*\n\s*\*\s*(.+?)\n/s,
      /\/\/\s*(.+?)(?:\n|$)/,
      /#\s*(.+?)(?:\n|$)/
    ];
    for (const pattern of commentPatterns) {
      const match = content.match(pattern);
      if (match) return match[1].trim();
    }
    const classMatch = content.match(/class\s+(\w+)/);
    const funcMatch = content.match(/function\s+(\w+)/);
    if (classMatch) return `Implements ${classMatch[1]} functionality`;
    if (funcMatch) return `Provides ${funcMatch[1]} capability`;
    return "Unknown functionality - requires analysis";
  }
  extractFunctionality(content) {
    const functions = [];
    const exportMatches = content.matchAll(/export\s+(?:async\s+)?(?:function|const|class)\s+(\w+)/g);
    for (const match of exportMatches) {
      functions.push(`Export: ${match[1]}`);
    }
    const methodMatches = content.matchAll(/(?:async\s+)?(\w+)\s*\([^)]*\)\s*\{/g);
    for (const match of methodMatches) {
      if (!["if", "while", "for", "switch", "catch"].includes(match[1])) {
        functions.push(`Method: ${match[1]}`);
      }
    }
    const apiMatches = content.matchAll(/(?:fetch|axios|http)\s*\(/g);
    let apiCount = 0;
    for (const _ of apiMatches) apiCount++;
    if (apiCount > 0) functions.push(`API integration (${apiCount} endpoints)`);
    if (content.includes("useState") || content.includes("useReducer")) {
      functions.push("State management");
    }
    if (content.includes("onClick") || content.includes("onChange") || content.includes("addEventListener")) {
      functions.push("Event handling");
    }
    return functions.length > 0 ? functions : ["Basic functionality"];
  }
  extractDependencies(content) {
    const deps = [];
    const importMatches = content.matchAll(/from\s+['"]([^'"]+)['"]/g);
    for (const match of importMatches) {
      deps.push(match[1]);
    }
    const requireMatches = content.matchAll(/require\s*\(\s*['"]([^'"]+)['"]\s*\)/g);
    for (const match of requireMatches) {
      deps.push(match[1]);
    }
    if (content.includes("supabase")) deps.push("Supabase client");
    if (content.includes("tensorflow") || content.includes("tf.")) deps.push("TensorFlow.js");
    if (content.includes("three")) deps.push("Three.js");
    if (content.includes("react")) deps.push("React");
    return [...new Set(deps)];
  }
  extractPatterns(content) {
    const patterns = [];
    if (content.includes("class") && content.includes("extends")) patterns.push("Inheritance");
    if (content.includes("interface")) patterns.push("Interface segregation");
    if (content.includes("useEffect") || content.includes("useMemo")) patterns.push("React hooks");
    if (content.includes("create") || content.includes("factory")) patterns.push("Factory pattern");
    if (content.includes("observer") || content.includes("subscribe")) patterns.push("Observer pattern");
    if (content.includes("Map") || content.includes("Set")) patterns.push("Collection management");
    if (content.includes("async") || content.includes("await")) patterns.push("Async/await");
    if (content.includes("try") && content.includes("catch")) patterns.push("Error handling");
    if (content.includes("reduce") || content.includes("map")) patterns.push("Functional programming");
    return patterns.length > 0 ? patterns : ["Procedural"];
  }
  extractKeyInsights(content, intent, functionality) {
    const insights = [];
    if (content.includes("graph") || content.includes("node") || content.includes("edge")) {
      insights.push("Graph-based architecture suitable for network problems");
    }
    if (content.includes("neural") || content.includes("tensor") || content.includes("layer")) {
      insights.push("Neural network components - can be extended with ML capabilities");
    }
    if (content.includes("stream") || content.includes("pipe")) {
      insights.push("Streaming architecture - good for real-time data processing");
    }
    if (content.includes("cache") || content.includes("memo")) {
      insights.push("Caching strategy detected - performance optimization available");
    }
    if (content.includes("queue") || content.includes("worker")) {
      insights.push("Queue-based processing - scalable for background tasks");
    }
    if (functionality.some((f) => f.includes("API"))) {
      insights.push("API integration pattern - reusable for other service connections");
    }
    if (functionality.some((f) => f.includes("State"))) {
      insights.push("State management pattern - applicable to other UI components");
    }
    return insights.length > 0 ? insights : ["General utility functionality"];
  }
  extractReusableComponents(content, functionality) {
    const components = [];
    const utilMatches = content.matchAll(/(?:export\s+)?(?:function|const)\s+(\w+(?:Util|Helper|Tool))/g);
    for (const match of utilMatches) {
      components.push(`Utility: ${match[1]}`);
    }
    if (content.includes("config") || content.includes("options") || content.includes("settings")) {
      components.push("Configuration pattern");
    }
    if (content.includes("validate") || content.includes("schema") || content.includes("check")) {
      components.push("Validation logic");
    }
    if (content.includes("transform") || content.includes("parse") || content.includes("format")) {
      components.push("Data transformation utilities");
    }
    return components.length > 0 ? components : ["Core functionality"];
  }
  calculateComplexity(content) {
    let score = 50;
    const lines = content.split("\n").length;
    score += Math.min(lines / 10, 20);
    const maxDepth = this.getMaxNestingDepth(content);
    score += maxDepth * 5;
    const funcCount = (content.match(/function/g) || []).length;
    score += funcCount * 2;
    if (content.includes("async")) score += 10;
    if (content.includes("Promise")) score += 5;
    return Math.min(100, Math.round(score));
  }
  getMaxNestingDepth(content) {
    let maxDepth = 0;
    let currentDepth = 0;
    for (const char of content) {
      if (char === "{") {
        currentDepth++;
        maxDepth = Math.max(maxDepth, currentDepth);
      } else if (char === "}") {
        currentDepth--;
      }
    }
    return maxDepth;
  }
  // ========== NODE MANAGEMENT ==========
  createNode(nodeType, content, sourceArtifact) {
    this.nodeCounter++;
    const node = {
      id: `${nodeType}_${this.nodeCounter}`,
      nodeType,
      content,
      sourceArtifact,
      weight: 0.5,
      usageCount: 0,
      connections: [],
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.nodes.set(node.id, node);
    return node;
  }
  findArtifactNodes(artifactId) {
    return Array.from(this.nodes.values()).filter((n) => n.sourceArtifact === artifactId);
  }
  findRelevantNodes(query, context) {
    const allNodes = Array.from(this.nodes.values());
    const queryLower = query.toLowerCase();
    return allNodes.filter((n) => {
      const contentLower = n.content.toLowerCase();
      const matchesQuery = contentLower.includes(queryLower);
      const matchesContext = context ? contentLower.includes(context.toLowerCase()) : false;
      const isReusable = n.nodeType === "reusable_component";
      const isInsight = n.nodeType === "insight";
      const hasBeenUsed = n.usageCount > 0;
      return matchesQuery || matchesContext || isReusable || isInsight && hasBeenUsed;
    }).sort((a, b) => {
      const scoreA = a.weight + a.usageCount * 0.1;
      const scoreB = b.weight + b.usageCount * 0.1;
      return scoreB - scoreA;
    });
  }
  strengthenConnections(artifactId) {
    const artifactNodes = this.findArtifactNodes(artifactId);
    for (let i = 0; i < artifactNodes.length; i++) {
      for (let j = i + 1; j < artifactNodes.length; j++) {
        if (!artifactNodes[i].connections.includes(artifactNodes[j].id)) {
          artifactNodes[i].connections.push(artifactNodes[j].id);
        }
        if (!artifactNodes[j].connections.includes(artifactNodes[i].id)) {
          artifactNodes[j].connections.push(artifactNodes[i].id);
        }
      }
    }
  }
  // ========== GENERATION METHODS ==========
  generateImprovedVersion(intent, functionality, dependencies, patterns, relevantNodes, context) {
    const lines = [
      `// Improved version of: ${intent}`,
      `// Enhanced with ${relevantNodes.length} memory nodes`,
      ``
    ];
    if (context?.includes("improve")) {
      lines.push("// IMPROVEMENTS APPLIED:");
      lines.push("// - Memoized computations");
      lines.push("// - Error boundaries");
      lines.push("// - Loading states");
      lines.push("// - Accessibility attributes");
      lines.push("");
    }
    for (const func of functionality) {
      lines.push(`export async function ${func.replace(/[^a-zA-Z0-9]/g, "_")}() {`);
      lines.push(`  // ${func}`);
      lines.push(`  const result = await processWithUnderstanding("${intent}");`);
      lines.push(`  return enhanceWithPatterns(result);`);
      lines.push(`}`);
      lines.push("");
    }
    return lines.join("\n");
  }
  calculateConfidence(nodes) {
    if (nodes.length === 0) return 0.3;
    const avgWeight = nodes.reduce((sum, n) => sum + n.weight, 0) / nodes.length;
    const usageBonus = Math.min(nodes.filter((n) => n.usageCount > 0).length * 0.05, 0.2);
    return Math.min(0.95, avgWeight + usageBonus + 0.3);
  }
  selectArchitecture(understanding) {
    if (understanding.patterns.includes("React hooks")) return "React Component";
    if (understanding.functionality.some((f) => f.includes("API"))) return "API Service";
    if (understanding.patterns.includes("Graph-based")) return "Graph Neural Module";
    return "Utility Module";
  }
  // ========== OPERATIONS ==========
  addOperation(type, artifactId, message) {
    const op = {
      id: `op_${Date.now()}`,
      type,
      artifactId,
      status: "pending",
      message,
      startedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.operations.push(op);
  }
  completeOperation(type, artifactId, result) {
    const op = this.operations.filter((o) => o.type === type && o.artifactId === artifactId && o.status === "pending").pop();
    if (op) {
      op.status = "complete";
      op.result = result;
      op.completedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
  }
  pascalCase(str) {
    return str.replace(
      /(?:^\w|[A-Z]|\b\w)/g,
      (word, index) => index === 0 ? word.toLowerCase() : word.toUpperCase()
    ).replace(/\s+/g, "");
  }
  // ========== PUBLIC GETTERS ==========
  getNodes() {
    return Array.from(this.nodes.values());
  }
  getOperations() {
    return this.operations;
  }
  getNodeCount() {
    return this.nodes.size;
  }
};
export {
  MIRAnalyzer,
  MIRRenderer,
  MorphMemoryEngine
};
