import { useState, useEffect, useRef, useCallback } from 'react';
import { socket, emitWithTimeout } from '../socket';

const WELCOME_CHAT = ['Welcome to the room!'];

export function useSpyfallGame(showToast) {
    const [view, setView] = useState('lobby'); // 'lobby' | 'waiting' | 'in-progress' | 'vote' | 'loading'
    const [loadingMessage, setLoadingMessage] = useState('');

    const [voteEndDate, setVoteEndDate] = useState(null);
    const [gameEndDate, setGameEndDate] = useState(null);
    const [isGameRunning, setIsGameRunning] = useState(false);

    const [modalRevealRole, setModalRevealRole] = useState(false);
    const [modalSpyGuess, setModalSpyGuess] = useState(false);
    const [isSpyGuessPhase, setIsSpyGuessPhase] = useState(false);

    const [gameOutcomeModal, setGameOutcomeModal] = useState(null);

    const [roomChat, setRoomChat] = useState(WELCOME_CHAT);
    const [locationsArr, setLocationsArr] = useState([]);
    const [playerList, setPlayerList] = useState([]);

    const [playerName, setPlayerName] = useState('');
    const [playerCode, setPlayerCode] = useState('');
    const [roomCode, setRoomCode] = useState('');

    const [role, setRole] = useState(null);
    const [location, setLocation] = useState(null);

    const playerNameRef = useRef(playerName);
    const roleRef = useRef(role);
    const showToastRef = useRef(showToast);
    const lastAnnouncementRef = useRef('');

    useEffect(() => {
        playerNameRef.current = playerName;
    }, [playerName]);

    useEffect(() => {
        roleRef.current = role;
    }, [role]);

    useEffect(() => {
        showToastRef.current = showToast;
    }, [showToast]);

    const appendChat = useCallback((message) => {
        setRoomChat(prev => [...prev, message]);
    }, []);

    const notifyFailure = useCallback((actionLabel, result, { addToChat = true } = {}) => {
        const msg = result.timedOut
            ? `Error ${actionLabel}: Server did not respond. Please try again later.`
            : `Error ${actionLabel}: ${result.response?.message || 'Unknown error.'}`;
        console.error(msg);
        if (addToChat) appendChat(msg);
        showToastRef.current(msg, 'error');
    }, [appendChat]);

    const getLocations = useCallback(() => {
        emitWithTimeout('getLocations', undefined, (result) => {
            if (!result.ok) {
                notifyFailure('fetching locations', result, { addToChat: false });
                return;
            }
            setLocationsArr(result.response.locations);
        });
    }, [notifyFailure]);

    const sendChatMessage = useCallback((message) => {
        emitWithTimeout('chatMessage', { roomCode, playerCode, message }, (result) => {
            if (!result.ok) {
                const msg = result.timedOut
                    ? '*Socket timeout. Your message was not sent*'
                    : '*Server side error sending previous message*';
                appendChat(msg);
                showToastRef.current(
                    result.timedOut
                        ? 'Socket timeout sending chat message. Your message was not sent.'
                        : result.response?.message || 'Server side error sending previous message.',
                    'error'
                );
                return;
            }
            appendChat(`${playerNameRef.current}: ${message}`);
        });
    }, [roomCode, playerCode, appendChat]);

    const joinRoom = useCallback((targetRoomCode, inputName) => {
        setView('loading');
        setLoadingMessage('Joining room...');
        emitWithTimeout('joinRoom', { roomCode: targetRoomCode, inputName }, (result) => {
            if (!result.ok) {
                notifyFailure('joining room', result, { addToChat: false });
                setView('lobby');
                return;
            }
            const { response } = result;
            appendChat(`Joined room ${response.roomCode}`);
            setRoomCode(response.roomCode);
            setPlayerName(response.playerName);
            setPlayerCode(response.playerCode);
            setPlayerList(response.playerList);
            setView('waiting');
            showToastRef.current(`Joined room ${response.roomCode} successfully!`, 'success');
        });
    }, [appendChat, notifyFailure]);

    const createRoom = useCallback(() => {
        setView('loading');
        setLoadingMessage('Creating room...');
        emitWithTimeout('createRoom', undefined, (result) => {
            if (!result.ok) {
                notifyFailure('creating room', result, { addToChat: false });
                setView('lobby');
                return;
            }
            const newCode = result.response.roomCode;
            setRoomCode(newCode);
            appendChat(`Created room ${newCode}`);
            showToastRef.current(`Room ${newCode} created successfully!`, 'success');
            joinRoom(newCode, playerNameRef.current);
        });
    }, [appendChat, joinRoom, notifyFailure]);

    const leaveRoom = useCallback((targetRoomCode, targetPlayerCode) => {
        emitWithTimeout('leaveRoom', { roomCode: targetRoomCode, playerCode: targetPlayerCode }, (result) => {
            if (!result.ok) {
                notifyFailure('leaving room', result);
                return;
            }
            setView('lobby');
            setRoomChat(WELCOME_CHAT);
            setPlayerList([]);
            setRole(null);
            setLocation(null);
            setIsGameRunning(false);
            setIsSpyGuessPhase(false);
            setGameOutcomeModal(null);
            lastAnnouncementRef.current = '';
            showToastRef.current('Left room successfully.', 'info');
            localStorage.removeItem('spyfallPlayerInfo');
        });
    }, [notifyFailure]);

    const startGame = useCallback((targetRoomCode, targetPlayerCode) => {
        emitWithTimeout('startGame', { roomCode: targetRoomCode, playerCode: targetPlayerCode }, (result) => {
            if (!result.ok) {
                notifyFailure('starting game', result);
                setView('waiting');
            }
        });
    }, [notifyFailure]);

    const endGame = useCallback((targetRoomCode, targetPlayerCode) => {
        emitWithTimeout('endGame', { roomCode: targetRoomCode, playerCode: targetPlayerCode }, (result) => {
            if (!result.ok) {
                notifyFailure('ending game', result);
            }
        });
    }, [notifyFailure]);

    const callVote = useCallback((targetRoomCode, targetPlayerCode) => {
        emitWithTimeout('callVote', { roomCode: targetRoomCode, playerCode: targetPlayerCode }, (result) => {
            if (!result.ok) {
                notifyFailure('calling vote', result);
                return;
            }
            setView('vote');
        });
    }, [notifyFailure]);

    const vote = useCallback((targetRoomCode, targetPlayerCode, votedForID) => {
        emitWithTimeout('vote', { roomCode: targetRoomCode, playerCode: targetPlayerCode, votedForID }, (result) => {
            if (!result.ok) {
                notifyFailure('submitting vote', result);
                return;
            }
            showToastRef.current('Your vote has been submitted.', 'success');
        });
    }, [notifyFailure]);

    const spyGuessLocation = useCallback((targetRoomCode, targetPlayerCode, guessedLocationID) => {
        emitWithTimeout('spyGuessLocation', { roomCode: targetRoomCode, playerCode: targetPlayerCode, guessedLocationID }, (result) => {
            if (!result.ok) {
                notifyFailure('submitting location guess', result);
            }
        });
    }, [notifyFailure]);

    useEffect(() => {
        getLocations();
    }, [getLocations]);

    useEffect(() => {
        const handleConnect = () => {
            console.log(socket.recovered ? 'Reconnected to server.' : 'Connected to server.');
        };

        const handleDisconnect = () => {
            showToastRef.current('Disconnected from server.', 'error');
        };

        const handleMessage = (data) => {
            switch (data.type) {
                case 'error':
                    console.log('An error occurred. ' + data.message);
                    showToastRef.current('An error occurred: ' + data.message, 'error');
                    break;
                case 'announcement':
                    lastAnnouncementRef.current = data.message;
                    appendChat(data.message);
                    break;
                case 'gameStarted':
                    lastAnnouncementRef.current = '';
                    setGameOutcomeModal(null);
                    appendChat(data.message);
                    showToastRef.current('Game has started!', 'success');
                    setGameEndDate(new Date(data.endDate));
                    setIsGameRunning(true);
                    setIsSpyGuessPhase(false);
                    break;
                case 'roleAssigned':
                    setRole(data.role);
                    setLocation(data.location);
                    setView('in-progress');
                    showToastRef.current('Your role has been assigned.', 'info');
                    setModalRevealRole(true);
                    break;
                case 'voteCalled':
                    setView('vote');
                    appendChat(data.message);
                    showToastRef.current('A vote has been called!', 'warning');
                    setVoteEndDate(new Date(data.endDate));
                    break;
                case 'voteEnded':
                    setView('in-progress');
                    setIsSpyGuessPhase(false);
                    if (data.endDate) {
                        setGameEndDate(new Date(data.endDate));
                        setIsGameRunning(true);
                    }
                    appendChat(data.message);
                    showToastRef.current('The vote has ended.', 'warning');
                    break;
                case 'spyGuessStarted':
                    setModalRevealRole(false);
                    setView('in-progress');
                    setIsSpyGuessPhase(true);
                    if (data.endDate) {
                        setGameEndDate(new Date(data.endDate));
                        setIsGameRunning(true);
                    }
                    appendChat(data.message);
                    if (roleRef.current === 'Spy') {
                        setModalSpyGuess(true);
                        showToastRef.current('You were caught! Guess the location to steal the win.', 'warning');
                    } else {
                        showToastRef.current('You caught the Spy! Waiting for their location guess.', 'warning');
                    }
                    break;
                case 'resetRoom': {
                    const outcomeText =
                        data.message === 'The game has finished.' && lastAnnouncementRef.current
                            ? lastAnnouncementRef.current
                            : '';
                    setModalRevealRole(false);
                    setModalSpyGuess(false);
                    setIsSpyGuessPhase(false);
                    setView('waiting');
                    setGameOutcomeModal({
                        title: 'Game Over',
                        header: data.message,
                        text: outcomeText,
                    });
                    lastAnnouncementRef.current = '';
                    appendChat(data.message);
                    setRole(null);
                    setLocation(null);
                    showToastRef.current('Room has been reset.', 'info');
                    setIsGameRunning(false);
                    break;
                }
                case 'playerJoined':
                    appendChat(data.message);
                    setPlayerList(prev => [...prev, { name: data.playerName, playerID: data.playerID, isHost: false }]);
                    showToastRef.current(data.message, 'info');
                    break;
                case 'playerLeftRoom':
                    appendChat(data.message);
                    setPlayerList(prev => {
                        const remaining = prev.filter(p => p.playerID !== data.playerLeftID);
                        if (!data.newHostID) return remaining;
                        return remaining.map(p => (p.playerID === data.newHostID ? { ...p, isHost: true } : p));
                    });
                    showToastRef.current(data.message, 'info');
                    break;
                default:
                    break;
            }
        };

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('message', handleMessage);

        return () => {
            socket.off('connect', handleConnect);
            socket.off('disconnect', handleDisconnect);
            socket.off('message', handleMessage);
        };
    }, [appendChat]);

    return {
        view,
        loadingMessage,
        voteEndDate,
        gameEndDate,
        isGameRunning,
        setIsGameRunning,
        modalRevealRole,
        setModalRevealRole,
        modalSpyGuess,
        setModalSpyGuess,
        isSpyGuessPhase,
        gameOutcomeModal,
        setGameOutcomeModal,
        roomChat,
        locationsArr,
        playerList,
        playerName,
        setPlayerName,
        playerCode,
        roomCode,
        setRoomCode,
        role,
        location,
        actions: {
            sendChatMessage,
            createRoom,
            joinRoom,
            leaveRoom,
            startGame,
            endGame,
            callVote,
            vote,
            spyGuessLocation,
        },
    };
}
