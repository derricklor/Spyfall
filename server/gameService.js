const Location = require('./locationSchema');
const Room = require('./roomSchema');
const initLocations = require('./initLocations');
const {
    VOTE_DURATION_MS,
    FINAL_VOTE_DURATION_MS,
    SPY_GUESS_DURATION_MS,
    VOTE_COOLDOWN_MS,
    GARBAGE_COLLECTION_INTERVAL_MS,
    SOCKET_RECOVERY_DURATION_MS,
} = require('./config');
const {
    serverLog,
    normalizeRoomCode,
    checkVotes,
    getSpyNames,
} = require('./utils');

// In-memory map of active timers per room: roomCode -> { game?: Timeout, vote?: Timeout }
const roomTimers = new Map();
// In-memory map of pending disconnect timers: socketID -> Timeout
const disconnectTimers = new Map();

function cancelDisconnect(socketID) {
    const timer = disconnectTimers.get(socketID);
    if (timer) {
        clearTimeout(timer);
        disconnectTimers.delete(socketID);
        return true;
    }
    return false;
}

function scheduleDisconnect(io, socketID) {
    cancelDisconnect(socketID);
    const timer = setTimeout(async () => {
        disconnectTimers.delete(socketID);
        try {
            const room = await Room.findOne({ 'players.socketID': socketID });
            if (!room) return;
            const player = room.players.find(p => p.socketID === socketID);
            if (!player) return;

            await handleLeaveRoom(io, room, player, socketID);
            serverLog(`Player ${player.name} did not reconnect in time and was removed from room ${room.roomCode}.`);
        } catch (err) {
            serverLog(`Disconnect grace timer error (${socketID}): ${err.message}`);
        }
    }, SOCKET_RECOVERY_DURATION_MS);
    disconnectTimers.set(socketID, timer);
}

function setRoomTimer(roomCode, kind, fn, delayMs) {
    clearRoomTimer(roomCode, kind);
    const entry = roomTimers.get(roomCode) || {};
    entry[kind] = setTimeout(async () => {
        try {
            await fn();
        } catch (err) {
            serverLog(`Timer error (${roomCode}/${kind}): ${err.message}`);
        }
    }, delayMs);
    roomTimers.set(roomCode, entry);
}

function clearRoomTimer(roomCode, kind) {
    const entry = roomTimers.get(roomCode);
    if (entry && entry[kind]) {
        clearTimeout(entry[kind]);
        delete entry[kind];
    }
    if (entry && Object.keys(entry).length === 0) {
        roomTimers.delete(roomCode);
    }
}

function clearAllRoomTimers(roomCode) {
    clearRoomTimer(roomCode, 'game');
    clearRoomTimer(roomCode, 'vote');
    roomTimers.delete(roomCode);
}

async function initDB() {
    try {
        const count = await Location.countDocuments();
        if (count === 0) {
            serverLog('Database is empty. Seeding initial Spyfall locations...');
            await Location.insertMany(initLocations);
            serverLog('Seeding complete. Initial locations added!');
        } else {
            serverLog(`Database already contains ${count} locations. Skipping seed.`);
        }
    } catch (error) {
        serverLog(`Error during database seeding: ${error.message}`);
        throw error;
    }
}

async function zeroOutRooms() {
    try {
        const result = await Room.deleteMany({});
        serverLog(`Zeroed out rooms collection. Deleted ${result.deletedCount} rooms.`);
    } catch (error) {
        serverLog(`Error zeroing out rooms: ${error.message}`);
    }
}

async function garbageCollectRooms() {
    serverLog('Garbage collecting finished rooms...');
    try {
        const cutoff = new Date(Date.now() - GARBAGE_COLLECTION_INTERVAL_MS);
        const result = await Room.deleteMany({
            players: { $size: 0 },
            gameCreatedDate: { $lt: cutoff },
        });
        serverLog(`Garbage collection complete. Deleted ${result.deletedCount} empty rooms.`);
    } catch (error) {
        serverLog(`Error during garbage collection: ${error.message}`);
    }
}

async function getRoomAndPlayer(roomCode, playerCode, socketID) {
    const normalized = normalizeRoomCode(roomCode);
    const room = await Room.findOne({ roomCode: normalized });
    if (!room) {
        throw new Error(`Room with code ${normalized} not found.`);
    }

    const player = room.players.find(p => p.playerCode === playerCode);
    if (!player) {
        throw new Error(`Player with code ${playerCode} not found in room ${normalized}.`);
    }

    if (player.socketID !== socketID) {
        throw new Error('Socket does not match player session.');
    }

    return { room, player };
}

async function resetRoom(room) {
    clearAllRoomTimers(room.roomCode);
    room.gameState = 'waiting';
    room.voteOffCooldown = null;
    room.location = null;
    room.gameEndDate = null;
    room.players.forEach(p => {
        p.role = null;
        p.votedFor = null;
    });
    await room.save();
}

async function endRound(io, room, announcement) {
    const roomCode = room.roomCode;
    io.to(roomCode).emit('message', { type: 'announcement', message: announcement });
    await resetRoom(room);
    io.to(roomCode).emit('message', { type: 'resetRoom', message: 'The game has finished.' });
}

async function startSpyLastChance(io, room, spyNames, locationName) {
    const roomCode = room.roomCode;
    clearRoomTimer(roomCode, 'game');
    room.gameState = 'spy-guess';
    await room.save();

    const endDate = new Date(Date.now() + SPY_GUESS_DURATION_MS);
    io.to(roomCode).emit('message', {
        type: 'spyGuessStarted',
        message: 'You have correctly guessed the Spy! The Spy has 30 seconds to guess one location to steal the win.',
        endDate,
    });

    setRoomTimer(roomCode, 'vote', async () => {
        const endedRoom = await Room.findOne({ roomCode });
        if (!endedRoom || endedRoom.gameState !== 'spy-guess') return;
        await endRound(
            io,
            endedRoom,
            `The Spy did not guess in time. Non-Spies win! The Spy was ${spyNames}. The location was ${locationName}.`
        );
    }, SPY_GUESS_DURATION_MS);
}

async function resolveVote(io, roomCode, isFinal) {
    const room = await Room.findOne({ roomCode });
    if (!room || room.gameState !== 'voting') return;

    const location = await Location.findById(room.location);
    const locationName = location ? location.name : 'Unknown';
    const spyNames = getSpyNames(room);
    const eliminatedID = checkVotes(room);

    if (!eliminatedID) {
        if (isFinal) {
            await endRound(
                io,
                room,
                `The vote has ended. No one was voted as Spy. The Spy wins! The Spy was ${spyNames}. The location was ${locationName}.`
            );
        } else {
            room.gameState = 'in-progress';
            room.voteOffCooldown = new Date(Date.now() + VOTE_COOLDOWN_MS);
            await room.save();
            io.to(roomCode).emit('message', {
                type: 'voteEnded',
                message: 'The vote has ended. No one was voted as Spy. The game has resumed.',
            });
        }
        return;
    }

    const eliminatedPlayer = room.players.find(p => p.playerCode === eliminatedID);
    const eliminatedName = eliminatedPlayer ? eliminatedPlayer.name : 'Unknown';
    io.to(roomCode).emit('message', {
        type: 'announcement',
        message: `${eliminatedName} has been voted as the Spy.`,
    });

    if (eliminatedPlayer && eliminatedPlayer.role === 'Spy') {
        await startSpyLastChance(io, room, spyNames, locationName);
    } else {
        await endRound(
            io,
            room,
            `The eliminated player was not the Spy. The Spy was ${spyNames}. The location was ${locationName}.`
        );
    }
}

async function startVote(io, room, { isFinal, message }) {
    room.gameState = 'voting';
    room.players.forEach(p => {
        p.votedFor = null;
    });
    await room.save();

    const durationMs = isFinal ? FINAL_VOTE_DURATION_MS : VOTE_DURATION_MS;
    const endDate = new Date(Date.now() + durationMs);
    io.to(room.roomCode).emit('message', { type: 'voteCalled', message, endDate });

    setRoomTimer(room.roomCode, 'vote', () => resolveVote(io, room.roomCode, isFinal), durationMs);
}

async function startFinalVote(io, roomCode) {
    const room = await Room.findOne({ roomCode });
    if (!room || room.gameState !== 'in-progress') return;
    await startVote(io, room, {
        isFinal: true,
        message: 'Final Voting has started. Please vote to eliminate the spy.',
    });
}

async function handleLeaveRoom(io, room, player, socketID) {
    const wasSpyDuringGame = player.role === 'Spy' && room.gameState !== 'waiting';
    room.players = room.players.filter(p => p.socketID !== socketID);

    let newHost = null;
    if (player.isHost && room.players.length > 0) {
        room.players[0].isHost = true;
        newHost = room.players[0];
    }
    await room.save();

    if (room.players.length === 0) {
        clearAllRoomTimers(room.roomCode);
        return;
    }

    const hostMessage = newHost ? ` ${newHost.name} is the new host.` : '';
    io.to(room.roomCode).emit('message', {
        type: 'playerLeftRoom',
        message: `${player.name} has left the room.${hostMessage}`,
        playerLeftID: player.playerCode,
        ...(newHost && { newHostID: newHost.playerCode }),
    });

    if (wasSpyDuringGame) {
        io.to(room.roomCode).emit('message', {
            type: 'resetRoom',
            message: `Game has ended. ${player.name} was the Spy.`,
        });
        await resetRoom(room);
    }
}

module.exports = {
    setRoomTimer,
    clearRoomTimer,
    clearAllRoomTimers,
    initDB,
    zeroOutRooms,
    garbageCollectRooms,
    getRoomAndPlayer,
    resetRoom,
    endRound,
    startVote,
    startFinalVote,
    handleLeaveRoom,
    scheduleDisconnect,
    cancelDisconnect,
};
