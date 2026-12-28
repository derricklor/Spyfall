const listFormatter = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

function serverLog(message) {
    console.log(`[SERVER]: ${message}`);
}

function generateCode(length) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < length; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

function normalizeRoomCode(roomCode) {
    return String(roomCode || '').trim().toUpperCase();
}

function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function checkVotes(room) {
    const voteCounts = new Map();
    const majority = Math.floor(room.players.length / 2) + 1;

    for (const player of room.players) {
        if (player.votedFor) {
            voteCounts.set(player.votedFor, (voteCounts.get(player.votedFor) || 0) + 1);
        }
    }

    for (const [playerCode, count] of voteCounts.entries()) {
        if (count >= majority) {
            return playerCode;
        }
    }

    return null;
}

function getSpyNames(room) {
    const names = room.players.filter(p => p.role === 'Spy').map(p => p.name);
    return names.length > 0 ? listFormatter.format(names) : 'Unknown';
}

function dedupePlayerName(inputName, existingNames) {
    let playerName = inputName;
    if (existingNames.has(playerName)) {
        const baseName = playerName.replace(/ \(\d+\)$/, '').trim();
        let suffix = 1;
        while (existingNames.has(`${baseName} (${suffix})`)) {
            suffix++;
        }
        playerName = `${baseName} (${suffix})`;
    }
    return playerName;
}

function ack(callback, payload) {
    if (typeof callback === 'function') {
        callback(payload);
    }
}

function withErrorHandling(socket, eventName, handler) {
    return async (...args) => {
        try {
            await handler(...args);
        } catch (error) {
            serverLog(`Error in ${eventName}: ${error.message}`);
            socket.emit('message', { type: 'error', message: `An error occurred in ${eventName}.` });
            ack(args[args.length - 1], { status: 'error', message: error.message });
        }
    };
}

module.exports = {
    serverLog,
    generateCode,
    normalizeRoomCode,
    shuffle,
    checkVotes,
    getSpyNames,
    dedupePlayerName,
    ack,
    withErrorHandling,
};
