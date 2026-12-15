import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ComplaintForm } from './components/ComplaintForm';
import { AIAssistant } from './components/AIAssistant';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';
import { Login } from './components/Login';
import { Inbox } from './components/Inbox';

function App() {
  const isAuthenticated = Boolean(localStorage.getItem('pharmacomply_token'));
  if (!isAuthenticated) {
    return (
      <Router>
        <Routes>
          <Route path="*" element={<Login />} />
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
