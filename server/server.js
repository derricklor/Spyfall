const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const {
    isProduction,
    mongoUri,
    port,
    corsOptions,
    GARBAGE_COLLECTION_INTERVAL_MS,
    SOCKET_RECOVERY_DURATION_MS,
} = require('./config');
const { serverLog } = require('./utils');
const { initDB, zeroOutRooms, garbageCollectRooms, cancelDisconnect } = require('./gameService');
const { registerSocketHandlers } = require('./socketHandlers');

serverLog(`Running in ${isProduction ? 'production' : 'development'} mode`);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    connectionStateRecovery: {
        maxDisconnectionDuration: SOCKET_RECOVERY_DURATION_MS,
        skipMiddlewares: true,
    },
    cors: corsOptions,
});

app.use(express.json());
app.use(cors(corsOptions));
app.use(express.static('public'));

io.on('connection', (socket) => {
    if (socket.recovered) {
        cancelDisconnect(socket.id);
    }
    serverLog(`A user ${socket.recovered ? 'reconnected' : 'connected'}: ${socket.id}`);
    registerSocketHandlers(io, socket);
});

async function startServer() {
    try {
        await mongoose.connect(mongoUri);
        serverLog('Successfully connected to MongoDB!');
        await initDB();
        await zeroOutRooms();

        server.listen(port, () => {
            serverLog(`Server is running on port: ${port}`);
            setInterval(garbageCollectRooms, GARBAGE_COLLECTION_INTERVAL_MS);
        });
    } catch (err) {
        console.error('Error starting server:', err.message);
        process.exit(1);
    }
}

startServer();
