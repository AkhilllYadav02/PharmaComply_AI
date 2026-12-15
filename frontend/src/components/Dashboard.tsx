import { useEffect, useState } from 'react';
import './Dashboard.css';

interface Complaint {
  id: number;
  complaintSource: string;
  customerName: string;
  productName: string;
  complaintDate: string;
  severity: string;
  priority: string;
}

export const Dashboard = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchComplaints();
  }, []);

  const fetchComplaints = async () => {
    try {
      const token = localStorage.getItem('pharmacomply_token');
      const res = await fetch('http://localhost:8000/api/complaints', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setComplaints(data);
      }
    } catch (error) {
      console.error('Failed to fetch complaints:', error);
    } finally {
      setLoading(false);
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

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h2>Saved Complaints</h2>
        <p>Overview of all complaints recorded in the system.</p>
      </div>

      {loading ? (
        <div className="dashboard-loading">Loading complaints...</div>
      ) : complaints.length === 0 ? (
        <div className="dashboard-empty">No complaints found. Save a new complaint to see it here.</div>
      ) : (
        <div className="table-container">
          <table className="complaints-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Source</th>
                <th>Customer Name</th>
                <th>Product Name</th>
                <th>Date</th>
                <th>Severity</th>
                <th>Priority</th>
              </tr>
            </thead>
            <tbody>
              {complaints.map((c) => (
                <tr key={c.id}>
                  <td>#{c.id}</td>
                  <td>{c.complaintSource || '-'}</td>
                  <td>{c.customerName || '-'}</td>
                  <td>{c.productName || '-'}</td>
                  <td>{c.complaintDate || '-'}</td>
                  <td>
                    <span className={`status-badge ${getSeverityClass(c.severity)}`}>
                      {c.severity || 'Unassigned'}
                    </span>
                  </td>
                  <td>
                    <span className="priority-badge">
                      {c.priority || 'Unassigned'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
