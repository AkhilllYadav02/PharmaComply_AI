import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '../store/store';
import { updateField } from '../store/formSlice';
import { Calendar, Save, RotateCcw } from 'lucide-react';

export default function LeftPanel() {
  const form = useSelector((state: RootState) => state.form);
  const dispatch = useDispatch();

  const handleChange = (field: keyof typeof form, value: string) => {
    dispatch(updateField({ field, value }));
  };

  return (
    <div className="left-panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Log Customer Complaint</h2>
          <p className="panel-subtitle">API & FDF Quality Assurance Module</p>
        </div>
        <span className="badge warning">Pending Triage</span>
      </div>
      
      <div className="panel-content">
        <div className="form-section">
          <div className="form-section-title">1. ORIGIN & CUSTOMER DETAILS</div>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Complaint Source</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Awaiting AI extraction..." 
                value={form.complaintSource}
                onChange={(e) => handleChange('complaintSource', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Customer Name</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Awaiting AI extraction..." 
                value={form.customerName}
                onChange={(e) => handleChange('customerName', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">2. PRODUCT & BATCH IDENTIFICATION</div>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Product Name</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Awaiting AI extraction..." 
                value={form.productName}
                onChange={(e) => handleChange('productName', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Product Strength/Grade</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Awaiting AI extraction..." 
                value={form.productStrength}
                onChange={(e) => handleChange('productStrength', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Batch/Lot Number</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Awaiting AI extraction..." 
                value={form.batchNumber}
                onChange={(e) => handleChange('batchNumber', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Manufacturing Date</label>
              <div className="input-with-icon">
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Awaiting AI extraction..." 
                  value={form.manufacturingDate}
                  onChange={(e) => handleChange('manufacturingDate', e.target.value)}
                />
                <Calendar className="icon" size={16} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Expiry Date</label>
              <div className="input-with-icon">
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Awaiting AI extraction..." 
                  value={form.expiryDate}
                  onChange={(e) => handleChange('expiryDate', e.target.value)}
                />
                <Calendar className="icon" size={16} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Quantity Affected</label>
              <div className="input-with-icon">
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Awaiting AI extraction..." 
                  value={form.quantityAffected}
                  onChange={(e) => handleChange('quantityAffected', e.target.value)}
                />
                <span className="icon" style={{fontSize: '12px'}}>kg</span>
              </div>
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">3. COMPLAINT DETAILS</div>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Complaint Type</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Awaiting AI extraction..." 
                value={form.complaintType}
                onChange={(e) => handleChange('complaintType', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Complaint Date</label>
              <div className="input-with-icon">
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Awaiting AI extraction..." 
                  value={form.complaintDate}
                  onChange={(e) => handleChange('complaintDate', e.target.value)}
                />
                <Calendar className="icon" size={16} />
              </div>
            </div>
            <div className="form-group full-width">
              <label className="form-label">Detailed Complaint Description</label>
              <textarea 
                className="form-input form-textarea" 
                placeholder="Awaiting AI extraction..."
                value={form.description}
                onChange={(e) => handleChange('description', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">4. INITIAL ASSESSMENT & PRIORITY</div>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Initial Severity</label>
              <select 
                className="form-input"
                value={form.severity}
                onChange={(e) => handleChange('severity', e.target.value)}
              >
                <option value="" disabled>Awaiting AI extraction...</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Priority</label>
              <select 
                className="form-input"
                value={form.priority}
                onChange={(e) => handleChange('priority', e.target.value)}
              >
                <option value="" disabled>Awaiting AI extraction...</option>
                <option value="Routine">Routine</option>
                <option value="Urgent">Urgent</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="panel-header" style={{borderTop: '1px solid var(--border-color)', borderBottom: 'none'}}>
        <button className="btn btn-outline" onClick={() => dispatch({type: 'form/resetForm'})}>
          <RotateCcw size={16} /> Reset Form
        </button>
        <button className="btn btn-primary">
          <Save size={16} /> Save Complaint
        </button>
      </div>
    </div>
  );
}
