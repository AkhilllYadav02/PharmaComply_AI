import { useState } from 'react';
import { Activity, ArrowRight, Lock, Mail, ShieldCheck } from 'lucide-react';
import { apiFetch, TOKEN_STORAGE_KEY } from '../lib/api';
import './Login.css';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  return (
    <main className="login-shell">
      <div className="login-container">
        <div className="login-brand-bar">
          <span className="login-brand-mark">
            <Activity size={20} />
          </span>
          <div>
            <span className="login-brand-name">
              PharmaComply <small>AI</small>
            </span>
            <p className="login-brand-tagline">Pharmaceutical Quality &amp; Complaint Management</p>
          </div>
        </div>

        <form
          className="login-card"
          onSubmit={async (event) => {
            event.preventDefault();
            setLoading(true);
            setError('');
            try {
              const response = await apiFetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
              });
              const data = await response.json();
              if (!response.ok) {
                throw new Error(data.detail || 'Login failed');
              }
              localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token);
              window.location.assign('/');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Login failed');
            } finally {
              setLoading(false);
            }
          }}
        >
          <div className="login-card-header">
            <p className="login-eyebrow">AUTHORIZED WORKSPACE</p>
            <h1>Sign in to your account</h1>
            <p className="login-subtitle">Access intake workflows, AI triage, and the QMS complaint log.</p>
          </div>

          <div className="login-fields">
            <label className="login-field">
              <span>Work email</span>
              <div className="login-input-wrap">
                <Mail size={16} className="login-input-icon" />
                <input
                  type="email"
                  placeholder="qa.reviewer@company.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </label>

            <label className="login-field">
              <span>Password</span>
              <div className="login-input-wrap">
                <Lock size={16} className="login-input-icon" />
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>
            </label>
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="login-submit" disabled={loading}>
            <span>{loading ? 'Signing in...' : 'Sign in'}</span>
            {!loading && <ArrowRight size={16} />}
          </button>

          <div className="login-footer-note">
            <ShieldCheck size={15} />
            <span>AI outputs are draft aids; qualified personnel approve all quality &amp; safety decisions.</span>
          </div>
        </form>
      </div>
    </main>
  );
};
