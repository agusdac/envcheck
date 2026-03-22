export interface SecretPattern {
  id: string;
  regex: RegExp;
}

/** Curated high-signal patterns (expand over time). */
export const SECRET_PATTERNS: SecretPattern[] = [
  { id: "aws_access_key", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  {
    id: "aws_secret_key",
    regex: /\b(?:aws)?_?(?:secret)?_?(?:access)?_?key\s*[=:]\s*['"]([A-Za-z0-9/+=]{40})['"]/gi,
  },
  {
    id: "github_pat",
    regex: /\bgh[pousr]_[A-Za-z0-9_]{36,255}\b/g,
  },
  {
    id: "github_oauth",
    regex: /\bgho_[A-Za-z0-9]{36}\b/g,
  },
  {
    id: "slack_token",
    regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  },
  {
    id: "stripe_live",
    regex: /\bsk_live_[A-Za-z0-9]{24,}\b/g,
  },
  {
    id: "stripe_test",
    regex: /\bsk_test_[A-Za-z0-9]{24,}\b/g,
  },
  {
    id: "npm_token",
    regex: /\bnpm_[A-Za-z0-9]{36}\b/g,
  },
  {
    id: "google_api_key",
    regex: /\bAIza[0-9A-Za-z\-_]{35}\b/g,
  },
  {
    id: "firebase",
    regex: /\bAAAA[A-Za-z0-9_-]{7}:[A-Za-z0-9_-]{140}\b/g,
  },
  {
    id: "private_key_block",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    id: "sendgrid",
    regex: /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}\b/g,
  },
  {
    id: "twilio",
    regex: /\bAC[a-f0-9]{32}\b/g,
  },
  {
    id: "mailgun",
    regex: /\bkey-[0-9a-z]{32}\b/g,
  },
  {
    id: "datadog_api",
    regex: /\bDD_API_KEY\s*[=:]\s*['"]?([a-f0-9]{32})['"]?/gi,
  },
  {
    id: "heroku",
    regex: /\bheroku[_-]?api[_-]?key\s*[=:]\s*['"]([0-9a-f-]{36})['"]/gi,
  },
  {
    id: "discord_bot",
    regex: /\bMFA\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  {
    id: "cloudinary",
    regex: /\bcloudinary:\/\/[0-9]+:[A-Za-z0-9_-]+@[A-Za-z0-9_-]+\b/g,
  },
  {
    id: "paypal",
    regex: /\baccess[_-]?token[_-]?production\s*[=:]\s*['"]([A-Za-z0-9._-]{20,})['"]/gi,
  },
  {
    id: "square",
    regex: /\bsq0atp-[0-9A-Za-z_-]{22,}\b/g,
  },
  {
    id: "square_secret",
    regex: /\bsq0csp-[0-9A-Za-z_-]{43,}\b/g,
  },
  {
    id: "shopify",
    regex: /\bshpat_[a-fA-F0-9]{32}\b/g,
  },
  {
    id: "gitlab_pat",
    regex: /\bglpat-[A-Za-z0-9\-_]{20,}\b/g,
  },
  {
    id: "jetbrains",
    regex: /\bjetbrains[_-]?token\s*[=:]\s*['"]([a-z0-9]{8}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{12})['"]/gi,
  },
  {
    id: "openai",
    regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: "anthropic",
    regex: /\bsk-ant-api03-[A-Za-z0-9_-]{80,}\b/g,
  },
  {
    id: "azure_storage",
    regex: /\bDefaultEndpointsProtocol=https;AccountName=[^;]+;AccountKey=[A-Za-z0-9+/=]{40,}/gi,
  },
  {
    id: "mongodb_srv",
    regex: /mongodb\+srv:\/\/[^:]+:[^@]+@/gi,
  },
  {
    id: "jwt",
    regex:
      /\beyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_+-]+=*\b/g,
  },
  {
    id: "bearer_jwt",
    regex:
      /\bBearer\s+eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_+-]+=*\b/gi,
  },
  {
    id: "jwk",
    regex: /\{"kty"\s*:\s*"[^"]+"\s*,\s*"kid"\s*:\s*"[^"]+"/g,
  },
  {
    id: "linear_api",
    regex: /\blin_api_[A-Za-z0-9]{40,}\b/g,
  },
  {
    id: "notion_integration",
    regex: /\bntn_[A-Za-z0-9]{20,}\b/g,
  },
  {
    id: "huggingface_token",
    regex: /\bhf_[A-Za-z0-9]{20,}\b/g,
  },
  {
    id: "supabase_jwt_secret",
    regex: /\bsupabase[_-]?jwt[_-]?secret\s*[=:]\s*['"]([^'"]{20,})['"]/gi,
  },
  {
    id: "supabase_service_role",
    regex: /\bsupabase[_-]?service[_-]?role\s*[=:]\s*['"](eyJ[^'"]+)['"]/gi,
  },
  {
    id: "databricks_token",
    regex: /\bdapi[a-f0-9]{32,}\b/gi,
  },
  {
    id: "pulumi_token",
    regex: /\bpul-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: "newrelic_license",
    regex: /\bNRAK-[A-Za-z0-9]{27}\b/g,
  },
  {
    id: "sentry_auth_token",
    regex: /\bsntryu_[a-f0-9]{64,}\b/gi,
  },
  {
    id: "asana_personal_token",
    regex: /\b1\/[0-9]+:[A-Za-z0-9_-]{20,}:[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: "mapbox_token",
    regex: /\bpk\.[a-z0-9]{20,}\.[A-Za-z0-9_-]{20,}\b/g,
  },
];

const BASE64_CHUNK = /\b[A-Za-z0-9+/]{40,}={0,2}\b/g;

export function shannonEntropy(s: string): number {
  const freq = new Map<string, number>();
  for (const ch of s) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1);
  }
  let h = 0;
  const len = s.length;
  for (const c of freq.values()) {
    const p = c / len;
    h -= p * Math.log2(p);
  }
  return h;
}

/**
 * High-entropy token heuristic (guards reduce noise).
 */
export function findEntropyCandidates(
  line: string,
  minLen = 32,
  minEntropy = 4.2,
): { start: number; end: number; sample: string }[] {
  const out: { start: number; end: number; sample: string }[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(BASE64_CHUNK.source, "g");
  while ((m = re.exec(line)) !== null) {
    const s = m[0];
    if (s.length < minLen) continue;
    if (shannonEntropy(s) < minEntropy) continue;
    out.push({ start: m.index, end: m.index + s.length, sample: s.slice(0, 8) + "…" });
  }
  return out;
}
