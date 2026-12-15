import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Database,
  Package,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import './Dashboard.css';

interface Complaint {
  id: number;
  complaintSource: string;
  customerName: string;
  productName: string;
  productStrength?: string;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  quantityAffected?: string;
  complaintType?: string;
  complaintDate: string;
  description?: string;
  severity: string;
  priority: string;
}

export const Dashboard = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [selected, setSelected] = useState<Complaint | null>(null);

  useEffect(() => {
    fetchComplaints();
  }, []);

  const fetchComplaints = async () => {
    setRefreshing(true);
    setError('');
    try {
      const res = await apiFetch('/api/complaints');
      if (!res.ok) {
        throw new Error('Unable to load saved complaints');
      }
      const data = await res.json();
      setComplaints(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load saved complaints');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const getSeverityClass = (severity: string) => {
    if (!severity) return 'badge-unknown';
    const s = severity.toLowerCase();
    if (s.includes('critical')) return 'badge-critical';
    if (s.includes('high')) return 'badge-high';
    if (s.includes('medium')) return 'badge-medium';
    return 'badge-low';
  };

  const getPriorityClass = (priority: string) => {
    if (!priority) return 'priority-default';
    const p = priority.toLowerCase();
    if (p.includes('immediate') || p.includes('urgent') || p.includes('high')) return 'priority-high';
    if (p.includes('normal') || p.includes('medium')) return 'priority-medium';
    return 'priority-default';
  };

  const stats = useMemo(() => {
    const criticalOrHigh = complaints.filter((c) => {
      const s = (c.severity || '').toLowerCase();
      return s.includes('critical') || s.includes('high');
    }).length;
    const immediatePriority = complaints.filter((c) =>
      (c.priority || '').toLowerCase().includes('immediate') ||
      (c.priority || '').toLowerCase().includes('urgent')
    ).length;
    const uniqueProducts = new Set(complaints.map((c) => c.productName).filter(Boolean)).size;
    return {
      total: complaints.length,
      criticalOrHigh,
      immediatePriority,
      uniqueProducts,
    };
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      const matchesSearch = `${c.id} ${c.customerName} ${c.productName} ${c.batchNumber || ''} ${c.complaintSource}`
        .toLowerCase()
        .includes(search.toLowerCase());
      if (!matchesSearch) return false;
      if (severityFilter === 'All') return true;
      return (c.severity || '').toLowerCase().includes(severityFilter.toLowerCase());
    });
  }, [complaints, search, severityFilter]);

  const severityFilters = ['All', 'Critical', 'High', 'Medium', 'Low'];

  return (
    <main className="dashboard-container">
      <header className="dashboard-header">
        <div>
          <div className="dashboard-eyebrow">
            <span className="live-dot" /> QUALITY RECORD LOG
          </div>
          <h1>Saved complaints</h1>
          <p className="dashboard-subtitle">
            Review recorded pharmaceutical complaints, inspect batch metadata, and monitor severity distribution.
          </p>
        </div>
        <button
          type="button"
          className="dash-refresh-btn"
          onClick={fetchComplaints}
          disabled={refreshing}
        >
          <RefreshCw size={15} className={refreshing ? 'is-spinning' : ''} />
          <span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
        </button>
      </header>

      <section className="dashboard-stats" aria-label="Complaint summary">
        <div className="dash-stat-card">
          <div className="dash-stat-icon dash-stat-icon--primary">
            <ClipboardList size={18} />
          </div>
          <div>
            <span className="dash-stat-label">Total complaints</span>
            <strong className="dash-stat-value">{stats.total}</strong>
          </div>
        </div>
        <div className="dash-stat-card">
          <div className="dash-stat-icon dash-stat-icon--danger">
            <AlertTriangle size={18} />
          </div>
          <div>
            <span className="dash-stat-label">Critical &amp; High severity</span>
            <strong className="dash-stat-value">{stats.criticalOrHigh}</strong>
          </div>
        </div>
        <div className="dash-stat-card">
          <div className="dash-stat-icon dash-stat-icon--amber">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <span className="dash-stat-label">Urgent / Immediate</span>
            <strong className="dash-stat-value">{stats.immediatePriority}</strong>
          </div>
        </div>
        <div className="dash-stat-card">
          <div className="dash-stat-icon dash-stat-icon--slate">
            <Package size={18} />
          </div>
          <div>
            <span className="dash-stat-label">Products affected</span>
            <strong className="dash-stat-value">{stats.uniqueProducts}</strong>
          </div>
        </div>
      </section>

      {error && (
        <p className="dashboard-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="dashboard-loading">
          <span className="loading-spinner" />
          <span>Loading saved complaints...</span>
        </div>
      ) : (
        <div className={`dashboard-workspace ${selected ? 'has-detail' : ''}`}>
          <section className="dashboard-card">
            <div className="dashboard-toolbar">
              <div className="dashboard-filter-pills" role="tablist" aria-label="Filter by severity">
                {severityFilters.map((level) => (
                  <button
                    key={level}
                    type="button"
                    role="tab"
                    aria-selected={severityFilter === level}
                    className={`dash-filter-pill ${severityFilter === level ? 'active' : ''}`}
                    onClick={() => setSeverityFilter(level)}
                  >
                    {level}
                  </button>
                ))}
              </div>
              <label className="dashboard-search">
                <Search size={15} />
                <input
                  type="search"
                  placeholder="Search customer, product, batch..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>

            {filteredComplaints.length === 0 ? (
              <div className="dashboard-empty">
                <span className="empty-icon">
                  <Database size={22} />
                </span>
                <strong>{complaints.length ? 'No matching complaints' : 'No complaints recorded yet'}</strong>
                <span>
                  {complaints.length
                    ? 'Adjust your severity filter or search query to see other records.'
                    : 'Extract and save a complaint from the New complaint tab to see it logged here.'}
                </span>
              </div>
            ) : (
              <div className="table-container">
                <table className="complaints-table">
                  <thead>
                    <tr>
                      <th>Case ID</th>
                      <th>Source</th>
                      <th>Customer</th>
                      <th>Product</th>
                      <th>Batch</th>
                      <th>Date</th>
                      <th>Severity</th>
                      <th>Priority</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredComplaints.map((c) => (
                      <tr
                        key={c.id}
                        className={selected?.id === c.id ? 'selected-row' : ''}
                        onClick={() => setSelected(c)}
                      >
                        <td className="case-id-cell">#{c.id}</td>
                        <td>{c.complaintSource || '-'}</td>
                        <td className="primary-cell">{c.customerName || '-'}</td>
                        <td className="primary-cell">
                          {c.productName || '-'}
                          {c.productStrength ? <span className="sub-meta"> · {c.productStrength}</span> : null}
                        </td>
                        <td className="mono-cell">{c.batchNumber || '-'}</td>
                        <td>{c.complaintDate || '-'}</td>
                        <td>
                          <span className={`status-badge ${getSeverityClass(c.severity)}`}>
                            {c.severity || 'Unassigned'}
                          </span>
                        </td>
                        <td>
                          <span className={`priority-badge ${getPriorityClass(c.priority)}`}>
                            {c.priority || 'Unassigned'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {selected && (
            <aside className="dashboard-detail-panel" aria-label="Complaint details">
              <div className="detail-panel-header">
                <div>
                  <span className="detail-panel-eyebrow">CASE #{selected.id}</span>
                  <h2>{selected.productName || 'Complaint Record'}</h2>
                </div>
                <button
                  type="button"
                  className="detail-close-btn"
                  onClick={() => setSelected(null)}
                  aria-label="Close complaint details"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="detail-badges">
                <span className={`status-badge ${getSeverityClass(selected.severity)}`}>
                  Severity: {selected.severity || 'Unassigned'}
                </span>
                <span className={`priority-badge ${getPriorityClass(selected.priority)}`}>
                  Priority: {selected.priority || 'Unassigned'}
                </span>
              </div>

              <dl className="detail-meta-grid">
                <div>
                  <dt>Customer</dt>
                  <dd>{selected.customerName || '-'}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>{selected.complaintSource || '-'}</dd>
                </div>
                <div>
                  <dt>Strength / Grade</dt>
                  <dd>{selected.productStrength || '-'}</dd>
                </div>
                <div>
                  <dt>Batch / Lot</dt>
                  <dd>{selected.batchNumber || '-'}</dd>
                </div>
                <div>
                  <dt>Complaint Type</dt>
                  <dd>{selected.complaintType || '-'}</dd>
                </div>
                <div>
                  <dt>Quantity Affected</dt>
                  <dd>{selected.quantityAffected || '-'}</dd>
                </div>
                <div>
                  <dt>Complaint Date</dt>
                  <dd className="inline-date">
                    <Calendar size={13} /> {selected.complaintDate || '-'}
                  </dd>
                </div>
                <div>
                  <dt>Mfg / Expiry</dt>
                  <dd>
                    {selected.manufacturingDate || '-'} → {selected.expiryDate || '-'}
                  </dd>
                </div>
              </dl>

              <div className="detail-description-box">
                <h3>Complaint Description</h3>
                <p>{selected.description || 'No description recorded.'}</p>
              </div>
            </aside>
          )}
        </div>
      )}
    </main>
  );
};
