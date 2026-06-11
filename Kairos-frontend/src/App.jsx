import { useState } from 'react';
import Sidebar from './components/Sidebar';
import './App.css';
import Sections from './pages/Sections';
import Faculty from './pages/Faculty';
import Subjects from './pages/Subjects';
import Rooms from './pages/Rooms'; // Import our new Rooms component layout
import { DataProvider } from './DataContext'; 

export default function App() {
  const [activeView, setActiveView] = useState('Rooms'); // Set default to Rooms for execution evaluation

  const renderCurrentView = () => {
    switch (activeView) {
      case 'Dashboard':
        return (
          <div>
            <h1 className="view-title">Pipeline Optimizer</h1>
            <p className="view-subtitle">Execute optimization workflows and monitor scheduling phases.</p>
          </div>
        );
      case 'Sections':
        return (
          <div>
            <Sections />
          </div>
        );
      case 'Subjects':
        return (
          <div>
            <Subjects />
          </div>
        );
      case 'Faculty':
        return (
          <div style={{ width: '100%' }}>
            <Faculty />
          </div>
        );
      case 'Rooms':
        return (
          <div style={{ width: '100%' }}>
            <Rooms />
          </div>
        );
      case 'Preferences':
        return (
          <div>
            <h1 className="view-title">User Preferences</h1>
            <p className="view-subtitle">Analyze schedule metric distributions and tracking parameters.</p>
          </div>
        );
      default:
        return <div>View not found.</div>;
    }
  };

  return (
    <DataProvider>
      <div className="app-container">
        <Sidebar activeView={activeView} setActiveView={setActiveView} />

        <main className="content-window">
          <header className="view-header">
            {renderCurrentView()}
          </header>
        </main>
      </div>
    </DataProvider>
  );
}