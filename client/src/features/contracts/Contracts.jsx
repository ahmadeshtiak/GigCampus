// MODULE 3 / FEATURE 3
// Digital Contract Management Interface [23101024]
//F3 & F4 - M3
//Limit Project Title to 100 characters src-features-contracts-jsx + backend - server-controllers-contractcontrollers.js + server-models-contacts
//add new field 1 - Add Project Location field 1-4 + database server-models-contract.js +pdf server-services-contractpdfservice
//add a new field in payment
import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  FileText,
  Plus,
  RefreshCw,
  Sparkles,
  Download,
  Lock,
  CheckCircle,
  PenLine,
} from "lucide-react";

import api from "../../services/api";

import "./contracts.css";

// ============================================================
// CONTRACT FORM HELPERS [23101024]
// ============================================================

// Creates an empty contract editor.
function emptyForm() {
  return {
    projectTitle: "",
    //projectLocation: "", //Add Project Location field 1 //
    projectDetails: "",
    amount: "",
    deadline: "",
    terms: "",
    paymentSchedule: [],
  };
}

// Extracts an input-compatible date from an ISO date.
function dateValue(value) {
  return value ? String(value).slice(0, 10) : "";
}

// Converts stored integer poisha into a BDT input value.
function fromMinor(value = 0) {
  const amount = BigInt(value);

  return `${amount / 100n}.${String(
    amount % 100n
  ).padStart(2, "0")}`;
}

// Converts BDT into integer poisha without floating-point errors.
function toMinor(value) {
  const text = String(value).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new Error(
      "Enter a valid non-negative BDT amount."
    );
  }

  const [whole, fraction = ""] = text.split(".");

  const result =
    BigInt(whole) * 100n +
    BigInt(fraction.padEnd(2, "0"));

  if (result > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("The payment amount is too large.");
  }

  return Number(result);
}

// Creates editable form values from a saved contract.
function contractToForm(contract) {
  return {
    projectTitle: contract.projectTitle,

    //projectLocation: contract.projectLocation || "", //Add Project Location field 2

    projectDetails: contract.projectDetails,

    amount: fromMinor(contract.totalAmountMinor),

    deadline: dateValue(contract.deadline),

    terms: contract.terms || "",

    paymentSchedule: (
      contract.paymentSchedule || []
    ).map((payment) => ({
      title: payment.title,

      dueDate: dateValue(payment.dueDate),

      //note: payment.note || "", ////add a new field in payment 2

      amount: fromMinor(payment.amountMinor),
    })),
  };
}

// Converts form values into the backend's expected request body.
function formToPayload(form) {
  return {
    projectTitle: form.projectTitle.trim(),

    projectDetails: form.projectDetails.trim(),

    //projectLocation: form.projectLocation.trim(), //Add Project Location field 3

    totalAmountMinor: toMinor(form.amount),

    currency: "BDT",

    deadline: form.deadline,

    terms: form.terms.trim(),

    paymentSchedule: form.paymentSchedule.map(
      (payment) => ({
        title: payment.title.trim(),

        //note: payment.note.trim(), ////add a new field in payment 3

        dueDate: payment.dueDate,

        amountMinor: toMinor(payment.amount),
      })
    ),
  };
}

// Retrieves the MongoDB ID from either an ID or populated object.
function objectId(value) {
  return String(value?._id || value || "");
}

// Returns a readable backend error message.
async function errorMessage(error) {
  let data = error.response?.data;

  // PDF download errors may arrive as a Blob.
  if (data instanceof Blob) {
    try {
      data = JSON.parse(await data.text());
    } catch {
      data = null;
    }
  }

  const details = data?.errors
    ?.map((item) => item.message)
    .filter(Boolean)
    .join(" ");

  return (
    [data?.message, details]
      .filter(Boolean)
      .join(" ") ||
    error.message ||
    "Something went wrong."
  );
}

// Loads contracts and, for employers, eligible applications.
async function fetchWorkspace(employer) {
  const contractResponse = await api.get(
    "/contracts"
  );

  let applications = [];

  if (employer) {
    const response = await api.get(
      "/applications/employer"
    );

    applications = (
      response.data.applications || []
    ).filter(
      (application) => application.status === "Hired"
    );
  }

  return {
    contracts: contractResponse.data.contracts || [],
    applications,
  };
}

// ============================================================
// CONTRACT STATUS COMPONENTS [23101024]
// ============================================================

// Displays the uploaded/confirmed status of each participant.
function SignatureStatus({
  title,
  signature,
  revision,
}) {
  const uploaded =
    signature?.fileId &&
    signature.revision === revision;

  return (
    <div className="dc-signature-status">
      <PenLine size={19} />

      <div>
        <strong>{title}</strong>

        <p>
          {uploaded
            ? signature.confirmedAt
              ? "Confirmed"
              : "Signature uploaded"
            : "Awaiting signature"}
        </p>

        {uploaded && signature.confirmedAt && (
          <small>
            {new Date(
              signature.confirmedAt
            ).toLocaleString()}
          </small>
        )}
      </div>

      {uploaded && signature.confirmedAt && (
        <CheckCircle
          size={20}
          className="dc-success-icon"
        />
      )}
    </div>
  );
}

// ============================================================
// MAIN CONTRACT WORKSPACE [23101024]
// ============================================================

export default function Contracts({ user }) {
  const employer = user?.role === "employer";

  const [contracts, setContracts] = useState([]);
  const [applications, setApplications] = useState([]);

  const [current, setCurrent] = useState(null);
  const [creating, setCreating] = useState(false);
  const [applicationId, setApplicationId] = useState("");

  const [form, setForm] = useState(emptyForm);

  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [suggestion, setSuggestion] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState(null);

  const [signatureFile, setSignatureFile] = useState(null);
  const [signaturePreview, setSignaturePreview] = useState("");
  const [accepted, setAccepted] = useState(false);

  // Resets temporary editor state when opening another contract.
  const selectContract = useCallback((contract) => {
    setCurrent(contract);

    setCreating(false);

    setApplicationId("");

    setForm(
      contract
        ? contractToForm(contract)
        : emptyForm()
    );

    setSuggestion("");
    setAiSuggestion(null);
    setSignatureFile(null);
    setAccepted(false);
  }, []);

  // Load the authenticated user's contracts upon opening the page.
  useEffect(() => {
    let active = true;

    setBusy(true);

    fetchWorkspace(employer)
      .then((result) => {
        if (!active) return;

        setContracts(result.contracts);
        setApplications(result.applications);

        selectContract(
          result.contracts[0] || null
        );
      })

      .catch(async (err) => {
        const message = await errorMessage(err);

        if (active) setError(message);
      })

      .finally(() => {
        if (active) setBusy(false);
      });

    return () => {
      active = false;
    };
  }, [employer, selectContract]);

  // Creates a temporary local preview of the selected signature.
  // The preview URL is released when the file changes.
  useEffect(() => {
    if (!signatureFile) {
      setSignaturePreview("");
      return;
    }

    const url = URL.createObjectURL(
      signatureFile
    );

    setSignaturePreview(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [signatureFile]);

  // ==========================================================
  // PAGE PERMISSIONS AND STATE [23101024]
  // ==========================================================

  const locked = [
    "Finalizing",
    "Finalized",
  ].includes(current?.status);

  const editable =
    employer &&
    (creating || Boolean(current && !locked));

  const dirty =
    Boolean(current && editable) &&
    JSON.stringify(form) !==
      JSON.stringify(contractToForm(current));

  const hasPendingSuggestions =
    current?.suggestions?.some(
      (item) => !item.resolvedAt
    );

  const ownSignature = employer
    ? current?.employerSignature
    : current?.studentSignature;

  const ownSignatureUploaded =
    ownSignature?.fileId &&
    ownSignature.revision === current?.revision;

  // Prevents creating another contract for the same application.
  const eligibleApplications = applications.filter(
    (application) =>
      !contracts.some(
        (contract) =>
          objectId(contract.applicationId) ===
          objectId(application._id)
      )
  );

  // ==========================================================
  // REQUEST HANDLING [23101024]
  // ==========================================================

  // Refreshes the workspace using the latest saved server data.
  async function reload(contractId) {
    const result = await fetchWorkspace(employer);

    setContracts(result.contracts);
    setApplications(result.applications);

    selectContract(
      result.contracts.find(
        (contract) =>
          contract._id === contractId
      ) || null
    );
  }

  // Provides consistent loading and error handling.
  async function run(action) {
    if (busy) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await action();

    } catch (err) {
      setError(await errorMessage(err));

    } finally {
      setBusy(false);
    }
  }

  // Prevents accidental loss of unsaved contract edits.
  function canLeaveEditor() {
    if (
      dirty ||
      (creating && applicationId) ||
      signatureFile ||
      aiSuggestion
    ) {
      return window.confirm(
        "Discard your unsaved changes and continue?"
      );
    }

    return true;
  }

  // ==========================================================
  // CREATE AND EDIT CONTRACTS [23101024]
  // ==========================================================

  function beginNewContract() {
    if (!canLeaveEditor()) return;

    selectContract(null);

    setCreating(true);

    setError("");
    setNotice("");
  }

  // Pre-fills the project title from the hired application.
  function chooseApplication(id) {
    setApplicationId(id);

    const application =
      eligibleApplications.find(
        (item) => item._id === id
      );

    setForm({
      ...emptyForm(),

      projectTitle:
        application?.gigId?.title || "",
    });
  }

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,

      [field]: value,
    }));
  }

  // Adds a payment schedule row.
  function addPayment() {
    setForm((previous) => ({
      ...previous,

      paymentSchedule: [
        ...previous.paymentSchedule,

        {
          title: "",

          //note: "", ////add a new field in payment 2

          dueDate: previous.deadline,

          amount:
            previous.paymentSchedule.length === 0
              ? previous.amount
              : "",
        },
      ],
    }));
  }

  function updatePayment(index, field, value) {
    setForm((previous) => ({
      ...previous,

      paymentSchedule:
        previous.paymentSchedule.map(
          (payment, position) =>
            position === index
              ? {
                  ...payment,
                  [field]: value,
                }
              : payment
        ),
    }));
  }

  function removePayment(index) {
    setForm((previous) => ({
      ...previous,

      paymentSchedule:
        previous.paymentSchedule.filter(
          (_, position) => position !== index
        ),
    }));
  }

  // Creates a draft or saves a new contract revision.
  function saveContract(event) {
    event.preventDefault();

    run(async () => {
      const payload = formToPayload(form);

      let response;

      if (creating) {
        response = await api.post(
          "/contracts",
          {
            applicationId,
            ...payload,
          }
        );

      } else {
        response = await api.patch(
          `/contracts/${current._id}`,
          {
            revision: current.revision,
            ...payload,
          }
        );
      }

      await reload(response.data.contract._id);

      setNotice(
        "Contract saved successfully."
      );
    });
  }

  // ==========================================================
  // AI CONTRACT ASSISTANCE [23101024]
  // ==========================================================

  function requestAi(mode) {
    run(async () => {
      const response = await api.post(
        `/contracts/${current._id}/ai-assist`,
        {
          revision: current.revision,

          mode,

          projectDetails: form.projectDetails,

          terms: form.terms,
        }
      );

      // Display the suggestion without automatically saving it.
      setAiSuggestion(
        response.data.suggestion
      );

      setNotice(
        "Review the AI suggestion before applying it."
      );
    });
  }

  // The employer explicitly approves AI-generated changes.
  function applyAiSuggestion() {
    setForm((previous) => ({
      ...previous,

      projectDetails:
        aiSuggestion.projectDetails,

      terms: aiSuggestion.terms,
    }));

    setAiSuggestion(null);

    setNotice(
      "AI suggestion applied to editor. Save to keep the changes."
    );
  }

  // ==========================================================
  // REVIEW AND CHANGE SUGGESTIONS [23101024]
  // ==========================================================

  function contractAction(
    endpoint,
    extra = {},
    message = "Contract updated."
  ) {
    run(async () => {
      await api.post(
        `/contracts/${current._id}/${endpoint}`,
        {
          revision: current.revision,
          ...extra,
        }
      );

      await reload(current._id);

      setNotice(message);
    });
  }

  function resolveSuggestion(suggestionId) {
    run(async () => {
      await api.patch(
        `/contracts/${current._id}/suggestions/${suggestionId}/resolve`,
        {
          revision: current.revision,
        }
      );

      await reload(current._id);

      setNotice("Change request resolved.");
    });
  }

  // ==========================================================
  // HANDWRITTEN SIGNATURE UPLOAD [23101024]
  // ==========================================================

  function chooseSignature(file) {
    setError("");
    setAccepted(false);

    if (!file) {
      setSignatureFile(null);
      return;
    }

    if (
      ![
        "image/png",
        "image/jpeg",
      ].includes(file.type)
    ) {
      setSignatureFile(null);

      setError(
        "Please select a PNG or JPEG image."
      );

      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setSignatureFile(null);

      setError(
        "Signature images must be smaller than 2 MB."
      );

      return;
    }

    setSignatureFile(file);
  }

  function uploadSignature() {
    run(async () => {
      const data = new FormData();

      data.append(
        "revision",
        String(current.revision)
      );

      data.append(
        "signature",
        signatureFile
      );

      // The browser supplies the multipart boundary automatically.
      await api.post(
        `/contracts/${current._id}/signature`,
        data
      );

      await reload(current._id);

      setNotice(
        "Signature uploaded. You can now confirm the contract."
      );
    });
  }

  // ==========================================================
  // AUTHENTICATED PDF DOWNLOAD [23101024]
  // ==========================================================

  function downloadPdf() {
    run(async () => {
      const response = await api.get(
        `/contracts/${current._id}/pdf`,
        {
          responseType: "blob",
        }
      );

      const url = URL.createObjectURL(
        response.data
      );

      const link = document.createElement("a");

      link.href = url;

      link.download =
        `GigCampus-Contract-${current._id}.pdf`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      setNotice("Contract PDF download started.");
    });
  }

  // ==========================================================
  // WORKSPACE USER INTERFACE [23101024]
  // ==========================================================

  return (
    <section className="gc-contracts">
      <header className="dc-header">
        <div>
          <h1>Digital Contracts</h1>

          <p>
            {employer
              ? "Create, negotiate and finalize agreements with hired students."
              : "Review and confirm your project agreements."}
          </p>
        </div>

        <div className="dc-actions">
          <button
            type="button"
            className="dc-secondary"
            disabled={busy}

            onClick={() => {
              if (!canLeaveEditor()) return;

              run(async () => {
                await reload(current?._id);
              });
            }}
          >
            <RefreshCw size={16} />

            Refresh
          </button>

          {employer && (
            <button
              type="button"
              className="dc-primary"
              disabled={busy}
              onClick={beginNewContract}
            >
              <Plus size={17} />

              New contract
            </button>
          )}
        </div>
      </header>

      {error && (
        <div
          className="dc-alert dc-error"
          role="alert"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          className="dc-alert dc-notice"
          role="status"
        >
          {notice}
        </div>
      )}

      {busy && (
        <p
          className="dc-loading"
          role="status"
        >
          Processing request...
        </p>
      )}

      <div className="dc-layout">

        {/* Existing contract list [23101024] */}
        <aside className="dc-list">
          <h2>My contracts</h2>

          {!contracts.length && (
            <p className="dc-muted">
              No contracts available yet.
            </p>
          )}

          {contracts.map((contract) => (
            <button
              type="button"
              key={contract._id}
              disabled={busy}

              className={
                current?._id === contract._id
                  ? "dc-list-item dc-list-active"
                  : "dc-list-item"
              }

              onClick={() => {
                if (!canLeaveEditor()) return;

                selectContract(contract);

                setError("");
                setNotice("");
              }}
            >
              <strong>
                {contract.projectTitle}
              </strong>

              <small>
                {employer
                  ? contract.studentId?.name
                    || "Student"
                  : contract.employerId?.name
                    || "Employer"}
              </small>

              <span className="dc-status">
                {contract.status}
              </span>
            </button>
          ))}
        </aside>

        <div className="dc-workspace">

          {/* Empty workspace [23101024] */}
          {!current && !creating && (
            <div className="dc-card dc-empty">
              <FileText size={38} />

              <h2>
                {employer
                  ? "Create a project agreement"
                  : "Your project agreements"}
              </h2>

              <p>
                {employer
                  ? "Create a contract for a hired student or select an existing agreement."
                  : "Contracts shared by your employer will appear here."}
              </p>
            </div>
          )}

          {/* Contract editor [23101024] */}
          {(current || creating) && (
            <>
              {creating && (
                <div className="dc-card">
                  <h2>Create a new contract</h2>

                  <label>
                    Hired application

                    <select
                      value={applicationId}
                      disabled={busy}

                      onChange={(event) =>
                        chooseApplication(
                          event.target.value
                        )
                      }
                    >
                      <option value="">
                        Select hired student
                      </option>

                      {eligibleApplications.map(
                        (application) => (
                          <option
                            key={application._id}
                            value={application._id}
                          >
                            {application.gigId?.title}
                            {" — "}
                            {application.studentId?.name}
                          </option>
                        )
                      )}
                    </select>
                  </label>

                  {!eligibleApplications.length && (
                    <p className="dc-muted">
                      Hire a student who does not
                      already have a contract first.
                    </p>
                  )}
                </div>
              )}

              {current && (
                <div className="dc-card">
                  <div className="dc-card-heading">
                    <div>
                      <h2>{current.projectTitle}</h2>

                      <p className="dc-muted">
                        Revision {current.revision}
                      </p>
                    </div>

                    <span className="dc-status">
                      {current.status}
                    </span>
                  </div>

                  <div className="dc-party-grid">
                    <div>
                      <small>Employer</small>

                      <strong>
                        {current.employerId?.name}
                      </strong>
                    </div>

                    <div>
                      <small>Student</small>

                      <strong>
                        {current.studentId?.name}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              <form
                className="dc-card dc-form"
                onSubmit={saveContract}
              >
                <h2>Contract details</h2>

                <fieldset
                  disabled={busy || !editable}
                >
                  <label>
                    Project title

                    <input
                      required
                      maxLength={200} //Limit Project Title to 100 characters 1
                      value={form.projectTitle}

                      onChange={(event) =>
                        updateField(
                          "projectTitle",
                          event.target.value
                        )
                      }
                    />
                  </label>
                  
                  {/* Add Project Location field 4 */}
                  {/* Project Location input */}
                  {/*
                  <label>
                      Project Location
                      <input
                      maxLength={200}
                      value={form.projectLocation}
                      onChange={(event) =>
                      updateField("projectLocation", event.target.value)
                      }
                    />
                  </label>
                  */}

                  <label>
                    Project description and deliverables

                    <textarea
                      required
                      rows={5}
                      maxLength={20000}
                      value={form.projectDetails}

                      onChange={(event) =>
                        updateField(
                          "projectDetails",
                          event.target.value
                        )
                      }
                    />
                  </label>

                  <div className="dc-two-columns">
                    <label>
                      Total payment (BDT)

                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.amount}

                        onChange={(event) =>
                          updateField(
                            "amount",
                            event.target.value
                          )
                        }
                      />
                    </label>

                    <label>
                      Project deadline

                      <input
                        required
                        type="date"
                        value={form.deadline}

                        onChange={(event) =>
                          updateField(
                            "deadline",
                            event.target.value
                          )
                        }
                      />
                    </label>
                  </div>

                  <label>
                    Terms and conditions

                    <textarea
                      rows={6}
                      maxLength={20000}
                      value={form.terms}

                      onChange={(event) =>
                        updateField(
                          "terms",
                          event.target.value
                        )
                      }
                    />
                  </label>

                  <div className="dc-card-heading">
                    <h3>Payment schedule</h3>

                    {editable && (
                      <button
                        type="button"
                        className="dc-secondary"
                        onClick={addPayment}

                        disabled={
                          form.paymentSchedule.length >= 50
                        }
                      >
                        <Plus size={16} />

                        Add payment
                      </button>
                    )}
                  </div>

                  {!form.paymentSchedule.length && (
                    <p className="dc-muted">
                      No payments scheduled.
                    </p>
                  )}

                  {form.paymentSchedule.map(
                    (payment, index) => (
                      <div
                        className="dc-payment"
                        key={index}
                      >
                        <label>
                          Payment title

                          <input
                            required
                            maxLength={200}
                            value={payment.title}

                            onChange={(event) =>
                              updatePayment(
                                index,
                                "title",
                                event.target.value
                              )
                            }
                          />
                        </label>

                        {/* Payment Note input */}
                        {/*//add a new field in payment 4 */}
                        {/*
                        <label>
                            Payment Note
                              <input
                              maxLength={200}
                              value={payment.note}
                              onChange={(event) =>
                              updatePayment(index, "note", event.target.value)
                            }
                          />
                        </label>
                        */}
                        

                        <label>
                          Due date

                          <input
                            required
                            type="date"
                            max={form.deadline}
                            value={payment.dueDate}

                            onChange={(event) =>
                              updatePayment(
                                index,
                                "dueDate",
                                event.target.value
                              )
                            }
                          />
                        </label>

                        <label>
                          Amount (BDT)

                          <input
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            value={payment.amount}

                            onChange={(event) =>
                              updatePayment(
                                index,
                                "amount",
                                event.target.value
                              )
                            }
                          />
                        </label>

                        {editable && (
                          <button
                            type="button"
                            className="dc-danger"

                            onClick={() =>
                              removePayment(index)
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    )
                  )}
                </fieldset>

                {editable && (
                  <div className="dc-actions">
                    <button
                      type="submit"
                      className="dc-primary"

                      disabled={
                        busy ||
                        (creating && !applicationId) ||
                        (!creating && !dirty)
                      }
                    >
                      {creating
                        ? "Create draft"
                        : "Save revision"}
                    </button>

                    {dirty && (
                      <small className="dc-muted">
                        Saving a revision resets
                        previous confirmations.
                      </small>
                    )}
                  </div>
                )}
              </form>

              {/* AI assistance panel [23101024] */}
              {current && editable && (
                <div className="dc-card dc-ai">
                  <h2>
                    <Sparkles size={20} />

                    AI contract assistant
                  </h2>

                  <p className="dc-muted">
                    Generate or improve contract wording.
                    Review results before saving. Avoid
                    including confidential information
                    in text sent to the AI provider.
                  </p>

                  <div className="dc-actions">
                    {[
                      ["draft", "Generate draft"],
                      ["grammar", "Fix grammar"],
                      ["enhance", "Enhance wording"],
                    ].map(([mode, label]) => (
                      <button
                        type="button"
                        key={mode}
                        className="dc-secondary"
                        disabled={busy}

                        onClick={() =>
                          requestAi(mode)
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {aiSuggestion && (
                    <div className="dc-ai-result">
                      <h3>Suggested project details</h3>

                      <p>
                        {aiSuggestion.projectDetails}
                      </p>

                      <h3>Suggested terms</h3>

                      <p>{aiSuggestion.terms}</p>

                      <div className="dc-actions">
                        <button
                          type="button"
                          className="dc-primary"
                          disabled={busy}

                          onClick={
                            applyAiSuggestion
                          }
                        >
                          Apply to editor
                        </button>

                        <button
                          type="button"
                          className="dc-secondary"

                          onClick={() =>
                            setAiSuggestion(null)
                          }
                        >
                          Discard
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Review and negotiation [23101024] */}
              {current && (
                <div className="dc-card">
                  <h2>Review and change requests</h2>

                  {!current.suggestions?.length && (
                    <p className="dc-muted">
                      No change requests yet.
                    </p>
                  )}

                  {(current.suggestions || []).map(
                    (item) => (
                      <div
                        className="dc-suggestion"
                        key={item._id}
                      >
                        <strong>
                          {item.authorRole}
                        </strong>

                        <p>{item.message}</p>

                        <small>
                          {item.resolvedAt
                            ? "Resolved"
                            : "Pending"}
                        </small>

                        {employer &&
                          !locked &&
                          !item.resolvedAt && (
                            <button
                              type="button"
                              className="dc-secondary"
                              disabled={busy || dirty}

                              onClick={() =>
                                resolveSuggestion(
                                  item._id
                                )
                              }
                            >
                              Mark resolved
                            </button>
                          )}
                      </div>
                    )
                  )}

                  {[
                    "Under Review",
                    "Changes Requested",
                    "Awaiting Confirmation",
                  ].includes(current.status) && (
                    <>
                      <label>
                        Suggest a change

                        <textarea
                          rows={3}
                          maxLength={3000}
                          value={suggestion}
                          disabled={busy}

                          onChange={(event) =>
                            setSuggestion(
                              event.target.value
                            )
                          }
                        />
                      </label>

                      <button
                        type="button"
                        className="dc-secondary"

                        disabled={
                          busy ||
                          dirty ||
                          !suggestion.trim()
                        }

                        onClick={() =>
                          contractAction(
                            "suggestions",
                            {
                              message: suggestion.trim(),
                            },
                            "Change request submitted."
                          )
                        }
                      >
                        Submit suggestion
                      </button>
                    </>
                  )}

                  {employer && (
                    <div className="dc-actions">
                      {[
                        "Draft",
                        "Changes Requested",
                      ].includes(current.status) && (
                        <button
                          type="button"
                          className="dc-primary"

                          disabled={
                            busy ||
                            dirty ||
                            hasPendingSuggestions
                          }

                          onClick={() =>
                            contractAction(
                              "review",
                              {},
                              "Contract shared with the student."
                            )
                          }
                        >
                          Send for review
                        </button>
                      )}

                      {current.status ===
                        "Under Review" && (
                        <button
                          type="button"
                          className="dc-primary"

                          disabled={
                            busy ||
                            dirty ||
                            hasPendingSuggestions
                          }

                          onClick={() =>
                            contractAction(
                              "request-confirmation",
                              {},
                              "Signatures are now requested."
                            )
                          }
                        >
                          Request confirmation
                        </button>
                      )}
                    </div>
                  )}

                  {dirty && (
                    <p className="dc-muted">
                      Save your changes before
                      continuing the review.
                    </p>
                  )}
                </div>
              )}

              {/* Signature and finalization panel [23101024] */}
              {current &&
                [
                  "Awaiting Confirmation",
                  "Finalizing",
                  "Finalized",
                ].includes(current.status) && (
                  <div className="dc-card">
                    <h2>
                      <PenLine size={20} />

                      Signatures and confirmation
                    </h2>

                    <div className="dc-two-columns">
                      <SignatureStatus
                        title="Employer"

                        signature={
                          current.employerSignature
                        }

                        revision={current.revision}
                      />

                      <SignatureStatus
                        title="Student"

                        signature={
                          current.studentSignature
                        }

                        revision={current.revision}
                      />
                    </div>

                    {current.status ===
                      "Awaiting Confirmation" &&
                      !ownSignature?.confirmedAt && (
                        <>
                          <label>
                            Upload handwritten signature

                            <input
                              key={
                                `${current._id}-${current.revision}-${ownSignature?.fileId || ""}`
                              }

                              type="file"

                              accept="image/png,image/jpeg"

                              disabled={busy || dirty}

                              onChange={(event) =>
                                chooseSignature(
                                  event.target.files?.[0]
                                )
                              }
                            />
                          </label>

                          <small className="dc-muted">
                            PNG or JPEG, maximum 2 MB.
                          </small>

                          {signaturePreview && (
                            <img
                              className="dc-signature-preview"

                              src={signaturePreview}

                              alt="Selected signature preview"
                            />
                          )}

                          <button
                            type="button"
                            className="dc-secondary"

                            disabled={
                              busy ||
                              dirty ||
                              !signatureFile
                            }

                            onClick={uploadSignature}
                          >
                            Upload signature
                          </button>

                          <label className="dc-checkbox">
                            <input
                              type="checkbox"
                              checked={accepted}

                              disabled={
                                busy ||
                                dirty ||
                                Boolean(signatureFile) ||
                                !ownSignatureUploaded
                              }

                              onChange={(event) =>
                                setAccepted(
                                  event.target.checked
                                )
                              }
                            />

                            <span>
                              I have reviewed and accept
                              this contract revision.
                            </span>
                          </label>

                          <button
                            type="button"
                            className="dc-primary"

                            disabled={
                              busy ||
                              dirty ||
                              Boolean(signatureFile) ||
                              !accepted ||
                              !ownSignatureUploaded
                            }

                            onClick={() =>
                              contractAction(
                                "confirm",
                                { accepted: true },
                                "Confirmation saved."
                              )
                            }
                          >
                            Confirm contract
                          </button>
                        </>
                      )}

                    {current.status ===
                      "Awaiting Confirmation" &&
                      ownSignature?.confirmedAt && (
                        <p className="dc-muted">
                          Your confirmation is saved.
                          Refresh to check the other
                          participant's confirmation.
                        </p>
                      )}

                    {current.status ===
                      "Finalizing" && (
                        <>
                          <p>
                            Both parties confirmed.
                            The agreement is locked.
                          </p>

                          <button
                            type="button"
                            className="dc-primary"
                            disabled={busy}

                            onClick={() =>
                              contractAction(
                                "finalize",
                                {},
                                "Contract finalized."
                              )
                            }
                          >
                            Retry finalization
                          </button>
                        </>
                      )}

                    {current.status ===
                      "Finalized" && (
                        <div className="dc-finalized">
                          <Lock size={21} />

                          <div>
                            <strong>
                              Contract finalized
                            </strong>

                            <p>
                              Both parties have confirmed.
                              This agreement is locked.
                            </p>
                          </div>

                          <button
                            type="button"
                            className="dc-primary"
                            disabled={busy}
                            onClick={downloadPdf}
                          >
                            <Download size={17} />

                            Download PDF
                          </button>
                        </div>
                      )}
                  </div>
                )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}