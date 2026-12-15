import { Link, useLocation } from 'react-router-dom';
import { Activity, Database, Home, Inbox as InboxIcon, LogOut } from 'lucide-react';
import { apiFetch, clearSessionAndRedirect, TOKEN_STORAGE_KEY } from '../lib/api';
import './Header.css';

export const Header = () => {
  const location = useLocation();
  const logout = () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      apiFetch('/api/auth/logout', {
        method: 'POST',
      }).finally(() => {
        clearSessionAndRedirect();
      });
    } else {
      window.location.assign('/');
    }
  };

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="header-brand">
          <Link to="/" className="brand-link">
            <span className="brand-mark"><Activity size={19} /></span>
            <span className="brand-text">
              <span className="brand-name">PharmaComply <small>AI</small></span>
              <span className="brand-sub">Quality &amp; Complaint Operations</span>
            </span>
          </Link>
        </div>
        <nav className="header-nav">
          <Link 
            to="/" 
            className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}
          >
            <Home size={17} />
            <span>New complaint</span>
          </Link>
          <Link 
            to="/dashboard" 
            className={`nav-link ${location.pathname === '/dashboard' ? 'active' : ''}`}
          >
            <Database size={17} />
            <span>Dashboard</span>
          </Link>
          <Link
            to="/inbox"
            className={`nav-link ${location.pathname === '/inbox' ? 'active' : ''}`}
          >
            <InboxIcon size={17} />
            <span>Inbox</span>
          </Link>
          <button type="button" className="nav-link logout-link" onClick={logout} aria-label="Log out">
            <LogOut size={17} />
            <span>Log out</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
