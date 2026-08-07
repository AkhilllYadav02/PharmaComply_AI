import { Link, useLocation } from 'react-router-dom';
import { Database, Home } from 'lucide-react';
import './Header.css';

export const Header = () => {
  const location = useLocation();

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
      </nav>
    </header>
  );
};
