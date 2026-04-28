const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

let activeEmergencies = [];

io.on('connection', (socket) => {
    console.log('A device connected:', socket.id);

    // Send active emergencies to the newly connected device
    socket.emit('sync_emergencies', activeEmergencies);

    // Receive an SOS trigger from a device
    socket.on('trigger_sos', (data) => {
        console.log('SOS received from device:', data);
        const emergency = {
            id: Date.now().toString(),
            deviceId: data.deviceId || 'Unknown Device',
            timestamp: new Date().toISOString(),
            type: data.type || 'GENERAL_SOS',
            location: data.location || 'Unknown Location'
        };
        activeEmergencies.push(emergency);
        
        // Broadcast the SOS to all other connected devices
        io.emit('emergency_alert', emergency);
    });

    socket.on('disconnect', () => {
        console.log('Device disconnected:', socket.id);
    });
});

app.get('/health', (req, res) => {
    res.json({ status: 'ok', emergencies: activeEmergencies.length });
});

// REST APIs for Incident Reporting & Management
app.get('/api/incidents', (req, res) => {
    res.json(activeEmergencies);
});

app.post('/api/incidents/:id/resolve', (req, res) => {
    const { id } = req.params;
    const index = activeEmergencies.findIndex(e => e.id === id);
    if (index !== -1) {
        const resolved = activeEmergencies.splice(index, 1)[0];
        resolved.status = 'RESOLVED';
        // Notify dashboard of resolution
        io.emit('emergency_resolved', { id });
        res.json({ status: 'success', incident: resolved });
    } else {
        res.status(404).json({ error: 'Incident not found' });
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Crisis backend server listening on port ${PORT}`);
});
