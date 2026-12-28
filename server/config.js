require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';

let mongoUri;
let port;
let corsOptions;

if (isProduction) {
    const missing = ['MONGO_URI', 'PORT', 'CORS_ORIGIN'].filter(key => !process.env[key]);
    if (missing.length > 0) {
        throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
    }
    mongoUri = process.env.MONGO_URI;
    port = Number(process.env.PORT);
    corsOptions = { origin: process.env.CORS_ORIGIN, methods: ['GET', 'POST'] };
} else {
    mongoUri = process.env.MONGO_URI || 'mongodb://mongo:27017/spyfall_db';
    port = Number(process.env.PORT) || 3000;
    corsOptions = { origin: process.env.CORS_ORIGIN || 'http://localhost:5173', methods: ['GET', 'POST'] };
}

module.exports = {
    isProduction,
    mongoUri,
    port,
    corsOptions,
    MIN_PLAYERS: 3,
    ROOM_CODE_LENGTH: 4,
    PLAYER_CODE_LENGTH: 4,
    MAX_CHAT_LENGTH: 500,
    MAX_NAME_LENGTH: 32,
    VOTE_DURATION_MS: 30 * 1000,
    FINAL_VOTE_DURATION_MS: 60 * 1000,
    SPY_GUESS_DURATION_MS: 30 * 1000,
    VOTE_COOLDOWN_MS: 60 * 1000,
    MIN_TIME_LEFT_FOR_VOTE_MS: 30 * 1000,
    GARBAGE_COLLECTION_INTERVAL_MS: 10 * 60 * 1000,
    SOCKET_RECOVERY_DURATION_MS: 10 * 1000,
};
