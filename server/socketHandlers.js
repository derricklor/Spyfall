const Location = require('./locationSchema');
const Room = require('./roomSchema');
const {
    MIN_PLAYERS,
    ROOM_CODE_LENGTH,
    PLAYER_CODE_LENGTH,
    MAX_CHAT_LENGTH,
    MAX_NAME_LENGTH,
    MIN_TIME_LEFT_FOR_VOTE_MS,
} = require('./config');
const {
    serverLog,
    generateCode,
    normalizeRoomCode,
    shuffle,
    getSpyNames,
    dedupePlayerName,
    ack,
    withErrorHandling,
} = require('./utils');
const {
    setRoomTimer,
    getRoomAndPlayer,
    resetRoom,
    endRound,
    startVote,
    startFinalVote,
    handleLeaveRoom,
    scheduleDisconnect,
    cancelDisconnect,
} = require('./gameService');

function registerSocketHandlers(io, socket) {
    socket.on('getLocations', withErrorHandling(socket, 'getLocations', async (callback) => {
        const locations = await Location.find({}, { name: 1, _id: 1 });
        ack(callback, { status: 'success', locations });
    }));

    socket.on('chatMessage', withErrorHandling(socket, 'chatMessage', async ({ roomCode, playerCode, message }, callback) => {
        const trimmed = typeof message === 'string' ? message.trim() : '';
        if (!trimmed) {
            ack(callback, { status: 'error', message: 'Message cannot be empty.' });
            return;
        }
        if (trimmed.length > MAX_CHAT_LENGTH) {
            ack(callback, { status: 'error', message: `Message must be ${MAX_CHAT_LENGTH} characters or fewer.` });
            return;
        }

        const { room, player } = await getRoomAndPlayer(roomCode, playerCode, socket.id);
        socket.broadcast.to(room.roomCode).emit('message', {
            type: 'announcement',
            message: `${player.name}: ${trimmed}`,
        });
        ack(callback, { status: 'success' });
    }));

    socket.on('callVote', withErrorHandling(socket, 'callVote', async ({ roomCode, playerCode }, callback) => {
        const { room, player } = await getRoomAndPlayer(roomCode, playerCode, socket.id);

        if (room.gameState !== 'in-progress') {
            ack(callback, { status: 'error', message: 'Cannot call vote at this time.' });
            return;
        }

        const now = Date.now();
        if (room.gameEndDate && (room.gameEndDate.getTime() - now) < MIN_TIME_LEFT_FOR_VOTE_MS) {
            ack(callback, { status: 'error', message: 'Cannot call a vote when the game is ending soon.' });
            return;
        }

        if (room.voteOffCooldown && room.voteOffCooldown.getTime() > now) {
            const waitSeconds = Math.ceil((room.voteOffCooldown.getTime() - now) / 1000);
            ack(callback, { status: 'error', message: `You must wait ${waitSeconds} seconds before calling another vote.` });
            return;
        }

        await startVote(io, room, {
            isFinal: false,
            message: `${player.name} has called for a vote.`,
        });
        ack(callback, { status: 'success' });
    }));

    socket.on('createRoom', withErrorHandling(socket, 'createRoom', async (callback) => {
        let newRoomCode = generateCode(ROOM_CODE_LENGTH);
        while (await Room.exists({ roomCode: newRoomCode })) {
            newRoomCode = generateCode(ROOM_CODE_LENGTH);
        }

        const newRoom = new Room({ roomCode: newRoomCode });
        await newRoom.save();

        ack(callback, {
            status: 'success',
            message: `New room created id: ${newRoomCode}.`,
            roomCode: newRoomCode,
        });
        serverLog(`Created new room with id: ${newRoom._id}, and code: ${newRoomCode}`);
    }));

    socket.on('joinRoom', withErrorHandling(socket, 'joinRoom', async ({ roomCode, inputName }, callback) => {
        const normalizedCode = normalizeRoomCode(roomCode);
        const trimmedName = typeof inputName === 'string' ? inputName.trim() : '';
        if (!trimmedName) {
            ack(callback, { status: 'error', message: 'Player name is required.' });
            return;
        }
        if (trimmedName.length > MAX_NAME_LENGTH) {
            ack(callback, { status: 'error', message: `Player name must be ${MAX_NAME_LENGTH} characters or fewer.` });
            return;
        }

        const room = await Room.findOne({ roomCode: normalizedCode });
        if (!room) {
            ack(callback, { status: 'error', message: `Room ${normalizedCode} not found.` });
            return;
        }
        if (room.gameState !== 'waiting') {
            ack(callback, { status: 'error', message: `Cannot join room ${normalizedCode} as the game is already in progress.` });
            return;
        }

        const existingNames = new Set(room.players.map(p => p.name));
        const playerName = dedupePlayerName(trimmedName, existingNames);

        const existingCodes = new Set(room.players.map(p => p.playerCode));
        let playerCode = generateCode(PLAYER_CODE_LENGTH);
        while (existingCodes.has(playerCode)) {
            playerCode = generateCode(PLAYER_CODE_LENGTH);
        }

        await Room.updateOne(
            { roomCode: normalizedCode },
            { $push: { players: { name: playerName, playerCode, socketID: socket.id, isHost: false } } }
        );
        // Atomically promote the first player as host if no host exists yet
        await Room.updateOne(
            { roomCode: normalizedCode, 'players.isHost': { $ne: true } },
            { $set: { 'players.0.isHost': true } }
        );

        const updatedRoom = await Room.findOne({ roomCode: normalizedCode });
        const playerList = updatedRoom.players.map(p => ({
            name: p.name,
            playerID: p.playerCode,
            isHost: p.isHost,
        }));

        socket.join(normalizedCode);
        ack(callback, {
            status: 'success',
            message: `Joined room: ${normalizedCode}.`,
            roomCode: normalizedCode,
            playerName,
            playerCode,
            playerList,
        });
        socket.broadcast.to(normalizedCode).emit('message', {
            type: 'playerJoined',
            message: `${playerName} has joined.`,
            playerName,
            playerID: playerCode,
        });
        serverLog(`Player ${playerName} joined room ${normalizedCode}.`);
    }));

    socket.on('endGame', withErrorHandling(socket, 'endGame', async ({ roomCode, playerCode }, callback) => {
        const { room, player } = await getRoomAndPlayer(roomCode, playerCode, socket.id);

        if (!player.isHost) {
            ack(callback, { status: 'error', message: 'Only the host can end the game.' });
            return;
        }
        if (room.gameState !== 'in-progress') {
            ack(callback, { status: 'error', message: 'Room must be in-progress to end.' });
            return;
        }

        await resetRoom(room);
        ack(callback, { status: 'success' });
        io.to(room.roomCode).emit('message', { type: 'resetRoom', message: 'The host has ended the game.' });
    }));

    socket.on('startGame', withErrorHandling(socket, 'startGame', async ({ roomCode, playerCode }, callback) => {
        const { room, player } = await getRoomAndPlayer(roomCode, playerCode, socket.id);

        if (room.gameState !== 'waiting') {
            ack(callback, { status: 'error', message: 'Game has already started.' });
            return;
        }
        if (room.players.length < MIN_PLAYERS) {
            ack(callback, { status: 'error', message: `At least ${MIN_PLAYERS} players are required to start the game.` });
            return;
        }
        if (!player.isHost) {
            ack(callback, { status: 'error', message: 'Only the host can start the game.' });
            return;
        }

        if (!room.location) {
            const locationCount = await Location.countDocuments();
            if (locationCount === 0) {
                ack(callback, { status: 'error', message: 'No locations available in the database.' });
                return;
            }
            const randomIndex = Math.floor(Math.random() * locationCount);
            const randomLocation = await Location.findOne().skip(randomIndex);
            room.location = randomLocation._id;
        }

        const location = await Location.findById(room.location);
        if (!location) {
            ack(callback, { status: 'error', message: 'Selected location could not be found.' });
            return;
        }

        const numPlayers = room.players.length;
        const numSpies = 1; // To scale with player count: Math.max(1, Math.floor(numPlayers / 4))
        const copiesNeeded = Math.ceil(numPlayers / location.roles.length);
        const extendedRoles = Array.from({ length: copiesNeeded }, () => location.roles).flat();
        const assignedRoles = extendedRoles.slice(0, numPlayers - numSpies).concat(Array(numSpies).fill('Spy'));
        const finalRoles = shuffle(assignedRoles);

        room.players.forEach((p, index) => {
            p.role = finalRoles[index];
            p.votedFor = null;
        });

        const timerMs = room.gameLength * 60 * 1000;
        const endDate = new Date(Date.now() + timerMs);
        room.gameState = 'in-progress';
        room.gameEndDate = endDate;
        await room.save();

        ack(callback, { status: 'success' });
        io.to(room.roomCode).emit('message', { type: 'gameStarted', message: 'Game has started.', endDate });

        room.players.forEach(p => {
            io.to(p.socketID).emit('message', {
                type: 'roleAssigned',
                location: p.role === 'Spy' ? 'Unknown' : location.name,
                role: p.role,
            });
        });

        setRoomTimer(room.roomCode, 'game', () => startFinalVote(io, room.roomCode), timerMs);
    }));

    socket.on('vote', withErrorHandling(socket, 'vote', async ({ roomCode, playerCode, votedForID }, callback) => {
        const { room, player } = await getRoomAndPlayer(roomCode, playerCode, socket.id);

        if (room.gameState !== 'voting') {
            ack(callback, { status: 'error', message: 'Game is not in voting state.' });
            return;
        }
        if (votedForID !== null && !room.players.some(p => p.playerCode === votedForID)) {
            ack(callback, { status: 'error', message: 'You voted for an invalid player.' });
            return;
        }

        await Room.updateOne(
            { roomCode: room.roomCode, 'players.playerCode': player.playerCode },
            { $set: { 'players.$.votedFor': votedForID } }
        );
        ack(callback, { status: 'success' });
    }));

    socket.on('spyGuessLocation', withErrorHandling(socket, 'spyGuessLocation', async ({ roomCode, playerCode, guessedLocationID }, callback) => {
        const { room, player } = await getRoomAndPlayer(roomCode, playerCode, socket.id);

        if (player.role !== 'Spy') {
            ack(callback, { status: 'error', message: 'Only the Spy can guess the location.' });
            return;
        }
        if (room.gameState === 'waiting') {
            ack(callback, { status: 'error', message: 'Cannot guess location when the game is not active.' });
            return;
        }

        const [guessLocation, actualLocation] = await Promise.all([
            Location.findById(guessedLocationID),
            Location.findById(room.location),
        ]);
        if (!guessLocation || !actualLocation) {
            ack(callback, { status: 'error', message: 'Invalid location guess.' });
            return;
        }

        ack(callback, { status: 'success' });
        const spyNames = getSpyNames(room);
        const spyWon = actualLocation._id.toString() === guessLocation._id.toString();
        const outcome = spyWon ? 'Spies win!' : 'Non-Spies win!';
        await endRound(
            io,
            room,
            `${outcome} The Spy has guessed ${guessLocation.name}. The location was ${actualLocation.name}. The Spy was ${spyNames}.`
        );
    }));

    socket.on('leaveRoom', withErrorHandling(socket, 'leaveRoom', async ({ roomCode, playerCode }, callback) => {
        const { room, player } = await getRoomAndPlayer(roomCode, playerCode, socket.id);
        cancelDisconnect(socket.id);
        await handleLeaveRoom(io, room, player, socket.id);
        socket.leave(room.roomCode);
        serverLog(`Player ${player.name} left room ${room.roomCode}.`);
        ack(callback, { status: 'success', message: `You have left room: ${room.roomCode}.` });
    }));

    socket.on('disconnect', (reason) => {
        serverLog(`A user disconnected: ${socket.id} due to ${reason}. Waiting for reconnect grace period.`);
        scheduleDisconnect(io, socket.id);
    });
}

module.exports = { registerSocketHandlers };
