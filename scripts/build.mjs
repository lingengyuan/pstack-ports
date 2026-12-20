#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, posix, relative, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const AGY_OUT = join(ROOT, "agy");
const PI_OUT = join(ROOT, "pi");
const OMP_OUT = join(ROOT, "omp");
const PKG_JSON_PATH = join(ROOT, "package.json");

const AGY_ADAPTER_SRC = join(ROOT, "adapter", "antigravity.md");
const AGY_POTETO_MAIN_SRC = join(ROOT, "adapter", "agents", "poteto.md");
const PI_ADAPTER_SRC = join(ROOT, "adapter", "pi.md");
const OMP_ADAPTER_SRC = join(ROOT, "adapter", "omp.md");

const AGY_ADAPTER_REL = "docs/harness/antigravity.md";
const PI_ADAPTER_REL = "docs/harness/pi.md";
const OMP_ADAPTER_REL = "docs/harness/omp.md";
const GUIDE_REL = "docs/guide";

const UPSTREAM_REPO = "https://github.com/cursor/plugins.git";
const UPSTREAM_GITHUB = "https://github.com/cursor/plugins";
const PORT_REPO = "https://github.com/lingengyuan/pstack-ports";

const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LINK_RE = /\]\(([^)\s]+)\)/g;
const SWARM_RENAMED = "pstack-swarm";

const AGY_ALLOWED_MODELS = new Set(["inherit", "flash_lite", "flash", "pro"]);
const AGY_ALLOWED_PLUGIN_KEYS = new Set([
  "name",
  "displayName",
  "version",
  "description",
  "logo",
  "suggestedPrompts",
  "author",
  "homepage",
  "repository",
  "disabled",
]);

const PI_SHORTCUT_PROMPTS = [
  {
    name: "poteto-mode",
    hint: "[task or goal]",
    fallback: "Apply poteto-mode to the current task or workspace.",
  },
  {
    name: "interrogate",
    hint: "[diff, PR, or claim]",
    fallback: "Interrogate the current branch diff and prove any bugs or risks.",
  },
  {
    name: "arena",
    hint: "[problem or design question]",
    fallback: "Run an arena comparison for the current design problem.",
  },
  {
    name: "architect",
    hint: "[system or feature]",
    fallback: "Design the architecture for the current task before writing code.",
  },
  {
    name: "blast-radius",
    hint: "[change or target]",
    fallback: "Analyze the blast radius of the current or planned changes.",
  },
  {
    name: "correct",
    hint: "[bug or recurring failure]",
    fallback: "Trace the root cause and fix it at the highest structural lever.",
  },
  {
    name: "unslop",
    hint: "[file or text]",
    fallback: "Tighten the target writing and cut AI prose patterns.",
  },
];

const TERMS = [
  { key: "`Task`", re: /`Task`|\bTask (tool|subagent|call)/ },
  { key: "`AskQuestion`", re: /AskQuestion/ },
  { key: "todolist", re: /\btodo ?list\b/i },
  { key: "generalPurpose", re: /generalPurpose/ },
  { key: "poteto-agent", re: /poteto-agent/ },
  { key: "comment-sicko", re: /comment-sicko/ },
  { key: "`readonly: true`", re: /readonly: (true|false)|readonly\/Ask/ },
  { key: '`environment: "cloud"`', re: /environment: "(cloud|local)"/ },
  { key: "cloud_base_branch", re: /cloud_base_branch/ },
  { key: "`run_in_background: true`", re: /run_in_background/ },
  { key: "`resume`", re: /`resume`/ },
  { key: "`file_attachments`", re: /file_attachments/ },
  { key: "`claude-*`", re: /\bclaude-[a-z]+-\d/ },
  { key: "`grok-*`", re: /\bgrok-\d/ },
  { key: "`gpt-*`", re: /\bgpt-\d/ },
  { key: "`inherit-parent`", re: /inherit-parent/ },
  { key: "pstack-models.mdc", re: /pstack-models\.mdc/ },
  { key: ".cursor/skills/", re: /\.cursor\/skills/ },
  { key: "~/.cursor/plugins/", re: /\.cursor\/plugins|\.cursor-plugin/ },
  { key: ".cursor/rules/", re: /\.cursor\/rules|always-applied rule/ },
  { key: "agent-transcripts", re: /agent-transcripts|\.cursor\/projects/ },
  {
    key: "Cursor Automations",
    re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool/,
  },
];
const ROUTE_KEY = "Run another pstack skill";

function readJsonFile(filePath) {
  const raw = readFileSync(filePath, "utf8");
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${filePath}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function parseArgs(argv) {
  const args = { upstream: null, fetch: false, check: false, writeSha: null, target: "all" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--upstream") {
      args.upstream = argv[++i];
    } else if (arg === "--fetch") {
      args.fetch = true;
    } else if (arg === "--check") {
      args.check = true;
    } else if (arg === "--write-sha") {
      args.writeSha = argv[++i];
    } else if (arg === "--target") {
      args.target = argv[++i];
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!["all", "agy", "pi", "omp"].includes(args.target)) {
    throw new Error(`Invalid --target value: ${args.target} (expected all, agy, pi, or omp)`);
  }
  return args;
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name === ".DS_Store" || name === "node_modules") return [];
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function readEntry(path) {
  return {
    bytes: readFileSync(path),
    executable: (statSync(path).mode & 0o111) !== 0,
  };
}

function stripFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n*/);
  if (!match) return { frontmatter: "", body: markdown };
  return { frontmatter: match[1], body: markdown.slice(match[0].length) };
}

function parseSimpleFrontmatter(frontmatter) {
  const out = {};
  const lines = frontmatter.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if (val === ">-" || val === ">" || val === "|-" || val === "|") {
      const folded = [];
      while (i + 1 < lines.length && /^[ \t]+/.test(lines[i + 1])) {
        folded.push(lines[++i].trim());
      }
      val = folded.join(" ");
    } else {
      val = val.replace(/^(["'])(.*)\1$/, "$2");
    }
    out[key] = val;
  }
  return out;
}

function fetchUpstream() {
  const tmpDir = join(ROOT, ".tmp", "upstream-cursor-plugins");
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(dirname(tmpDir), { recursive: true });
  execFileSync(
    "git",
    ["clone", "--depth", "1", "--filter=blob:none", "--sparse", UPSTREAM_REPO, tmpDir],
    { stdio: "inherit" }
  );
  execFileSync("git", ["-C", tmpDir, "sparse-checkout", "set", "pstack"], {
    stdio: "inherit",
  });
  const sha = execFileSync(
    "git",
    ["-C", tmpDir, "log", "-1", "--format=%H", "--", "pstack"],
    { encoding: "utf8" }
  ).trim();
  const headSha = execFileSync("git", ["-C", tmpDir, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  return { pstackDir: join(tmpDir, "pstack"), sha: sha || headSha };
}

function rewriteSwarmReferences(text) {
  return text
    .replaceAll("../swarm/", `../${SWARM_RENAMED}/`)
    .replaceAll("./skills/swarm/", `./skills/${SWARM_RENAMED}/`)
    .replaceAll("skills/swarm/", `skills/${SWARM_RENAMED}/`)
    .replaceAll("`/swarm`", `\`/${SWARM_RENAMED}\``)
    .replace(/`\/swarm(\s)/g, `\`/${SWARM_RENAMED}$1`)
    .replaceAll("**swarm**", `**${SWARM_RENAMED}**`)
    .replaceAll("(`interrogate`, `swarm`)", `(\`interrogate\`, \`${SWARM_RENAMED}\`)`)
    .replaceAll("(`arena`, `swarm`, `interrogate`)", `(\`arena\`, \`${SWARM_RENAMED}\`, \`interrogate\`)`)
    .replaceAll("`arena`, `swarm`, `interrogate`", `\`arena\`, \`${SWARM_RENAMED}\`, \`interrogate\``);
}

function rewriteSwarmSkillFrontmatter(text) {
  return text
    .replace(/^name:\s*swarm\s*$/m, `name: ${SWARM_RENAMED}`)
    .replaceAll("Use for /swarm,", `Use for /${SWARM_RENAMED},`);
}

function resolveRelativeTarget(fromPath, href) {
  const clean = href.replace(/[#?].*/, "");
  if (!clean || /^[a-z][a-z0-9+.-]*:/i.test(clean) || clean.startsWith("/")) return undefined;
  return posix.join(posix.dirname(fromPath), clean).replace(/\/$/, "");
}

function rewriteExcludedUpstreamLinks(files, pstackDir, mapBack = (t) => t) {
  const hasFileOrDir = (target) =>
    files.has(target) || [...files.keys()].some((k) => k.startsWith(`${target}/`));

  for (const [relPath, entry] of files) {
    if (!relPath.endsWith(".md")) continue;
    const text = entry.bytes.toString("utf8").replace(LINK_RE, (full, href) => {
      const target = resolveRelativeTarget(relPath, href);
      if (!target || target.split("/")[0] === ".." || hasFileOrDir(target)) return full;
      const upstreamCandidate = mapBack(target);
      const upstreamFull = join(pstackDir, upstreamCandidate);
      if (existsSync(upstreamFull)) {
        const kind = statSync(upstreamFull).isDirectory() ? "tree" : "blob";
        const suffix = href.slice(href.search(/[#?]|$/));
        return `](${UPSTREAM_GITHUB}/${kind}/main/pstack/${upstreamCandidate}${suffix})`;
      }
      return full;
    });
    entry.bytes = Buffer.from(text, "utf8");
  }
}

function validateMarkdownLinks(files, pstackDir, prefixLabel, problems, mapBack = (t) => t) {
  const hasFileOrDir = (target) =>
    files.has(target) || [...files.keys()].some((k) => k.startsWith(`${target}/`));

  for (const [relPath, entry] of files) {
    if (!relPath.endsWith(".md")) continue;
    for (const [, href] of entry.bytes.toString("utf8").matchAll(LINK_RE)) {
      const target = resolveRelativeTarget(relPath, href);
      if (target && !target.startsWith("..") && !hasFileOrDir(target)) {
        const upstreamCandidate = mapBack(target);
        if (existsSync(join(pstackDir, upstreamCandidate))) {
          problems.push(`${prefixLabel}/${relPath} has unresolved link to ${href}`);
        }
      }
    }
  }
}

function buildAgyPotetoAgent(upstreamAgentMd) {
  const { body } = stripFrontmatter(upstreamAgentMd);
  const adaptedBody = body
    .replaceAll("~/.cursor/plugins/", "~/.gemini/config/plugins/")
    .replaceAll(".cursor-plugin/plugin.json", "plugin.json")
    .replace(
      "Navigate to a leaf `principle-*` skill whenever you apply that principle.",
      "Also read `docs/harness/antigravity.md` from the same `pstack` plugin directory to map Cursor tool names, subagent fields, and model tiers to Antigravity. Navigate to a leaf `principle-*` skill whenever you apply that principle."
    );

  return `---
name: poteto-agent
description: >-
  Delegate subagent for code-writing and helper tasks spawned during a
  /poteto-mode run. Defaults to the lightweight flash tier for routine
  execution; pass Model "inherit" or "pro" from the parent for complex tasks.
mainAgent: false
subagent: true
model: flash
tools:
  - read_file
  - edit_file
  - write_file
  - run_command
  - manage_task
  - search_web
inheritMcp: true
inheritCustomizations: true
---

${adaptedBody.trim()}
`;
}

function buildAgyCommentSickoAgent(upstreamAgentMd) {
  const { body } = stripFrontmatter(upstreamAgentMd);
  return `---
name: comment-sicko
description: A deranged comment-hater that savors deletion and condemns workaround code.
mainAgent: false
subagent: true
model: flash
tools:
  - read_file
  - edit_file
  - run_command
  - manage_task
inheritMcp: true
inheritCustomizations: true
---

${body.trim()}
`;
}

function buildAgyReadme(version) {
  return `# pstack for Antigravity (AGY)

Automated Antigravity port of [cursor/plugins/pstack](${UPSTREAM_GITHUB}/tree/main/pstack) (upstream \`v${version}\`).

## Usage

- **Slash command (per task):** Run \`/poteto-mode\` in Antigravity Desktop or CLI (\`agy\`).
- **Persistent primary agent:** Select \`poteto\` in Antigravity Desktop or launch \`agy --agent poteto\` in CLI.
- **Model split:** Keep your main session on your planning model (e.g. Gemini 4 Neon High). Routine subagents (\`poteto-agent\`, \`comment-sicko\`) default to \`flash\`; escalate complex tasks to \`inherit\` or \`pro\`.
- **Swarm rename:** pstack's \`swarm\` skill is exposed as \`/${SWARM_RENAMED}\` so Antigravity's built-in \`/swarm\` stays intact.

See [docs/harness/antigravity.md](./docs/harness/antigravity.md) for the complete Cursor-to-Antigravity mapping and [docs/guide/README.md](./docs/guide/README.md) for the pstack guide.
`;
}

function buildPiPotetoAgent(upstreamAgentMd) {
  const { body } = stripFrontmatter(upstreamAgentMd);
  const adaptedBody = body
    .replaceAll("~/.cursor/plugins/", "~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi/")
    .replaceAll(".cursor-plugin/plugin.json", "package.json")
    .replace(
      "Navigate to a leaf `principle-*` skill whenever you apply that principle.",
      "Also read `docs/harness/pi.md` from the same `pstack-ports/pi` directory to map Cursor tool names, subagent fields, and thinking levels to Pi (`acp_delegate`). Navigate to a leaf `principle-*` skill whenever you apply that principle."
    );

  return `---
name: poteto-agent
description: Delegate subagent instructions for code-writing and helper tasks spawned during a /poteto-mode run in Pi.
---

${adaptedBody.trim()}
`;
}

function buildPiShortcutPrompt(shortcut, skillDescription) {
  const desc = (skillDescription || `Run pstack's ${shortcut.name} skill`).replace(/\s+/g, " ").trim();
  const safeDesc = JSON.stringify(desc);
  return `---
description: ${safeDesc}
argument-hint: "${shortcut.hint}"
---
Follow pstack's \`${shortcut.name}\` skill in full.

First locate the installed \`pstack-ports\` Pi directory (check \`~/.pi/agent/git/github.com/lingengyuan/pstack-ports/pi\` first, then \`~/Projects/pstack-ports/pi\`, or locate \`pstack-ports/pi/skills/${shortcut.name}/SKILL.md\` under \`~/.pi/agent/\`), then read:
1. \`<pstack>/docs/harness/pi.md\` (once per session — maps Cursor names, \`acp_delegate\` roles, and thinking levels to Pi)
2. \`<pstack>/skills/${shortcut.name}/SKILL.md\`

Request: \${@:-${shortcut.fallback}}
`;
}

function buildPiReadme(version) {
  return `# pstack for Pi

Automated Pi port of [cursor/plugins/pstack](${UPSTREAM_GITHUB}/tree/main/pstack) (upstream \`v${version}\`).

## Usage

- **Short commands (high-frequency entrypoints):** \`/poteto-mode\`, \`/interrogate\`, \`/arena\`, \`/architect\`, \`/blast-radius\`, \`/correct\`, \`/unslop\`
- **All 60 skills:** \`/skill:<name>\` (all preserve \`disable-model-invocation: true\`, so normal chat context stays clean)
- **Subagent & thinking-level split:** Uses \`billion-context\`'s \`acp_delegate\` with development/worker roles at \`thinkingLevel: "high"\` and adversarial review/judge roles at \`thinkingLevel: "max"\` (configurable in \`~/.pi/agent/pstack-models.md\`).

See [docs/harness/pi.md](./docs/harness/pi.md) for the complete Cursor-to-Pi mapping and [docs/guide/README.md](./docs/guide/README.md) for the pstack guide.
`;
}

function buildOmpPotetoAgent(upstreamAgentMd) {
  const { body } = stripFrontmatter(upstreamAgentMd);
  const adaptedBody = body
    .replaceAll("~/.cursor/plugins/", "~/Projects/pstack-ports/omp/")
    .replaceAll(".cursor-plugin/plugin.json", "plugin.json")
    .replace(
      "Navigate to a leaf `principle-*` skill whenever you apply that principle.",
      "Also read `docs/harness/omp.md` from the same `pstack-ports/omp` directory to map Cursor tool names, subagent fields, and model roles to omp (`task` and `agent://`). Navigate to a leaf `principle-*` skill whenever you apply that principle."
    );

  return `---
name: poteto-agent
description: Delegate subagent for code-writing and helper tasks spawned during a /poteto-mode run in omp.
tools:
  - read
  - edit
  - write
  - bash
  - grep
  - glob
  - web_search
model:
  - "@task"
thinkingLevel: high
---

${adaptedBody.trim()}
`;
}

function buildOmpCommentSickoAgent(upstreamAgentMd) {
  const { body } = stripFrontmatter(upstreamAgentMd);
  return `---
name: comment-sicko
description: A deranged comment-hater that savors deletion and condemns workaround code.
tools:
  - read
  - edit
  - bash
  - grep
  - glob
model:
  - "@smol"
thinkingLevel: high
---

${body.trim()}
`;
}

function buildOmpReadme(version) {
  return `# pstack for omp (oh-my-pi)

Automated omp port of [cursor/plugins/pstack](${UPSTREAM_GITHUB}/tree/main/pstack) (upstream \`v${version}\`).

## Usage

- **All 60 skills:** Symlink \`omp/skills/*\` into \`~/.omp/agent/skills/\` (upstream \`disable-model-invocation: true\` flags are preserved, keeping 59 of 60 out of the auto-invoked catalog; invoke explicitly or ask the agent to read \`SKILL.md\`).
- **Custom agents (optional):** Symlink \`omp/agents/*.md\` into \`~/.omp/agent/agents/\` to expose \`poteto-agent\` and \`comment-sicko\` to the \`task\` tool.
- **Model & effort policy:** Uses omp's \`task\` tool with role aliases (\`@task\`, \`@slow\`, \`@smol\`) from \`~/.omp/agent/config.yml\` and optional per-role overrides read from \`~/.omp/agent/pstack-models.md\` (adjust live subagents via \`agent://<id>/model\` and \`agent://<id>/effort\`).

See [docs/harness/omp.md](./docs/harness/omp.md) for the complete Cursor-to-omp mapping and [docs/guide/README.md](./docs/guide/README.md) for the pstack guide.
`;
}

function buildAgyFiles({ pstackDir, upstreamSkills, classifications, version, upstreamManifest, problems }) {
  const adapterText = readFileSync(AGY_ADAPTER_SRC, "utf8");
  const potetoMainAgentText = readFileSync(AGY_POTETO_MAIN_SRC, "utf8");
  const skillsDir = join(pstackDir, "skills");
  const mappedSkillNames = upstreamSkills.map((s) => (s === "swarm" ? SWARM_RENAMED : s));
  const files = new Map();

  for (const skill of upstreamSkills) {
    const targetSkill = skill === "swarm" ? SWARM_RENAMED : skill;
    const srcSkillDir = join(skillsDir, skill);
    for (const srcPath of walk(srcSkillDir)) {
      const relInsideSkill = relative(srcSkillDir, srcPath).split("\\").join("/");
      const outRel = `skills/${targetSkill}/${relInsideSkill}`;
      const entry = readEntry(srcPath);
      if (outRel.endsWith(".md")) {
        let text = entry.bytes.toString("utf8");
        if (skill === "swarm" && relInsideSkill === "SKILL.md") {
          text = rewriteSwarmSkillFrontmatter(text);
        }
        text = rewriteSwarmReferences(text);
        entry.bytes = Buffer.from(text, "utf8");
      }
      files.set(outRel, entry);
    }
  }

  const adapterLine =
    `In Antigravity (AGY), read [the Antigravity adapter](../../${AGY_ADAPTER_REL}) once per session before following this skill. ` +
    "It maps Cursor names, subagent fields, and model tiers to Antigravity.";

  for (const [skill, { wrap }] of classifications) {
    if (!wrap) continue;
    const targetSkill = skill === "swarm" ? SWARM_RENAMED : skill;
    const outRel = `skills/${targetSkill}/SKILL.md`;
    const entry = files.get(outRel);
    const text = entry.bytes.toString("utf8");
    entry.bytes = Buffer.from(text.replace(/^(# .*)\n+/m, `$1\n\n${adapterLine}\n\n`), "utf8");
  }

  const guideDir = join(pstackDir, GUIDE_REL);
  if (existsSync(guideDir)) {
    for (const srcPath of walk(guideDir)) {
      const outRel = relative(pstackDir, srcPath).split("\\").join("/");
      const entry = readEntry(srcPath);
      if (outRel.endsWith(".md")) {
        entry.bytes = Buffer.from(rewriteSwarmReferences(entry.bytes.toString("utf8")), "utf8");
      }
      files.set(outRel, entry);
    }
  }

  files.set(AGY_ADAPTER_REL, { bytes: Buffer.from(adapterText, "utf8"), executable: false });
  const logoSrc = join(pstackDir, "assets", "logo.png");
  if (existsSync(logoSrc)) files.set("assets/logo.png", readEntry(logoSrc));
  const licenseSrc = join(pstackDir, "LICENSE");
  if (existsSync(licenseSrc)) files.set("LICENSE", readEntry(licenseSrc));
  files.set("README.md", { bytes: Buffer.from(buildAgyReadme(version), "utf8"), executable: false });

  files.set("agents/poteto.md", { bytes: Buffer.from(potetoMainAgentText, "utf8"), executable: false });
  const potetoAgentSrc = join(pstackDir, "agents", "poteto-agent.md");
  if (existsSync(potetoAgentSrc)) {
    files.set("agents/poteto-agent.md", {
      bytes: Buffer.from(buildAgyPotetoAgent(readFileSync(potetoAgentSrc, "utf8")), "utf8"),
      executable: false,
    });
  }
  const commentSickoSrc = join(pstackDir, "agents", "comment-sicko.md");
  if (existsSync(commentSickoSrc)) {
    files.set("agents/comment-sicko.md", {
      bytes: Buffer.from(buildAgyCommentSickoAgent(readFileSync(commentSickoSrc, "utf8")), "utf8"),
      executable: false,
    });
  }

  const pluginManifest = {
    name: "pstack",
    displayName: "pstack",
    version,
    description:
      upstreamManifest.description ||
      "Rigorous agent workflows and engineering principles ported from cursor/plugins/pstack to Antigravity.",
    logo: "assets/logo.png",
    author: { name: "Lauren Tan (Antigravity port by lingengyuan)" },
    homepage: PORT_REPO,
    repository: PORT_REPO,
    suggestedPrompts: [
      "/poteto-mode Investigate this codebase and plan the smallest clean fix",
      "/interrogate Review my current branch diff and prove any bugs you find",
      "/unslop Tighten this technical doc and cut AI prose patterns",
    ],
  };
  files.set("plugin.json", {
    bytes: Buffer.from(`${JSON.stringify(pluginManifest, null, 2)}\n`, "utf8"),
    executable: false,
  });

  const mapBack = (t) => t.replace(/^skills\/pstack-swarm\b/, "skills/swarm");
  rewriteExcludedUpstreamLinks(files, pstackDir, mapBack);

  for (const key of Object.keys(pluginManifest)) {
    if (!AGY_ALLOWED_PLUGIN_KEYS.has(key)) {
      problems.push(`agy/plugin.json has unsupported top-level key: ${key}`);
    }
  }
  if (pluginManifest.logo && !files.has(pluginManifest.logo)) {
    problems.push(`agy/plugin.json logo missing: ${pluginManifest.logo}`);
  }
  for (const targetSkill of mappedSkillNames) {
    if (targetSkill === "swarm") {
      problems.push("agy: skill 'swarm' collides with Antigravity built-in /swarm");
    }
    const skillPath = `skills/${targetSkill}/SKILL.md`;
    const entry = files.get(skillPath);
    if (!entry) {
      problems.push(`agy: missing ${skillPath}`);
      continue;
    }
    const { frontmatter } = stripFrontmatter(entry.bytes.toString("utf8"));
    const fm = parseSimpleFrontmatter(frontmatter);
    if (fm.name !== targetSkill) {
      problems.push(`agy/${skillPath} frontmatter name=${JSON.stringify(fm.name)} !== ${targetSkill}`);
    }
    if (!SKILL_NAME_RE.test(targetSkill) || targetSkill.length > 64) {
      problems.push(`agy: invalid skill name: ${targetSkill}`);
    }
    if (!fm.description || fm.description.length > 1024) {
      problems.push(`agy/${skillPath} missing or oversized description`);
    }
  }
  for (const [relPath, entry] of files) {
    if (!relPath.startsWith("agents/") || !relPath.endsWith(".md")) continue;
    const { frontmatter } = stripFrontmatter(entry.bytes.toString("utf8"));
    const fm = parseSimpleFrontmatter(frontmatter);
    if (!fm.name || !fm.description) {
      problems.push(`agy/${relPath} missing required name or description`);
    }
    if (fm.model && !AGY_ALLOWED_MODELS.has(fm.model)) {
      problems.push(`agy/${relPath} has invalid AGY model tier: ${fm.model}`);
    }
  }
  validateMarkdownLinks(files, pstackDir, "agy", problems, mapBack);

  return { files, skillCount: mappedSkillNames.length };
}

function buildPiFiles({ pstackDir, upstreamSkills, classifications, version, upstreamManifest, problems }) {
  const adapterText = readFileSync(PI_ADAPTER_SRC, "utf8");
  const skillsDir = join(pstackDir, "skills");
  const files = new Map();
  const skillDescriptions = new Map();

  for (const skill of upstreamSkills) {
    const srcSkillDir = join(skillsDir, skill);
    for (const srcPath of walk(srcSkillDir)) {
      const relInsideSkill = relative(srcSkillDir, srcPath).split("\\").join("/");
      const outRel = `skills/${skill}/${relInsideSkill}`;
      const entry = readEntry(srcPath);
      if (relInsideSkill === "SKILL.md") {
        const { frontmatter } = stripFrontmatter(entry.bytes.toString("utf8"));
        const fm = parseSimpleFrontmatter(frontmatter);
        skillDescriptions.set(skill, fm.description || "");
      }
      files.set(outRel, entry);
    }
  }

  const adapterLine =
    `In Pi, read [the Pi adapter](../../${PI_ADAPTER_REL}) once per session before following this skill. ` +
    "It maps Cursor names, subagent fields, and thinking levels to Pi.";

  for (const [skill, { wrap }] of classifications) {
    if (!wrap) continue;
    const outRel = `skills/${skill}/SKILL.md`;
    const entry = files.get(outRel);
    const text = entry.bytes.toString("utf8");
    entry.bytes = Buffer.from(text.replace(/^(# .*)\n+/m, `$1\n\n${adapterLine}\n\n`), "utf8");
  }

  for (const shortcut of PI_SHORTCUT_PROMPTS) {
    if (!skillDescriptions.has(shortcut.name)) {
      problems.push(`pi: shortcut prompt target skill missing upstream: ${shortcut.name}`);
      continue;
    }
    files.set(`prompts/${shortcut.name}.md`, {
      bytes: Buffer.from(buildPiShortcutPrompt(shortcut, skillDescriptions.get(shortcut.name)), "utf8"),
      executable: false,
    });
  }

  const guideDir = join(pstackDir, GUIDE_REL);
  if (existsSync(guideDir)) {
    for (const srcPath of walk(guideDir)) {
      const outRel = relative(pstackDir, srcPath).split("\\").join("/");
      files.set(outRel, readEntry(srcPath));
    }
  }

  files.set(PI_ADAPTER_REL, { bytes: Buffer.from(adapterText, "utf8"), executable: false });
  const logoSrc = join(pstackDir, "assets", "logo.png");
  if (existsSync(logoSrc)) files.set("assets/logo.png", readEntry(logoSrc));
  const licenseSrc = join(pstackDir, "LICENSE");
  if (existsSync(licenseSrc)) files.set("LICENSE", readEntry(licenseSrc));
  files.set("README.md", { bytes: Buffer.from(buildPiReadme(version), "utf8"), executable: false });

  const potetoAgentSrc = join(pstackDir, "agents", "poteto-agent.md");
  if (existsSync(potetoAgentSrc)) {
    files.set("agents/poteto-agent.md", {
      bytes: Buffer.from(buildPiPotetoAgent(readFileSync(potetoAgentSrc, "utf8")), "utf8"),
      executable: false,
    });
  }
  const commentSickoSrc = join(pstackDir, "agents", "comment-sicko.md");
  if (existsSync(commentSickoSrc)) {
    files.set("agents/comment-sicko.md", readEntry(commentSickoSrc));
  }

  const pluginManifest = {
    name: "pstack",
    displayName: "pstack",
    version,
    description:
      upstreamManifest.description ||
      "Rigorous agent workflows and engineering principles ported from cursor/plugins/pstack to Pi.",
    author: { name: "Lauren Tan (Pi port by lingengyuan)" },
    homepage: PORT_REPO,
    repository: PORT_REPO,
  };
  files.set("plugin.json", {
    bytes: Buffer.from(`${JSON.stringify(pluginManifest, null, 2)}\n`, "utf8"),
    executable: false,
  });

  rewriteExcludedUpstreamLinks(files, pstackDir);

  for (const skill of upstreamSkills) {
    const skillPath = `skills/${skill}/SKILL.md`;
    const entry = files.get(skillPath);
    if (!entry) {
      problems.push(`pi: missing ${skillPath}`);
      continue;
    }
    const { frontmatter } = stripFrontmatter(entry.bytes.toString("utf8"));
    const fm = parseSimpleFrontmatter(frontmatter);
    if (fm.name !== skill) {
      problems.push(`pi/${skillPath} frontmatter name=${JSON.stringify(fm.name)} !== ${skill}`);
    }
    if (!SKILL_NAME_RE.test(skill) || skill.length > 64) {
      problems.push(`pi: invalid skill name: ${skill}`);
    }
    if (!fm.description || fm.description.length > 1024) {
      problems.push(`pi/${skillPath} missing or oversized description`);
    }
  }
  validateMarkdownLinks(files, pstackDir, "pi", problems);

  return { files, skillCount: upstreamSkills.length };
}

function buildOmpFiles({ pstackDir, upstreamSkills, classifications, version, upstreamManifest, problems }) {
  const adapterText = readFileSync(OMP_ADAPTER_SRC, "utf8");
  const skillsDir = join(pstackDir, "skills");
  const files = new Map();

  for (const skill of upstreamSkills) {
    const srcSkillDir = join(skillsDir, skill);
    for (const srcPath of walk(srcSkillDir)) {
      const relInsideSkill = relative(srcSkillDir, srcPath).split("\\").join("/");
      const outRel = `skills/${skill}/${relInsideSkill}`;
      files.set(outRel, readEntry(srcPath));
    }
  }

  const adapterLine =
    `In omp, read [the omp adapter](../../${OMP_ADAPTER_REL}) once per session before following this skill. ` +
    "It maps Cursor names, subagent fields, and model roles to omp.";

  for (const [skill, { wrap }] of classifications) {
    if (!wrap) continue;
    const outRel = `skills/${skill}/SKILL.md`;
    const entry = files.get(outRel);
    const text = entry.bytes.toString("utf8");
    entry.bytes = Buffer.from(text.replace(/^(# .*)\n+/m, `$1\n\n${adapterLine}\n\n`), "utf8");
  }

  const guideDir = join(pstackDir, GUIDE_REL);
  if (existsSync(guideDir)) {
    for (const srcPath of walk(guideDir)) {
      const outRel = relative(pstackDir, srcPath).split("\\").join("/");
      files.set(outRel, readEntry(srcPath));
    }
  }

  files.set(OMP_ADAPTER_REL, { bytes: Buffer.from(adapterText, "utf8"), executable: false });
  const logoSrc = join(pstackDir, "assets", "logo.png");
  if (existsSync(logoSrc)) files.set("assets/logo.png", readEntry(logoSrc));
  const licenseSrc = join(pstackDir, "LICENSE");
  if (existsSync(licenseSrc)) files.set("LICENSE", readEntry(licenseSrc));
  files.set("README.md", { bytes: Buffer.from(buildOmpReadme(version), "utf8"), executable: false });

  const potetoAgentSrc = join(pstackDir, "agents", "poteto-agent.md");
  if (existsSync(potetoAgentSrc)) {
    files.set("agents/poteto-agent.md", {
      bytes: Buffer.from(buildOmpPotetoAgent(readFileSync(potetoAgentSrc, "utf8")), "utf8"),
      executable: false,
    });
  }
  const commentSickoSrc = join(pstackDir, "agents", "comment-sicko.md");
  if (existsSync(commentSickoSrc)) {
    files.set("agents/comment-sicko.md", {
      bytes: Buffer.from(buildOmpCommentSickoAgent(readFileSync(commentSickoSrc, "utf8")), "utf8"),
      executable: false,
    });
  }

  const pluginManifest = {
    name: "pstack",
    displayName: "pstack",
    version,
    description:
      upstreamManifest.description ||
      "Rigorous agent workflows and engineering principles ported from cursor/plugins/pstack to omp.",
    author: { name: "Lauren Tan (omp port by lingengyuan)" },
    homepage: PORT_REPO,
    repository: PORT_REPO,
  };
  files.set("plugin.json", {
    bytes: Buffer.from(`${JSON.stringify(pluginManifest, null, 2)}\n`, "utf8"),
    executable: false,
  });

  rewriteExcludedUpstreamLinks(files, pstackDir);

  for (const skill of upstreamSkills) {
    const skillPath = `skills/${skill}/SKILL.md`;
    const entry = files.get(skillPath);
    if (!entry) {
      problems.push(`omp: missing ${skillPath}`);
      continue;
    }
    const { frontmatter } = stripFrontmatter(entry.bytes.toString("utf8"));
    const fm = parseSimpleFrontmatter(frontmatter);
    if (fm.name !== skill) {
      problems.push(`omp/${skillPath} frontmatter name=${JSON.stringify(fm.name)} !== ${skill}`);
    }
    if (!SKILL_NAME_RE.test(skill) || skill.length > 64) {
      problems.push(`omp: invalid skill name: ${skill}`);
    }
    if (!fm.description || fm.description.length > 1024) {
      problems.push(`omp/${skillPath} missing or oversized description`);
    }
  }
  for (const [relPath, entry] of files) {
    if (!relPath.startsWith("agents/") || !relPath.endsWith(".md")) continue;
    const { frontmatter } = stripFrontmatter(entry.bytes.toString("utf8"));
    const fm = parseSimpleFrontmatter(frontmatter);
    if (!fm.name || !fm.description) {
      problems.push(`omp/${relPath} missing required name or description`);
    }
  }
  validateMarkdownLinks(files, pstackDir, "omp", problems);

  return { files, skillCount: upstreamSkills.length };
}

function checkDirDrift(outDir, files, label) {
  const onDisk = new Map(
    existsSync(outDir)
      ? walk(outDir).map((p) => [relative(outDir, p).split("\\").join("/"), readEntry(p)])
      : []
  );
  const allKeys = [...new Set([...files.keys(), ...onDisk.keys()])].sort();
  return allKeys
    .filter((k) => {
      const want = files.get(k);
      const have = onDisk.get(k);
      return !want || !have || !want.bytes.equals(have.bytes) || want.executable !== have.executable;
    })
    .map((k) => `${label}/${k}`);
}

function writeOutputDir(outDir, files) {
  rmSync(outDir, { recursive: true, force: true });
  for (const [relPath, { bytes, executable }] of files) {
    const dest = join(outDir, relPath);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, bytes);
    chmodSync(dest, executable ? 0o755 : 0o644);
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  let pstackDir;
  let upstreamSha = args.writeSha;

  if (args.fetch) {
    const fetched = fetchUpstream();
    pstackDir = fetched.pstackDir;
    upstreamSha = upstreamSha || fetched.sha;
  } else if (args.upstream) {
    pstackDir = resolvePath(args.upstream);
  } else {
    throw new Error("Specify --upstream <path/to/pstack> or --fetch");
  }

  const skillsDir = join(pstackDir, "skills");
  if (!existsSync(join(pstackDir, "plugin.json")) || !existsSync(skillsDir)) {
    throw new Error(`Invalid upstream pstack directory: ${pstackDir}`);
  }

  const upstreamManifest = readJsonFile(join(pstackDir, "plugin.json"));
  const version = upstreamManifest.version || "0.1.0";
  const upstreamSkills = readdirSync(skillsDir)
    .filter((name) => existsSync(join(skillsDir, name, "SKILL.md")))
    .sort();

  const problems = [];
  const usedTerms = new Map();

  function classifySkill(skill) {
    const dir = join(skillsDir, skill);
    const others = upstreamSkills.filter((n) => n !== skill).join("|");
    const routeRe = new RegExp(`the \\*\\*(?<bold>${others})\\*\\* skill|\`/(?<command>${others})\``, "g");
    const linksToSkill = (line, name) => line.includes(`(../${name}/`);
    const namesBareSkill = (line) =>
      [...line.matchAll(routeRe)].some(({ groups }) => !linksToSkill(line, groups.bold ?? groups.command));

    const uses = new Set();
    for (const filePath of walk(dir).filter((p) => p.endsWith(".md"))) {
      const text = readFileSync(filePath, "utf8");
      for (const term of TERMS) {
        if (term.re.test(text)) uses.add(term.key);
      }
      if (text.split("\n").some(namesBareSkill)) uses.add(ROUTE_KEY);
    }
    const skillMd = readFileSync(join(dir, "SKILL.md"), "utf8");
    const wrap = uses.size > 0 && /^# /m.test(skillMd);
    return { uses, wrap };
  }

  const classifications = new Map(upstreamSkills.map((skill) => [skill, classifySkill(skill)]));
  for (const [skill, { uses, wrap }] of classifications) {
    if (uses.size > 0 && !wrap) {
      problems.push(`skills/${skill}/SKILL.md uses Cursor names but has no H1 heading`);
    }
    for (const key of uses) {
      usedTerms.set(key, [...(usedTerms.get(key) ?? []), skill]);
    }
  }

  const wantAgy = args.target === "all" || args.target === "agy";
  const wantPi = args.target === "all" || args.target === "pi";
  const wantOmp = args.target === "all" || args.target === "omp";

  if (wantAgy) {
    const agyAdapter = readFileSync(AGY_ADAPTER_SRC, "utf8");
    for (const [key, skillsUsing] of usedTerms) {
      if (!agyAdapter.includes(key)) {
        problems.push(
          `adapter/antigravity.md has no coverage for ${key} (used by: ${skillsUsing.slice(0, 5).join(", ")})`
        );
      }
    }
  }
  if (wantPi) {
    const piAdapter = readFileSync(PI_ADAPTER_SRC, "utf8");
    for (const [key, skillsUsing] of usedTerms) {
      if (!piAdapter.includes(key)) {
        problems.push(
          `adapter/pi.md has no coverage for ${key} (used by: ${skillsUsing.slice(0, 5).join(", ")})`
        );
      }
    }
  }
  if (wantOmp) {
    const ompAdapter = readFileSync(OMP_ADAPTER_SRC, "utf8");
    for (const [key, skillsUsing] of usedTerms) {
      if (!ompAdapter.includes(key)) {
        problems.push(
          `adapter/omp.md has no coverage for ${key} (used by: ${skillsUsing.slice(0, 5).join(", ")})`
        );
      }
    }
  }

  const agyResult = wantAgy
    ? buildAgyFiles({ pstackDir, upstreamSkills, classifications, version, upstreamManifest, problems })
    : null;
  const piResult = wantPi
    ? buildPiFiles({ pstackDir, upstreamSkills, classifications, version, upstreamManifest, problems })
    : null;
  const ompResult = wantOmp
    ? buildOmpFiles({ pstackDir, upstreamSkills, classifications, version, upstreamManifest, problems })
    : null;

  const rootPkg = readJsonFile(PKG_JSON_PATH);
  const expectedPkgStr = `${JSON.stringify({ ...rootPkg, version }, null, 2)}\n`;

  if (problems.length > 0) {
    for (const p of problems) console.error(`FAIL: ${p}`);
    process.exit(1);
  }

  if (args.check) {
    const drifted = [];
    if (agyResult) drifted.push(...checkDirDrift(AGY_OUT, agyResult.files, "agy"));
    if (piResult) drifted.push(...checkDirDrift(PI_OUT, piResult.files, "pi"));
    if (ompResult) drifted.push(...checkDirDrift(OMP_OUT, ompResult.files, "omp"));
    if (wantPi && readFileSync(PKG_JSON_PATH, "utf8") !== expectedPkgStr) {
      drifted.push("package.json (version mismatch)");
    }
    if (drifted.length > 0) {
      console.error(`Generated ports are out of date (${drifted.length} drifted files):`);
      for (const k of drifted.slice(0, 20)) console.error(`  ${k}`);
      process.exit(1);
    }
    console.log("OK: generated ports and package.json are up to date.");
    return;
  }

  const wrappedCount = [...classifications.values()].filter((c) => c.wrap).length;
  if (agyResult) {
    writeOutputDir(AGY_OUT, agyResult.files);
    console.log(
      `Built agy/ (v${version}): ${agyResult.skillCount} skills (${wrappedCount} wrapped), 3 agents, ${agyResult.files.size} total files.`
    );
  }
  if (piResult) {
    writeOutputDir(PI_OUT, piResult.files);
    writeFileSync(PKG_JSON_PATH, expectedPkgStr, "utf8");
    console.log(
      `Built pi/ (v${version}): ${piResult.skillCount} skills (${wrappedCount} wrapped), ${PI_SHORTCUT_PROMPTS.length} shortcut prompts, 2 agent guides, ${piResult.files.size} total files.`
    );
  }
  if (ompResult) {
    writeOutputDir(OMP_OUT, ompResult.files);
    console.log(
      `Built omp/ (v${version}): ${ompResult.skillCount} skills (${wrappedCount} wrapped), 2 agents, ${ompResult.files.size} total files.`
    );
  }
  if (upstreamSha) {
    writeFileSync(join(ROOT, ".upstream-sha"), `${upstreamSha}\n`, "utf8");
  }
}

main();
