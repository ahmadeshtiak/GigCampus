export function Field({ label, error, hint, className = "", children }) {
  return (
    <div className={className}>
      <label className="gc-label">{label}</label>
      {children}
      {error ? <p role="alert" className="gc-error">{error}</p> : hint ? <p className="gc-hint">{hint}</p> : null}
    </div>
  );
}

export function TextInput({ label, error, hint, className, ...props }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      <input className="gc-control" aria-invalid={!!error} aria-label={label} {...props} />
    </Field>
  );
}

export function SelectInput({ label, error, hint, options, className, placeholder, ...props }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      <select className="gc-control" aria-invalid={!!error} aria-label={label} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </Field>
  );
}

export function TextArea({ label, error, hint, className, rows = 4, ...props }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      <textarea rows={rows} className="gc-control" aria-invalid={!!error} aria-label={label} {...props} />
    </Field>
  );
}

export const Badge = ({ tone = "slate", children }) => (
  <span className={`gc-badge ${tone === "slate" ? "" : `gc-badge-${tone}`}`}>{children}</span>
);

export const Alert = ({ tone = "error", title, children }) => (
  <div role={tone === "error" ? "alert" : "status"} className={`gc-alert ${tone === "success" ? "gc-alert-success" : ""}`}>
    {title && <p>{title}</p>}
    {children}
  </div>
);
