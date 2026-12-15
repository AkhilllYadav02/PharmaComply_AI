
import { RotateCcw, Save } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '../store/store';
import { resetForm } from '../store/formSlice';
import './ComplaintForm.css';

export const ComplaintForm = () => {
  const form = useSelector((state: RootState) => state.form);
  const assistant = useSelector((state: RootState) => state.assistant);
  const dispatch = useDispatch();

  const isExtracting = assistant.uploadStatus === 'analyzing';
  const hasData = assistant.uploadStatus === 'complete';
  const disabled = !hasData;
  const placeholder = isExtracting ? 'Extracting details...' : 'Awaiting AI extraction...';

  /** Returns 'cf-input-missing' class if the field was not found by the AI */
  const missingClass = (field: string) =>
    assistant.missingFields.includes(field) ? 'cf-input-missing' : '';

  const handleReset = () => {
    dispatch(resetForm());
  };

  const handleSave = async () => {
    try {
      const token = localStorage.getItem('pharmacomply_token');
      const response = await fetch('http://localhost:8000/api/complaints', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(form)
      });
      if (response.ok) {
        alert('Complaint saved successfully!');
        dispatch(resetForm());
      } else {
        alert('Failed to save complaint.');
      }
    } catch (error) {
      console.error('Error saving complaint:', error);
      alert('An error occurred while saving the complaint.');
    }
  };

  return (
    <div className="complaint-form-container">
      <div className="cf-header">
        <div>
          <h1 className="cf-title">Log Customer Complaint</h1>
          <p className="cf-subtitle">API &amp; FDF Quality Assurance Module</p>
        </div>
        <button className="cf-status-badge">Pending Triage</button>
      </div>

      <div className="cf-section">
        <h2 className="cf-section-title">1. ORIGIN &amp; CUSTOMER DETAILS</h2>
        <div className="cf-grid">
          <div className="cf-form-group">
            <label>Complaint Source</label>
            <input
              type="text"
              placeholder={placeholder}
              disabled={disabled}
              value={form.complaintSource || ''}
              readOnly
              className={missingClass('complaintSource')}
            />
          </div>
          <div className="cf-form-group">
            <label>Customer Name</label>
            <input
              type="text"
              placeholder={placeholder}
              disabled={disabled}
              value={form.customerName || ''}
              readOnly
              className={missingClass('customerName')}
            />
          </div>
        </div>
      </div>

      <div className="cf-section">
        <h2 className="cf-section-title">2. PRODUCT &amp; BATCH IDENTIFICATION</h2>
        <div className="cf-grid">
          <div className="cf-form-group">
            <label>Product Name</label>
            <input
              type="text"
              placeholder={placeholder}
              disabled={disabled}
              value={form.productName || ''}
              readOnly
              className={missingClass('productName')}
            />
          </div>
          <div className="cf-form-group">
            <label>Product Strength/Grade</label>
            <input
              type="text"
              placeholder={placeholder}
              disabled={disabled}
              value={form.productStrength || ''}
              readOnly
              className={missingClass('productStrength')}
            />
          </div>
          <div className="cf-form-group">
            <label>Batch/Lot Number</label>
            <input
              type="text"
              placeholder={placeholder}
              disabled={disabled}
              value={form.batchNumber || ''}
              readOnly
              className={missingClass('batchNumber')}
            />
          </div>
          <div className="cf-form-group">
            <label>Manufacturing Date</label>
            <div className="cf-input-icon">
              <input
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.manufacturingDate || ''}
                readOnly
                className={missingClass('manufacturingDate')}
              />
              <span className="icon">📅</span>
            </div>
          </div>
          <div className="cf-form-group">
            <label>Expiry Date</label>
            <div className="cf-input-icon">
              <input
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.expiryDate || ''}
                readOnly
                className={missingClass('expiryDate')}
              />
              <span className="icon">📅</span>
            </div>
          </div>
          <div className="cf-form-group">
            <label>Quantity Affected</label>
            <div className="cf-input-addon">
              <input
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.quantityAffected || ''}
                readOnly
                className={missingClass('quantityAffected')}
              />
              <span className="addon">kg</span>
            </div>
          </div>
        </div>
      </div>

      <div className="cf-section">
        <h2 className="cf-section-title">3. COMPLAINT DETAILS</h2>
        <div className="cf-grid">
          <div className="cf-form-group">
            <label>Complaint Type</label>
            <input
              type="text"
              placeholder={placeholder}
              disabled={disabled}
              value={form.complaintType || ''}
              readOnly
              className={missingClass('complaintType')}
            />
          </div>
          <div className="cf-form-group">
            <label>Complaint Date</label>
            <div className="cf-input-icon">
              <input
                type="text"
                placeholder={placeholder}
                disabled={disabled}
                value={form.complaintDate || ''}
                readOnly
                className={missingClass('complaintDate')}
              />
              <span className="icon">📅</span>
            </div>
          </div>
        </div>
        <div className="cf-form-group mt-16">
          <label>Detailed Complaint Description</label>
          <textarea
            placeholder={placeholder}
            rows={3}
            disabled={disabled}
            value={form.description || ''}
            readOnly
            className={missingClass('description')}
          />
        </div>
      </div>

      <div className="cf-section">
        <h2 className="cf-section-title">4. INITIAL ASSESSMENT &amp; PRIORITY</h2>
        <div className="cf-grid">
          <div className="cf-form-group">
            <label>Initial Severity</label>
            <select
              disabled={disabled}
              value={form.severity || ''}
              onChange={() => { }}
              className={missingClass('severity')}
            >
              <option value="">{placeholder}</option>
              {form.severity && <option value={form.severity}>{form.severity}</option>}
            </select>
          </div>
          <div className="cf-form-group">
            <label>Priority</label>
            <select
              disabled={disabled}
              value={form.priority || ''}
              onChange={() => { }}
              className={missingClass('priority')}
            >
              <option value="">{placeholder}</option>
              {form.priority && <option value={form.priority}>{form.priority}</option>}
            </select>
          </div>
        </div>
      </div>

      <div className="cf-actions">
        <button className="cf-btn cf-btn-outline" onClick={handleReset}>
          <RotateCcw size={16} /> Reset Form
        </button>
        <button className="cf-btn cf-btn-primary" disabled={disabled} onClick={handleSave}>
          <Save size={16} /> Save Complaint
        </button>
      </div>
    </div>
  );
};
