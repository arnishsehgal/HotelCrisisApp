const { io } = require('socket.io-client');

const socket = io('http://localhost:3000');

socket.on('connect', () => {
  console.log('✅ Test device connected to backend:', socket.id);

  // Trigger SOS #1 - Medical Emergency
  socket.emit('trigger_sos', {
    deviceId: 'ROOM-301',
    type: 'MEDICAL_EMERGENCY',
    location: 'Floor 3 - Room 301'
  });
  console.log('🚨 SOS #1 sent: MEDICAL_EMERGENCY - Floor 3 Room 301');

  // Trigger SOS #2 - Fire Alarm after 2 seconds
  setTimeout(() => {
    socket.emit('trigger_sos', {
      deviceId: 'LOBBY-CAM-1',
      type: 'FIRE_ALARM',
      location: 'Ground Floor - Main Lobby'
    });
    console.log('🔥 SOS #2 sent: FIRE_ALARM - Ground Floor Lobby');
  }, 2000);

  // Disconnect after 4 seconds
  setTimeout(() => {
    console.log('✅ Test complete. Disconnecting...');
    socket.disconnect();
    process.exit(0);
  }, 4000);
});

socket.on('connect_error', (err) => {
  console.error('❌ Connection failed:', err.message);
  process.exit(1);
});
