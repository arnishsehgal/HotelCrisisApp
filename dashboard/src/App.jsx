import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { AlertTriangle, Map, Users, Settings, Bell, Activity } from 'lucide-react';
import LiveMap from './components/LiveMap';
import './App.css';

const SOCKET_SERVER_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000';

function App() {
  const [incidents, setIncidents] = useState([]);
  const [socket, setSocket] = useState(null);
  const [selectedIncident, setSelectedIncident] = useState(null);
  
  useEffect(() => {
    const newSocket = io(SOCKET_SERVER_URL);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('Connected to backend:', newSocket.id);
    });

    newSocket.on('sync_emergencies', (activeEmergencies) => {
      console.log('Synced emergencies:', activeEmergencies);
      setIncidents(activeEmergencies);
    });

    newSocket.on('emergency_alert', (emergency) => {
      console.log('New emergency:', emergency);
      setIncidents((prev) => [...prev, emergency]);
    });

    newSocket.on('emergency_resolved', ({ id }) => {
      setIncidents((prev) => prev.filter((inc) => inc.id !== id));
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const handleResolve = async (id) => {
    try {
      await fetch(`${SOCKET_SERVER_URL}/api/incidents/${id}/resolve`, { method: 'POST' });
      setSelectedIncident(null);
    } catch (e) {
      console.error('Error resolving incident:', e);
    }
  };

  const handleAcknowledge = (id) => {
    // In a full implementation, this would update the backend status to 'ACKNOWLEDGED'
    setIncidents(prev => prev.map(inc => inc.id === id ? { ...inc, status: 'ACKNOWLEDGED' } : inc));
  };

  return (
    <div className="app-container">
      <nav className="sidebar glass-panel">
        <div className="logo">
          <AlertTriangle color="var(--danger-color)" size={32} />
          <h2>Command Center</h2>
        </div>
        <ul className="nav-links">
          <li className="active"><Map size={20} /> Live Map</li>
          <li><Activity size={20} /> Incidents</li>
          <li><Users size={20} /> Staff Directory</li>
          <li><Bell size={20} /> Broadcasts</li>
          <li><Settings size={20} /> Settings</li>
        </ul>
        <div className="user-profile">
          <div className="avatar">AD</div>
          <div className="info">
            <span className="name">Admin User</span>
            <span className="role">System Dispatcher</span>
          </div>
        </div>
      </nav>

      <main className="main-content">
        <header className="topbar glass-panel">
          <h1>Live Map Overview</h1>
          <div className="actions">
            <button className="btn btn-danger">
              <AlertTriangle size={18} /> Trigger Global Alarm
            </button>
          </div>
        </header>

        <div className="dashboard-grid">
          <div className="map-container glass-panel">
            <LiveMap incidents={incidents} />
          </div>
          
          <div className="incidents-sidebar glass-panel">
            <h3>Active Incidents ({incidents.length})</h3>
            <div className="incident-list">
              {incidents.map(inc => (
                <div key={inc.id} className="incident-card">
                  <div className={`severity-indicator ${inc.type?.toLowerCase() || 'general'}`}></div>
                  <div className="incident-details">
                    <h4>{inc.type || 'SOS'} at {inc.location}</h4>
                    <span className="time">{new Date(inc.timestamp).toLocaleTimeString() || 'Just now'}</span>
                  </div>
                  <button className="btn" onClick={() => setSelectedIncident(inc)}>
                    View
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {selectedIncident && (
          <div className="incident-modal-overlay" onClick={() => setSelectedIncident(null)}>
            <div className="incident-modal glass-panel" onClick={e => e.stopPropagation()}>
              <h2>Incident Management</h2>
              <div className="modal-content">
                <p><strong>Type:</strong> {selectedIncident.type}</p>
                <p><strong>Location:</strong> {selectedIncident.location}</p>
                <p><strong>Time:</strong> {new Date(selectedIncident.timestamp).toLocaleString()}</p>
                <p><strong>Device ID:</strong> {selectedIncident.deviceId}</p>
                <p><strong>Status:</strong> {selectedIncident.status || 'ACTIVE'}</p>
              </div>
              <div className="modal-actions">
                <button 
                  className="btn" 
                  onClick={() => handleAcknowledge(selectedIncident.id)}
                  disabled={selectedIncident.status === 'ACKNOWLEDGED'}
                >
                  Acknowledge
                </button>
                <button className="btn">Assign to Guard</button>
                <button className="btn btn-danger" onClick={() => alert('Escalating to 911!')}>Escalate (911)</button>
                <button className="btn btn-primary" onClick={() => handleResolve(selectedIncident.id)}>Resolve Incident</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
