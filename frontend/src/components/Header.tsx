import { Link, useLocation } from 'react-router-dom';
import { Database, Home, Inbox as InboxIcon, LogOut } from 'lucide-react';
import './Header.css';

export const Header = () => {
  const location = useLocation();
  const logout = () => {
    const token = localStorage.getItem('pharmacomply_token');
    if (token) {
      fetch('http://localhost:8000/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).finally(() => {
        localStorage.removeItem('pharmacomply_token');
        window.location.assign('/');
      });
    } else {
      window.location.assign('/');
    }
  };

  return (
    <header className="app-header">
      <div className="header-brand">
        <h1>QMS <span>Copilot</span></h1>
      </div>
      <nav className="header-nav">
        <Link 
          to="/" 
          className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}
        >
          <Home size={18} />
          New Complaint
        </Link>
        <Link 
          to="/dashboard" 
          className={`nav-link ${location.pathname === '/dashboard' ? 'active' : ''}`}
        >
          <Database size={18} />
          Dashboard
        </Link>
        <Link
          to="/inbox"
          className={`nav-link ${location.pathname === '/inbox' ? 'active' : ''}`}
        >
          <InboxIcon size={18} />
          Complaint Inbox
        </Link>
        <button type="button" className="nav-link" onClick={logout}>
          <LogOut size={18} />
          Logout
        </button>
      </nav>
    </header>
  );
};
