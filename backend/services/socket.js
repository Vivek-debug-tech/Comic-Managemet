const { createServer } = require('http');
const { Server } = require('socket.io');

let io = null;

function initSocket(server) {
  io = new Server(server, { cors: { origin: '*' } });
  io.on('connection', (socket) => {
    console.log('Admin socket connected:', socket.id);
    socket.on('disconnect', () => console.log('Socket disconnected:', socket.id));
  });
}

function emit(event, payload) {
  if (!io) return;
  io.emit(event, payload);
}

module.exports = { initSocket, emit };
