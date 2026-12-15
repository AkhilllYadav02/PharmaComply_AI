import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ComplaintForm } from './components/ComplaintForm';
import { AIAssistant } from './components/AIAssistant';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { Login } from './components/Login';
import { Inbox } from './components/Inbox';
import { Landing } from './components/Landing';
import { TOKEN_STORAGE_KEY } from './lib/api';

function App() {
  const isAuthenticated = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
  if (!isAuthenticated) {
    return (
      <Router>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Landing />} />
        </Routes>
      </Router>
    );
  }
  return (
    <Router>
      <Header />
      <Routes>
        <Route 
          path="/" 
          element={
            <Layout 
              leftColumn={<ComplaintForm />} 
              rightColumn={<AIAssistant />} 
            />
          } 
        />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/inbox" element={<Inbox />} />
      </Routes>
    </Router>
  );
}

export default App;
