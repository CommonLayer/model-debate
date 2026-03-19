import type { SynthesisFormatOption } from "@/components/debate-workbench/types";

export const SUGGESTED_MODEL_SHORTLIST = [
  "anthropic/claude-sonnet-4-6",
  "anthropic/claude-opus-4-6",
  "openai/gpt-5.4",
  "openai/gpt-5.2",
  "openai/gpt-5",
  "openai/gpt-5-mini"
] as const;

export const SYNTHESIS_FORMAT_OPTIONS: SynthesisFormatOption[] = [
  {
    id: "auto",
    label: "Auto",
    description: "Pick the format from the topic, objective, and notes."
  },
  {
    id: "tech_architecture",
    label: "Tech / Architecture",
    description: "Best for code, systems, repo structure, and technical foundations."
  },
  {
    id: "decision_strategy",
    label: "Decision / Strategy",
    description: "Best for scope choices, product direction, and prioritization."
  },
  {
    id: "factual_practical",
    label: "Factual / Practical",
    description: "Best for health, admin, legal, and practical everyday answers."
  },
  {
    id: "proof_validation",
    label: "Proof / Validation",
    description: "Best for testing hypotheses, metrics, audits, and validation plans."
  }
];

export const CLIENT_IGNORED_DIRECTORY_NAMES = new Set([
  ".git",
  ".next",
  ".turbo",
  "node_modules",
  "dist",
  "build",
  "coverage",
  "out"
]);

export const CLIENT_ALLOWED_FILE_EXTENSIONS = new Set([
  ".c",
  ".cc",
  ".conf",
  ".cpp",
  ".cs",
  ".css",
  ".go",
  ".graphql",
  ".h",
  ".hpp",
  ".html",
  ".ini",
  ".java",
  ".js",
  ".json",
  ".jsx",
  ".kt",
  ".kts",
  ".less",
  ".log",
  ".lua",
  ".m",
  ".md",
  ".mdx",
  ".mjs",
  ".pdf",
  ".php",
  ".pl",
  ".py",
  ".rb",
  ".rs",
  ".scss",
  ".sh",
  ".sql",
  ".svg",
  ".swift",
  ".toml",
  ".ts",
  ".tsx",
  ".txt",
  ".vue",
  ".xml",
  ".yaml",
  ".yml"
]);

export const CLIENT_SPECIAL_TEXT_FILENAMES = new Set([
  ".editorconfig",
  ".gitattributes",
  ".gitignore",
  "Dockerfile",
  "Gemfile",
  "LICENSE",
  "Makefile",
  "Procfile",
  "README",
  "README.md",
  "README.mdx"
]);
