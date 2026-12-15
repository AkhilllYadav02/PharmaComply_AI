import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  CloudUpload, FileText, Info, Bot, Send, Sparkles,
  AlertTriangle, CheckCircle2, Zap, Search, Copy,
  ClipboardList, FileSearch, ShieldAlert, Loader2,
  ChevronDown, ChevronUp,
} from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '../store/store';
import {
  setUploadStatus, setExtractionProgress, addMessage,
  setMissingFields, setBonusResult, setBonusLoading,
} from '../store/assistantSlice';
import { updateAll } from '../store/formSlice';
import './AIAssistant.css';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/** Map camelCase field names to human-readable labels */
const FIELD_LABELS: Record<string, string> = {
  complaintSource: 'Complaint Source',
  customerName: 'Customer Name',
  productName: 'Product Name',
  productStrength: 'Product Strength',
  batchNumber: 'Batch / Lot Number',
  manufacturingDate: 'Manufacturing Date',
  expiryDate: 'Expiry Date',
  quantityAffected: 'Quantity Affected',
  complaintType: 'Complaint Type',
  complaintDate: 'Complaint Date',
  description: 'Description',
  severity: 'Severity',
  priority: 'Priority',
};

const RISK_COLORS: Record<string, string> = {
  Critical: '#e53e3e',
  High: '#dd6b20',
  Medium: '#d69e2e',
  Low: '#38a169',
  Unknown: '#718096',
};

// ─────────────────────────────────────────────
//  Bonus Feature Result Renderers
// ─────────────────────────────────────────────

function CompletenessResult({ data }: { data: Record<string, unknown> }) {
  const score = data.score as number;
  const fields = data.fields as Record<string, { label: string; filled: boolean; value: string | null }>;
  const assessment = data.assessment as string;
  const color = score >= 80 ? '#38a169' : score >= 50 ? '#d69e2e' : '#e53e3e';

  return (
    <div className="bonus-result-card">
      <div className="bonus-score-ring" style={{ '--score-color': color } as React.CSSProperties}>
        <span className="bonus-score-value" style={{ color }}>{score}%</span>
        <span className="bonus-score-label">Complete</span>
      </div>
      <p className="bonus-assessment">{assessment}</p>
      <div className="bonus-field-grid">
        {Object.entries(fields).map(([key, f]) => (
          <div key={key} className={`bonus-field-chip ${f.filled ? 'filled' : 'missing'}`}>
            {f.filled ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
            <span>{f.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RootCauseResult({ data }: { data: Record<string, unknown> }) {
  const causes = data.primary_causes as string[];
  const factors = data.contributing_factors as string[];
  const areas = data.investigation_areas as string[];
  const confidence = data.confidence as string;
  const reg = data.regulatory_reference as string;

  return (
    <div className="bonus-result-card">
      <div className="bonus-confidence-badge" data-level={confidence}>{confidence} Confidence</div>
      <div className="bonus-section">
        <h4>Primary Causes</h4>
        <ul>{causes?.map((c, i) => <li key={i}>{c}</li>)}</ul>
      </div>
      {factors?.length > 0 && (
        <div className="bonus-section">
          <h4>Contributing Factors</h4>
          <ul>{factors.map((f, i) => <li key={i}>{f}</li>)}</ul>
        </div>
      )}
      {areas?.length > 0 && (
        <div className="bonus-section">
          <h4>Investigation Areas</h4>
          <ul>{areas.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </div>
      )}
      {reg && <p className="bonus-reg-note">📋 {reg}</p>}
    </div>
  );
}

function DuplicateResult({ data }: { data: Record<string, unknown> }) {
  const isDuplicate = data.is_duplicate as boolean;
  const matches = data.matches as Array<{ id: number; similarity_score: number; reason: string }>;
  const summary = data.summary as string;
  const confidence = data.confidence as string;

  return (
    <div className="bonus-result-card">
      <div className={`bonus-duplicate-banner ${isDuplicate ? 'is-duplicate' : 'no-duplicate'}`}>
        {isDuplicate
          ? <><AlertTriangle size={16} /> Potential Duplicate Detected</>
          : <><CheckCircle2 size={16} /> No Duplicates Found</>
        }
      </div>
      {confidence && <span className="bonus-confidence-badge" data-level={confidence}>{confidence} Confidence</span>}
      <p className="bonus-assessment">{summary}</p>
      {matches?.length > 0 && (
        <div className="bonus-matches">
          {matches.map((m, i) => (
            <div key={i} className="bonus-match-card">
              <div className="bonus-match-header">
                <span>Complaint #{m.id}</span>
                <span className="bonus-similarity-badge">{m.similarity_score}% match</span>
              </div>
              <p>{m.reason}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CAPAResult({ data }: { data: Record<string, unknown> }) {
  const immediate = data.immediate_actions as string[];
  const corrective = data.corrective_actions as Array<{ action: string; owner: string; timeline: string }>;
  const preventive = data.preventive_actions as Array<{ action: string; owner: string; timeline: string }>;
  const checks = data.effectiveness_checks as string[];
  const regNote = data.regulatory_obligations as string;
  const priority = data.priority as string;

  return (
    <div className="bonus-result-card">
      <div className="bonus-confidence-badge" data-level={priority}>{priority} Priority</div>
      {immediate?.length > 0 && (
        <div className="bonus-section">
          <h4>⚡ Immediate Actions</h4>
          <ul>{immediate.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </div>
      )}
      {corrective?.length > 0 && (
        <div className="bonus-section">
          <h4>🔧 Corrective Actions</h4>
          {corrective.map((c, i) => (
            <div key={i} className="bonus-capa-item">
              <p>{c.action}</p>
              <span className="bonus-capa-meta">{c.owner} · {c.timeline}</span>
            </div>
          ))}
        </div>
      )}
      {preventive?.length > 0 && (
        <div className="bonus-section">
          <h4>🛡️ Preventive Actions</h4>
          {preventive.map((p, i) => (
            <div key={i} className="bonus-capa-item">
              <p>{p.action}</p>
              <span className="bonus-capa-meta">{p.owner} · {p.timeline}</span>
            </div>
          ))}
        </div>
      )}
      {checks?.length > 0 && (
        <div className="bonus-section">
          <h4>✅ Effectiveness Checks</h4>
          <ul>{checks.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      )}
      {regNote && <p className="bonus-reg-note">📋 {regNote}</p>}
    </div>
  );
}

function SummaryResult({ data }: { data: string }) {
  return (
    <div className="bonus-result-card">
      <p className="bonus-summary-text">{data}</p>
    </div>
  );
}

function RiskResult({ data }: { data: Record<string, unknown> }) {
  const overall = data.overall_risk as string;
  const score = data.risk_score as number;
  const patientSafety = data.patient_safety as Record<string, unknown>;
  const regulatory = data.regulatory_impact as Record<string, unknown>;
  const business = data.business_impact as Record<string, unknown>;
  const responseTime = data.recommended_response_time as string;
  const escalation = data.escalation_required as boolean;
  const rationale = data.risk_rationale as string;

  const overallColor = RISK_COLORS[overall] || RISK_COLORS['Unknown'];

  return (
    <div className="bonus-result-card">
      <div className="bonus-risk-header" style={{ borderColor: overallColor }}>
        <div>
          <span className="bonus-risk-level" style={{ color: overallColor }}>{overall} Risk</span>
          <span className="bonus-risk-score">Score: {score}/100</span>
        </div>
        {escalation && (
          <div className="bonus-escalation-badge">
            <AlertTriangle size={12} /> Escalation Required
          </div>
        )}
      </div>
      <div className="bonus-risk-grid">
        {[
          { label: 'Patient Safety', data: patientSafety },
          { label: 'Regulatory Impact', data: regulatory },
          { label: 'Business Impact', data: business },
        ].map(({ label, data: dim }) => (
          <div key={label} className="bonus-risk-dimension">
            <div className="bonus-risk-dim-header">
              <span>{label}</span>
              <span
                className="bonus-risk-dim-level"
                style={{ color: RISK_COLORS[(dim?.level as string) || 'Unknown'] }}
              >
                {dim?.level as string}
              </span>
            </div>
            <div className="bonus-risk-bar-track">
              <div
                className="bonus-risk-bar-fill"
                style={{
                  width: `${((dim?.score as number) || 0) * 10}%`,
                  background: RISK_COLORS[(dim?.level as string) || 'Unknown'],
                }}
              />
            </div>
            <p className="bonus-risk-rationale">{dim?.rationale as string}</p>
            {label === 'Regulatory Impact' && (dim?.reportable as boolean) && (
              <span className="bonus-reportable-tag">⚠️ Reportable to Authority</span>
            )}
          </div>
        ))}
      </div>
      <div className="bonus-response-time">
        🕐 Recommended Response: <strong>{responseTime}</strong>
      </div>
      <p className="bonus-assessment">{rationale}</p>
    </div>
  );
}


// ─────────────────────────────────────────────
//  Main Component
// ─────────────────────────────────────────────

export const AIAssistant: React.FC = () => {
  const assistant = useSelector((state: RootState) => state.assistant);
  const form = useSelector((state: RootState) => state.form);
  const dispatch = useDispatch();
  const [chatInput, setChatInput] = useState('');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the latest message whenever the message list changes
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [assistant.messages]);

  const handleUpload = async (fileOrText: File | string) => {
    // Client-side file size guard
    if (fileOrText instanceof File && fileOrText.size > MAX_FILE_SIZE_BYTES) {
      alert(`File is too large (${(fileOrText.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 10 MB.`);
      return;
    }

    dispatch(setUploadStatus('analyzing'));
    dispatch(setExtractionProgress(10));
    dispatch(setMissingFields([]));

    const formData = new FormData();
    if (fileOrText instanceof File) {
      formData.append('file', fileOrText);
    } else {
      formData.append('text', fileOrText);
    }

    let progress = 10;
    const interval = setInterval(() => {
      progress = Math.min(progress + 15, 90);
      dispatch(setExtractionProgress(progress));
    }, 500);

    try {
      const response = await fetch('http://localhost:8000/api/extract', {
        method: 'POST',
        body: formData,
      });

      clearInterval(interval);

      if (!response.ok) {
        const err = await response.json().catch(() => ({ detail: 'Extraction failed' }));
        throw new Error(err.detail || 'Extraction failed');
      }

      const result = await response.json();
      const { extracted, missingFields } = result;

      dispatch(setExtractionProgress(100));
      dispatch(setUploadStatus('complete'));
      dispatch(updateAll(extracted));
      dispatch(setMissingFields(missingFields ?? []));

    } catch (error: unknown) {
      clearInterval(interval);
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error(error);
      dispatch(setUploadStatus('error'));
      dispatch(addMessage({
        sender: 'ai',
        text: `⚠️ Extraction failed: ${message}. Please try again or paste the text manually.`,
      }));
    }
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    dispatch(addMessage({ sender: 'user', text: userMsg }));
    setChatInput('');

    try {
      const response = await fetch('http://localhost:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          history: assistant.messages.map(m => ({ sender: m.sender, text: m.text })),
          message: userMsg,
          formState: form,
        }),
      });
      const data = await response.json();

      // Apply any field updates the AI decided to make
      const updates: Record<string, string> = data.updates ?? {};
      if (Object.keys(updates).length > 0) {
        dispatch(updateAll(updates));
      }

      dispatch(addMessage({
        sender: 'ai',
        text: data.response,
        updatedFields: Object.keys(updates).length > 0 ? updates : undefined,
      }));
    } catch (error) {
      console.error(error);
      dispatch(addMessage({ sender: 'ai', text: 'Sorry, I encountered an error communicating with the server.' }));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleUpload(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleUpload(e.target.files[0]);
    }
  };

  // ── Bonus feature trigger ──────────────────
  const triggerBonus = async (
    key: string,
    endpoint: string,
    body: object,
  ) => {
    dispatch(setBonusLoading({ key, loading: true }));
    dispatch(setBonusResult({ key: key as keyof typeof assistant.bonusResults, value: null }));
    try {
      const res = await fetch(`http://localhost:8000/api/ai/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Request failed' }));
        throw new Error(err.detail || 'Request failed');
      }
      const data = await res.json();
      dispatch(setBonusResult({ key: key as keyof typeof assistant.bonusResults, value: key === 'summary' ? data.summary : data }));
    } catch (err) {
      console.error(err);
      dispatch(setBonusResult({
        key: key as keyof typeof assistant.bonusResults,
        value: key === 'summary' ? 'Error generating summary.' : { error: String(err) },
      }));
    } finally {
      dispatch(setBonusLoading({ key, loading: false }));
    }
  };

  const handleCompleteness = () =>
    triggerBonus('completeness', 'completeness-check', { complaint_data: form });

  const handleRootCause = () =>
    triggerBonus('rootCause', 'root-cause', { complaint_data: form });

  const handleDuplicate = async () => {
    // Fetch existing complaints for comparison
    let existing: object[] = [];
    try {
      const res = await fetch('http://localhost:8000/api/complaints');
      if (res.ok) existing = await res.json();
    } catch { /* ignore */ }
    triggerBonus('duplicate', 'duplicate-check', { complaint_data: form, existing_complaints: existing });
  };

  const handleCAPA = () =>
    triggerBonus('capa', 'capa', {
      complaint_data: form,
      root_cause_result: assistant.bonusResults.rootCause,
    });

  const handleSummarize = () =>
    triggerBonus('summary', 'summarize', { complaint_data: form });

  const handleRiskClassify = () =>
    triggerBonus('risk', 'risk-classify', { complaint_data: form });

  const missingLabels = assistant.missingFields.map(f => FIELD_LABELS[f] ?? f);

  const isFormEmpty = !form.description && !form.productName && !form.customerName;

  const copilotTools = [
    {
      key: 'completeness',
      label: 'Completeness Check',
      icon: <ClipboardList size={15} />,
      color: '#4299e1',
      onClick: handleCompleteness,
      result: assistant.bonusResults.completeness,
      Renderer: CompletenessResult,
    },
    {
      key: 'rootCause',
      label: 'Root Cause Analysis',
      icon: <Search size={15} />,
      color: '#9f7aea',
      onClick: handleRootCause,
      result: assistant.bonusResults.rootCause,
      Renderer: RootCauseResult,
    },
    {
      key: 'duplicate',
      label: 'Duplicate Detection',
      icon: <Copy size={15} />,
      color: '#ed8936',
      onClick: handleDuplicate,
      result: assistant.bonusResults.duplicate,
      Renderer: DuplicateResult,
    },
    {
      key: 'capa',
      label: 'CAPA Recommendation',
      icon: <FileSearch size={15} />,
      color: '#48bb78',
      onClick: handleCAPA,
      result: assistant.bonusResults.capa,
      Renderer: CAPAResult,
    },
    {
      key: 'summary',
      label: 'Complaint Summary',
      icon: <FileText size={15} />,
      color: '#38b2ac',
      onClick: handleSummarize,
      result: assistant.bonusResults.summary,
      Renderer: SummaryResult,
    },
    {
      key: 'risk',
      label: 'Risk Classification',
      icon: <ShieldAlert size={15} />,
      color: '#fc8181',
      onClick: handleRiskClassify,
      result: assistant.bonusResults.risk,
      Renderer: RiskResult,
    },
  ];

  return (
    <div className="ai-assistant-container">
      <div className="ai-header">
        <div className="ai-title-wrapper">
          <Sparkles className="ai-icon" size={20} color="#2b6cb0" />
          <h2 className="ai-title">AI Complaint Intake Assistant</h2>
        </div>
        <span className="ai-badge">BETA</span>
      </div>

      <div className="ai-scroll-area">
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: 'none' }}
          onChange={handleFileChange}
          accept=".pdf,.docx,.txt,.eml"
        />
        <div
          className="ai-upload-zone"
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
        >
          <CloudUpload size={24} color="#718096" />
          <p>
            Drag &amp; drop complaint document here<br />
            or <span className="ai-link">click to browse</span>
          </p>
        </div>

        <div className="ai-divider">
          <span>OR</span>
        </div>

        <button
          className="ai-btn-outline ai-paste-btn"
          onClick={() => {
            const text = prompt('Paste your complaint text here:');
            if (text) handleUpload(text);
          }}
        >
          <FileText size={16} /> Paste Complaint Text / Email
        </button>

        <div className="ai-info-box">
          <Info size={16} className="ai-info-icon" />
          <div>
            <p>Supported formats: PDF, DOCX, TXT, EML</p>
            <p className="ai-info-sub">Max file size: 10 MB</p>
          </div>
        </div>

        {/* Extraction progress */}
        {assistant.uploadStatus !== 'idle' && (
          <div className="ai-progress-section">
            <h3 className="ai-section-title">EXTRACTION PROGRESS</h3>
            <div className="ai-progress-bar-container">
              <div
                className={`ai-progress-bar${assistant.uploadStatus === 'error' ? ' ai-progress-bar--error' : ''}`}
                style={{ width: `${assistant.extractionProgress}%` }}
              />
              <span className="ai-progress-text">{assistant.extractionProgress}%</span>
            </div>
            <p className="ai-progress-status">
              {assistant.uploadStatus === 'analyzing'
                ? 'Analyzing document content and extracting key details...'
                : assistant.uploadStatus === 'complete'
                  ? 'Extraction complete.'
                  : 'Extraction failed. Please try again.'}
            </p>
            {assistant.uploadStatus === 'analyzing' && (
              <p className="ai-progress-substatus">Please wait, this may take a few moments.</p>
            )}
          </div>
        )}

        {/* Missing fields warning */}
        {assistant.uploadStatus === 'complete' && missingLabels.length > 0 && (
          <div className="ai-missing-fields-box">
            <div className="ai-missing-fields-header">
              <AlertTriangle size={15} />
              <span>Some fields could not be extracted — please fill them in manually:</span>
            </div>
            <ul className="ai-missing-fields-list">
              {missingLabels.map(label => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Success banner when everything was extracted */}
        {assistant.uploadStatus === 'complete' && missingLabels.length === 0 && (
          <div className="ai-success-box">
            <CheckCircle2 size={15} />
            <span>All fields extracted successfully — please review and save.</span>
          </div>
        )}

        {/* ── AI Copilot Tools ───────────────────── */}
        <div className="copilot-section">
          <button
            className="copilot-section-toggle"
            onClick={() => setCopilotOpen(!copilotOpen)}
          >
            <div className="copilot-section-toggle-left">
              <Zap size={15} className="copilot-zap-icon" />
              <span>AI COPILOT TOOLS</span>
              <span className="copilot-count-badge">{copilotTools.length}</span>
            </div>
            {copilotOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {copilotOpen && (
            <div className="copilot-body">
              {isFormEmpty && (
                <p className="copilot-empty-notice">
                  ℹ️ Upload a complaint or fill the form to enable AI Copilot tools.
                </p>
              )}

              <div className="copilot-tool-grid">
                {copilotTools.map(tool => {
                  const isLoading = !!assistant.bonusLoading[tool.key];
                  return (
                    <button
                      key={tool.key}
                      id={`copilot-btn-${tool.key}`}
                      className="copilot-tool-btn"
                      style={{ '--tool-color': tool.color } as React.CSSProperties}
                      onClick={tool.onClick}
                      disabled={isLoading || isFormEmpty}
                    >
                      {isLoading
                        ? <Loader2 size={15} className="copilot-spin" />
                        : tool.icon}
                      <span>{tool.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Results */}
              {copilotTools.map(tool => {
                const result = tool.result;
                const isLoading = !!assistant.bonusLoading[tool.key];
                if (!result && !isLoading) return null;

                return (
                  <div key={tool.key} className="copilot-result-wrapper">
                    <div
                      className="copilot-result-header"
                      style={{ borderColor: tool.color }}
                    >
                      <span style={{ color: tool.color }}>{tool.icon}</span>
                      <span>{tool.label}</span>
                    </div>
                    {isLoading ? (
                      <div className="copilot-loading-placeholder">
                        <Loader2 size={20} className="copilot-spin" />
                        <span>Analyzing with AI…</span>
                      </div>
                    ) : result ? (
                      <tool.Renderer data={result as never} />
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Chat section */}
        <div className="ai-chat-section">
          <h3 className="ai-section-title">AI ASSISTANT</h3>
          <div className="ai-chat-bubble" style={{ marginBottom: '12px' }}>
            <div className="ai-bot-icon">
              <Bot size={16} />
            </div>
            <p>Upload a complaint document or paste text above. I will automatically extract the details and populate the form for you.</p>
          </div>

          {assistant.messages.map(msg => (
            <div
              key={msg.id}
              className={`ai-chat-message ${msg.sender === 'user' ? 'ai-chat-message-user' : 'ai-chat-message-ai'}`}
            >
              <div className={`ai-message-bubble ${msg.sender === 'user' ? 'ai-message-bubble-user' : 'ai-message-bubble-ai'}`}>
                <div className="ai-message-content">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {msg.text}
                  </ReactMarkdown>
                </div>
                {/* Form-update badge — shown on AI messages that changed fields */}
                {msg.updatedFields && Object.keys(msg.updatedFields).length > 0 && (
                  <div className="ai-form-update-badge">
                    <span className="ai-form-update-icon">✏️</span>
                    <span>Form updated: {Object.keys(msg.updatedFields).map(f => FIELD_LABELS[f] ?? f).join(', ')}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
          {/* Sentinel div — scrolled into view after each new message */}
          <div ref={chatBottomRef} />
        </div>
      </div>

      <div className="ai-input-area">
        <div className="ai-input-wrapper">
          <input
            type="text"
            placeholder="Ask me anything about this complaint..."
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
          />
          <button className="ai-send-btn" onClick={handleSendMessage}>
            <Send size={16} />
          </button>
        </div>
        <p className="ai-disclaimer">AI responses may contain errors. Please verify information.</p>
      </div>
    </div>
  );
};
