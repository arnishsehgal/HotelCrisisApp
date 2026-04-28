import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const CRISIS_TYPES = [
  { value: 'GENERAL_SOS', label: '🆘 General SOS', color: '#f56565' },
  { value: 'MEDICAL_EMERGENCY', label: '🏥 Medical Emergency', color: '#fc8181' },
  { value: 'FIRE_ALARM', label: '🔥 Fire Alarm', color: '#ed8936' },
  { value: 'ACTIVE_SHOOTER', label: '⚠️ Active Shooter', color: '#e53e3e' },
  { value: 'EVACUATION', label: '🚪 Evacuation', color: '#ecc94b' },
  { value: 'SECURITY_BREACH', label: '🔓 Security Breach', color: '#9f7aea' },
];

const inputStyle = {
  width: '100%',
  background: '#0d1117',
  border: '1px solid #2d3748',
  borderRadius: '8px',
  color: '#e2e8f0',
  padding: '10px 12px',
  fontSize: '14px',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.2s',
};

function App() {
  const [incidents, setIncidents] = useState([]);
  const [connected, setConnected] = useState(false);
  const [form, setForm] = useState({ deviceId: '', type: 'GENERAL_SOS', location: '' });
  const [sending, setSending] = useState(false);
  const [flash, setFlash] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = io('http://localhost:3000');
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('sync_emergencies', (data) => setIncidents(data));

    socket.on('emergency_alert', (newIncident) => {
      setIncidents((prev) => [newIncident, ...prev]);
      // Flash screen red on new alert
      setFlash(true);
      setTimeout(() => setFlash(false), 800);
    });

    socket.on('emergency_resolved', ({ id }) => {
      setIncidents((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status: 'RESOLVED' } : i))
      );
    });

    return () => socket.disconnect();
  }, []);

  const handleResolve = async (id) => {
    try {
      await fetch(`http://localhost:3000/api/incidents/${id}/resolve`, { method: 'POST' });
    } catch (e) {
      console.error('Failed to resolve incident', e);
    }
  };

  const handleSendSOS = () => {
    if (!form.deviceId.trim() || !form.location.trim()) return;
    setSending(true);
    socketRef.current.emit('trigger_sos', {
      deviceId: form.deviceId.trim(),
      type: form.type,
      location: form.location.trim(),
    });
    setTimeout(() => {
      setSending(false);
      setForm({ deviceId: '', type: 'GENERAL_SOS', location: '' });
    }, 600);
  };

  const activeCount = incidents.filter((i) => i.status !== 'RESOLVED').length;

  return (
    <div style={{
      display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      transition: 'background 0.3s',
      background: flash ? 'rgba(245,101,101,0.08)' : 'transparent'
    }}>

      {/* ── LEFT SIDEBAR ── */}
      <aside style={{
        width: '400px', minWidth: '400px', background: '#13161e',
        borderRight: '1px solid #1e2433', display: 'flex', flexDirection: 'column', zIndex: 10
      }}>

        {/* Header */}
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #1e2433' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '10px', height: '10px', borderRadius: '50%',
                background: connected ? '#48bb78' : '#f56565',
                boxShadow: connected ? '0 0 8px #48bb78' : '0 0 8px #f56565',
                animation: connected ? 'pulse 2s infinite' : 'none'
              }} />
              <h1 style={{ margin: 0, color: '#f56565', fontSize: '20px', fontWeight: '800', letterSpacing: '1.5px' }}>
                COMMAND CENTER
              </h1>
            </div>
            <span style={{
              background: activeCount > 0 ? '#742a2a' : '#1a2035',
              color: activeCount > 0 ? '#fc8181' : '#4a5568',
              fontSize: '12px', fontWeight: '700', padding: '4px 10px',
              borderRadius: '20px', border: `1px solid ${activeCount > 0 ? '#f56565' : '#2d3748'}`
            }}>
              {activeCount} ACTIVE
            </span>
          </div>
        </div>

        {/* ── SEND SOS FORM ── */}
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #1e2433', background: '#0d1117' }}>
          <p style={{ margin: '0 0 14px', color: '#f6ad55', fontSize: '12px', fontWeight: '700', letterSpacing: '1px', textTransform: 'uppercase' }}>
            📡 Send SOS Alert
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              id="deviceId"
              placeholder="Device ID  (e.g. ROOM-301)"
              value={form.deviceId}
              onChange={(e) => setForm({ ...form, deviceId: e.target.value })}
              style={inputStyle}
            />

            <select
              id="crisisType"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              style={{ ...inputStyle, cursor: 'pointer' }}
            >
              {CRISIS_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>

            <input
              id="location"
              placeholder="Location  (e.g. Floor 3 - Room 301)"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              style={inputStyle}
              onKeyDown={(e) => e.key === 'Enter' && handleSendSOS()}
            />

            <button
              id="sendSosBtn"
              onClick={handleSendSOS}
              disabled={sending || !form.deviceId.trim() || !form.location.trim() || !connected}
              style={{
                background: sending ? '#742a2a' : 'linear-gradient(135deg, #c53030, #e53e3e)',
                color: '#fff', border: 'none', padding: '12px',
                borderRadius: '8px', cursor: 'pointer', fontWeight: '800',
                fontSize: '13px', letterSpacing: '1px', textTransform: 'uppercase',
                transition: 'all 0.2s', opacity: (!form.deviceId.trim() || !form.location.trim() || !connected) ? 0.5 : 1,
                boxShadow: '0 4px 15px rgba(229,62,62,0.3)'
              }}
            >
              {sending ? '⏳ Sending...' : '🚨 TRIGGER SOS'}
            </button>

            {!connected && (
              <p style={{ margin: 0, color: '#f56565', fontSize: '11px', textAlign: 'center' }}>
                ⚠️ Not connected to backend (port 3000)
              </p>
            )}
          </div>
        </div>

        {/* ── INCIDENT LIST ── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
          <p style={{ margin: '0 0 14px', color: '#4a5568', fontSize: '11px', fontWeight: '700', letterSpacing: '1px', textTransform: 'uppercase' }}>
            Incidents
          </p>

          {incidents.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#4a5568', marginTop: '40px' }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                style={{ marginBottom: '12px', opacity: 0.4 }}>
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <p style={{ margin: '0 0 4px', fontSize: '14px' }}>No active incidents.</p>
              <p style={{ margin: 0, fontSize: '12px', opacity: 0.6 }}>All sectors secure.</p>
            </div>
          ) : (
            incidents.map((inc) => {
              const isResolved = inc.status === 'RESOLVED';
              const crisisColor = CRISIS_TYPES.find(t => t.value === inc.type)?.color || '#f56565';
              return (
                <div key={inc.id} style={{
                  background: isResolved ? '#1a1d24' : `linear-gradient(145deg, #1a0a0a, #2d1010)`,
                  border: isResolved ? '1px solid #2d3748' : `1px solid ${crisisColor}55`,
                  borderLeft: isResolved ? '3px solid #2d3748' : `3px solid ${crisisColor}`,
                  borderRadius: '10px', padding: '14px 16px',
                  marginBottom: '12px',
                  boxShadow: isResolved ? 'none' : `0 4px 20px ${crisisColor}22`,
                  transition: 'all 0.3s ease',
                  opacity: isResolved ? 0.6 : 1,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', alignItems: 'center' }}>
                    <strong style={{ fontSize: '13px', color: isResolved ? '#718096' : crisisColor, letterSpacing: '0.5px' }}>
                      {CRISIS_TYPES.find(t => t.value === inc.type)?.label || inc.type}
                    </strong>
                    <span style={{ fontSize: '11px', color: '#718096', background: 'rgba(0,0,0,0.3)', padding: '3px 8px', borderRadius: '4px' }}>
                      {new Date(inc.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', color: '#a0aec0', display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '12px' }}>
                    <div><span style={{ opacity: 0.6, marginRight: '6px' }}>📱</span><span style={{ fontFamily: 'monospace', fontSize: '12px' }}>{inc.deviceId}</span></div>
                    <div><span style={{ opacity: 0.6, marginRight: '6px' }}>📍</span><span style={{ color: '#e2e8f0', fontWeight: '600' }}>{inc.location}</span></div>
                  </div>

                  {isResolved ? (
                    <div style={{ textAlign: 'center', color: '#48bb78', fontSize: '12px', fontWeight: '700', letterSpacing: '0.5px' }}>
                      ✅ RESOLVED
                    </div>
                  ) : (
                    <button
                      onClick={() => handleResolve(inc.id)}
                      style={{
                        background: 'transparent', color: '#48bb78',
                        border: '1px solid #48bb78', padding: '8px 0',
                        borderRadius: '6px', cursor: 'pointer', fontWeight: '700',
                        width: '100%', fontSize: '12px', letterSpacing: '0.5px',
                        textTransform: 'uppercase', transition: 'all 0.2s',
                      }}
                      onMouseOver={e => { e.target.style.background = '#48bb7822'; }}
                      onMouseOut={e => { e.target.style.background = 'transparent'; }}
                    >
                      ✓ Mark as Resolved
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* ── MAIN MAP AREA ── */}
      <main style={{ flex: 1, background: '#0a0c10', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.3,
          background: 'repeating-linear-gradient(0deg, transparent, transparent 50px, #1a1d24 50px, #1a1d24 51px), repeating-linear-gradient(90deg, transparent, transparent 50px, #1a1d24 50px, #1a1d24 51px)'
        }} />

        <div style={{
          zIndex: 5, textAlign: 'center', padding: '40px 48px',
          background: 'rgba(13, 17, 30, 0.85)', borderRadius: '20px',
          border: '1px solid #1e2433', backdropFilter: 'blur(12px)'
        }}>
          <div style={{
            width: '72px', height: '72px', margin: '0 auto 20px',
            border: '2px dashed #2d3748', borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '24px'
          }}>🗺️</div>
          <h2 style={{ color: '#e2e8f0', margin: '0 0 10px', fontWeight: '700' }}>Facility Floor Plan</h2>
          <p style={{ color: '#4a5568', margin: 0, maxWidth: '300px', fontSize: '14px', lineHeight: '1.6' }}>
            Interactive indoor mapping and real-time personnel tracking will be rendered here.
          </p>
          <div style={{ marginTop: '24px', display: 'flex', gap: '12px', justifyContent: 'center' }}>
            <div style={{ background: '#1a1d24', border: '1px solid #2d3748', borderRadius: '8px', padding: '10px 16px', fontSize: '13px', color: '#718096' }}>
              🟢 {incidents.filter(i => i.status !== 'RESOLVED').length} Active
            </div>
            <div style={{ background: '#1a1d24', border: '1px solid #2d3748', borderRadius: '8px', padding: '10px 16px', fontSize: '13px', color: '#718096' }}>
              ✅ {incidents.filter(i => i.status === 'RESOLVED').length} Resolved
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
