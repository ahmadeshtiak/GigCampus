// 23101106-CV Builder — the panel that shows LanguageTool grammar matches + "Refine with AI"
// output and lets the student Accept / apply one suggestion at a time.
// MODULE 1 / FEATURE 1 (Student Pro): result panel for the two AI buttons.
//   kind="check"   -> LanguageTool grammar/tone report          (Check with AI)
//   kind="refine"  -> Gemini rewrite of a summary/description   (Refine with AI)
//   kind="summary" -> Gemini-generated new professional summary (Generate with AI)
import { Check, RefreshCw, Sparkles, X } from "lucide-react";

const toneLabel = (tone) => {
  if (!tone) return "";
  return `${tone.label} · ${tone.wordCount} words · score ${tone.score}/100`;
};

function ProviderNote({ result, kind }) {
  if (!result) return null;

  if (kind === "check") {
    return (
      <p className="cv-ai-provider">
        {result.languageToolAvailable === false
          ? "LanguageTool was unreachable, so only the local tone review ran."
          : "Checked with LanguageTool. Your text is only changed when you apply a suggestion."}
      </p>
    );
  }

  const mocked = result.fallback || result.provider === "mock";
  const model = result.provider === "gemini" ? "Gemini" : result.provider === "openai" ? "OpenAI" : result.provider;
  return (
    <p className="cv-ai-provider">
      {mocked
        ? "Drafted with the offline fallback writer — no AI key is configured on this server."
        : `Drafted with ${model}. Check every fact before you send this CV.`}
    </p>
  );
}

export default function AiWritingPanel({
  panel,
  onAcceptText,
  onApplyMatch,
  onClose,
  onRegenerate,
}) {
  if (!panel) return null;
  const { kind, label, loading, error, result } = panel;

  return (
    <div className={`cv-ai-panel ${error ? "has-error" : ""}`} role="status">
      <div className="cv-ai-head">
        <strong>
          <Sparkles size={14} /> {kind === "check" ? "Grammar & tone check" : kind === "summary" ? "AI profile summary" : "AI rewrite"} · {label}
        </strong>
        <button type="button" className="cv-ai-close" aria-label="Close AI panel" onClick={onClose}>
          <X size={14} />
        </button>
      </div>

      {loading && <p className="cv-ai-loading">Working on it…</p>}
      {error && <p className="cv-ai-error">{error}</p>}

      {!loading && !error && result && kind === "check" && (
        <>
          <div className="cv-tone-row">
            <span className={`cv-tone-badge tone-${String(result.tone?.label || "").replace(/\s+/g, "-")}`}>
              {result.tone?.label}
            </span>
            <div className="cv-tone-meter" aria-hidden="true">
              <span style={{ width: `${result.tone?.score || 0}%` }} />
            </div>
            <small>{toneLabel(result.tone)}</small>
          </div>

          {result.issues?.length > 0 && (
            <ul className="cv-ai-issues">
              {result.issues.map((issue, index) => (
                <li key={`${issue.type}-${index}`}>
                  <strong>{issue.message}</strong>
                  {issue.suggestion && <span>{issue.suggestion}</span>}
                </li>
              ))}
            </ul>
          )}

          {result.matches?.length > 0 ? (
            <div className="grammar-matches">
              {result.matches.map((match, index) => (
                <div className="grammar-match" key={`${match.offset}-${index}`}>
                  <span>{match.message}</span>
                  {match.replacements?.slice(0, 3).map((replacement) => (
                    <button
                      type="button"
                      key={`${match.offset}-${replacement}`}
                      onClick={() => onApplyMatch(match, replacement)}
                    >
                      {replacement}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            !result.issues?.length && <p className="cv-ai-empty">No spelling or grammar problems found.</p>
          )}

          {result.changed && (
            <div className="cv-ai-actions">
              <button type="button" className="button ai" onClick={() => onAcceptText(result.correctedText)}>
                <Check size={14} /> Apply all suggested fixes
              </button>
              <button type="button" className="button ghost" onClick={onRegenerate}>
                <RefreshCw size={13} /> Re-check
              </button>
            </div>
          )}
          <ProviderNote result={result} kind="check" />
        </>
      )}

      {!loading && !error && result && (kind === "refine" || kind === "summary") && (
        <>
          <p className="cv-ai-suggestion">{kind === "summary" ? result.summary : result.refinedText}</p>

          {result.highlights?.length > 0 && (
            <ul className="cv-ai-issues">
              {result.highlights.map((highlight, index) => (
                <li key={index}>
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          )}

          {result.changes?.length > 0 && (
            <ul className="cv-ai-changes">
              {result.changes.map((change, index) => (
                <li key={index}>
                  <s>{change.before}</s>
                  <span>→ {change.after}</span>
                  <small>{change.reason}</small>
                </li>
              ))}
            </ul>
          )}

          {result.notes && <p className="cv-ai-notes">{result.notes}</p>}

          <div className="cv-ai-actions">
            <button
              type="button"
              className="button ai"
              onClick={() => onAcceptText(kind === "summary" ? result.summary : result.refinedText)}
            >
              <Check size={14} /> Use this version
            </button>
            <button type="button" className="button ghost" onClick={onClose}>Keep my text</button>
            <button type="button" className="button ghost" onClick={onRegenerate} disabled={!onRegenerate}>
              <RefreshCw size={13} /> Regenerate
            </button>
          </div>
          <ProviderNote result={result} kind={kind} />
        </>
      )}
    </div>
  );
}
