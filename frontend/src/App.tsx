import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ComplaintForm } from './components/ComplaintForm';
import { AIAssistant } from './components/AIAssistant';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';

function App() {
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
      </Routes>
    </Router>
  );
}

export default App;
