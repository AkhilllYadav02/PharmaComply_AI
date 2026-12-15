import { useState } from 'react';
import { Calendar, CheckCircle2, Edit3, AlertCircle, RotateCcw, Save } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '../store/store';
import { resetForm, updateField, type FormState } from '../store/formSlice';
import { resetAssistant } from '../store/assistantSlice';
import { apiFetch } from '../lib/api';
import './ComplaintForm.css';

const SEVERITY_OPTIONS = ['Critical', 'High', 'Medium', 'Low'];
const PRIORITY_OPTIONS = ['Immediate', 'Urgent', 'High', 'Normal', 'Low'];

export const ComplaintForm = () => {
  const form = useSelector((state: RootState) => state.form);
  const assistant = useSelector((state: RootState) => state.assistant);
  const dispatch = useDispatch();

  const [manualMode, setManualMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const isExtracting = assistant.uploadStatus === 'analyzing';
  const hasData = assistant.uploadStatus === 'complete';
  const hasAnyValue = Object.values(form).some((value) => Boolean(value && value.trim()));
  const isEditable = hasData || manualMode || hasAnyValue;
  const disabled = !isEditable || isExtracting;
  const placeholder = isExtracting
    ? 'Extracting details...'
    : isEditable
      ? 'Enter value...'
      : 'Awaiting AI extraction...';

  /** Returns 'cf-input-missing' class if the field was not found by the AI */
  const missingClass = (field: string) =>
    assistant.missingFields.includes(field) ? 'cf-input-missing' : '';

  const handleFieldChange = (field: keyof FormState, value: string) => {
    if (saveFeedback) setSaveFeedback(null);
    dispatch(updateField({ field, value }));
  };

  const handleReset = () => {
    dispatch(resetForm());
    dispatch(resetAssistant());
    setManualMode(false);
    setSaveFeedback(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveFeedback(null);
    try {
      const response = await apiFetch('/api/complaints', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      });
      if (response.ok) {
        dispatch(resetForm());
        dispatch(resetAssistant());
        setManualMode(false);
        setSaveFeedback({
          type: 'success',
          message: 'Complaint saved to the QMS log. View it anytime on the Dashboard.',
        });
      } else {
        const err = await response.json().catch(() => null);
        setSaveFeedback({
          type: 'error',
          message: err?.detail || 'Failed to save complaint. Please check required fields and try again.',
        });
      }
    } catch (error) {
      console.error('Error saving complaint:', error);
      setSaveFeedback({
        type: 'error',
        message: 'Network error while saving complaint. Verify the backend server is running.',
      });
    } finally {
      setSaving(false);
    }
  };

  const severityOptions = form.severity && !SEVERITY_OPTIONS.includes(form.severity)
    ? [form.severity, ...SEVERITY_OPTIONS]
    : SEVERITY_OPTIONS;

  const priorityOptions = form.priority && !PRIORITY_OPTIONS.includes(form.priority)
    ? [form.priority, ...PRIORITY_OPTIONS]
    : PRIORITY_OPTIONS;

  return (
    <div className="complaint-form-container">
      <div className="cf-header">
        <div>
          <div className="cf-eyebrow">API &amp; FDF QUALITY ASSURANCE</div>
          <h1 className="cf-title">Log customer complaint</h1>
          <p className="cf-subtitle">Review AI-extracted fields or unlock manual entry before saving.</p>
        </div>
        <div className="cf-header-right">
          {!isEditable && !isExtracting && (
            <button
              type="button"
              className="cf-manual-btn"
              onClick={() => setManualMode(true)}
            >
              <Edit3 size={14} />
              <span>Enter manually</span>
            </button>
          )}
          <span className={`cf-status-badge ${hasData ? 'is-ready' : isExtracting ? 'is-analyzing' : ''}`}>
            {isExtracting ? 'Extracting...' : hasData ? 'Ready for Review' : manualMode ? 'Manual Entry' : 'Pending Triage'}
          </span>
        </div>
      </div>

      <div className="cf-body">
        <section className="cf-section">
          <h2 className="cf-section-title">1. Origin &amp; customer details</h2>
          <div className="cf-grid">
            <div className="cf-form-group">
              <label htmlFor="cf-source">Complaint Source</label>
              <input
                id="cf-source"
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.complaintSource || ''}
                onChange={(e) => handleFieldChange('complaintSource', e.target.value)}
                className={missingClass('complaintSource')}
              />
            </div>
            <div className="cf-form-group">
              <label htmlFor="cf-customer">Customer Name</label>
              <input
                id="cf-customer"
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.customerName || ''}
                onChange={(e) => handleFieldChange('customerName', e.target.value)}
                className={missingClass('customerName')}
              />
            </div>
          </div>
        </section>

        <section className="cf-section">
          <h2 className="cf-section-title">2. Product &amp; batch identification</h2>
          <div className="cf-grid">
            <div className="cf-form-group">
              <label htmlFor="cf-product">Product Name</label>
              <input
                id="cf-product"
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.productName || ''}
                onChange={(e) => handleFieldChange('productName', e.target.value)}
                className={missingClass('productName')}
              />
            </div>
            <div className="cf-form-group">
              <label htmlFor="cf-strength">Product Strength / Grade</label>
              <input
                id="cf-strength"
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.productStrength || ''}
                onChange={(e) => handleFieldChange('productStrength', e.target.value)}
                className={missingClass('productStrength')}
              />
            </div>
            <div className="cf-form-group">
              <label htmlFor="cf-batch">Batch / Lot Number</label>
              <input
                id="cf-batch"
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.batchNumber || ''}
                onChange={(e) => handleFieldChange('batchNumber', e.target.value)}
                className={missingClass('batchNumber')}
              />
            </div>
            <div className="cf-form-group">
              <label htmlFor="cf-mfg-date">Manufacturing Date</label>
              <div className="cf-input-icon">
                <input
                  id="cf-mfg-date"
                  type="text"
                  placeholder={placeholder}
                  disabled={disabled}
                  value={form.manufacturingDate || ''}
                  onChange={(e) => handleFieldChange('manufacturingDate', e.target.value)}
                  className={missingClass('manufacturingDate')}
                />
                <Calendar size={15} className="icon" />
              </div>
            </div>
            <div className="cf-form-group">
              <label htmlFor="cf-exp-date">Expiry Date</label>
              <div className="cf-input-icon">
                <input
                  id="cf-exp-date"
                  type="text"
                  placeholder={placeholder}
                  disabled={disabled}
                  value={form.expiryDate || ''}
                  onChange={(e) => handleFieldChange('expiryDate', e.target.value)}
                  className={missingClass('expiryDate')}
                />
                <Calendar size={15} className="icon" />
              </div>
            </div>
            <div className="cf-form-group">
              <label htmlFor="cf-qty">Quantity Affected</label>
              <div className="cf-input-addon">
                <input
                  id="cf-qty"
                  type="text"
                  placeholder={placeholder}
                  disabled={disabled}
                  value={form.quantityAffected || ''}
                  onChange={(e) => handleFieldChange('quantityAffected', e.target.value)}
                  className={missingClass('quantityAffected')}
                />
                <span className="addon">units / kg</span>
              </div>
            </div>
          </div>
        </section>

        <section className="cf-section">
          <h2 className="cf-section-title">3. Complaint details</h2>
          <div className="cf-grid">
            <div className="cf-form-group">
              <label htmlFor="cf-type">Complaint Type</label>
              <input
                id="cf-type"
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.complaintType || ''}
                onChange={(e) => handleFieldChange('complaintType', e.target.value)}
                className={missingClass('complaintType')}
              />
            </div>
            <div className="cf-form-group">
              <label htmlFor="cf-date">Complaint Date</label>
              <div className="cf-input-icon">
                <input
                  id="cf-date"
                  type="text"
                  placeholder={placeholder}
                  disabled={disabled}
                  value={form.complaintDate || ''}
                  onChange={(e) => handleFieldChange('complaintDate', e.target.value)}
                  className={missingClass('complaintDate')}
                />
                <Calendar size={15} className="icon" />
              </div>
            </div>
          </div>
          <div className="cf-form-group mt-16">
            <label htmlFor="cf-desc">Detailed Complaint Description</label>
            <textarea
              id="cf-desc"
              placeholder={placeholder}
              rows={3}
              disabled={disabled}
              value={form.description || ''}
              onChange={(e) => handleFieldChange('description', e.target.value)}
              className={missingClass('description')}
            />
          </div>
        </section>

        <section className="cf-section">
          <h2 className="cf-section-title">4. Initial assessment &amp; priority</h2>
          <div className="cf-grid">
            <div className="cf-form-group">
              <label htmlFor="cf-severity">Initial Severity</label>
              <select
                id="cf-severity"
                disabled={disabled}
                value={form.severity || ''}
                onChange={(e) => handleFieldChange('severity', e.target.value)}
                className={missingClass('severity')}
              >
                <option value="">{placeholder}</option>
                {severityOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="cf-form-group">
              <label htmlFor="cf-priority">Priority</label>
              <select
                id="cf-priority"
                disabled={disabled}
                value={form.priority || ''}
                onChange={(e) => handleFieldChange('priority', e.target.value)}
                className={missingClass('priority')}
              >
                <option value="">{placeholder}</option>
                {priorityOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      </div>

      {saveFeedback && (
        <div className={`cf-feedback cf-feedback--${saveFeedback.type}`} role="status">
          {saveFeedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{saveFeedback.message}</span>
        </div>
      )}

      <div className="cf-actions">
        <button type="button" className="cf-btn cf-btn-outline" onClick={handleReset}>
          <RotateCcw size={15} /> Reset Form
        </button>
        <button
          type="button"
          className="cf-btn cf-btn-primary"
          disabled={disabled || saving}
          onClick={handleSave}
        >
          <Save size={15} /> {saving ? 'Saving...' : 'Save Complaint'}
        </button>
      </div>
    </div>
  );
};
