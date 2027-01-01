import './App.css';
import { useCallback } from 'react';
import { createPortal } from 'react-dom';
import PlayerContext from './contexts/PlayerContext';
import SetupCard from './components/SetupCard';
import LoadingCard from './components/LoadingCard';
import Toast from './components/Toast';
import Navbar from './components/Navbar';
import ModalCard from './components/ModalCard';
import WaitingView from './components/WaitingView';
import InProgressView from './components/InProgressView';
import VoteView from './components/VoteView';
import { useToasts } from './hooks/useToasts';
import { useTheme } from './hooks/useTheme';
import { useCountdown } from './hooks/useCountdown';
import { useSpyfallGame } from './hooks/useSpyfallGame';

const App = () => {
    const { toasts, showToast, closeToast } = useToasts();
    const { theme, toggleTheme } = useTheme();
    const game = useSpyfallGame(showToast);

    const handleTimerExpire = useCallback(() => {
        game.setIsGameRunning(false);
    }, [game.setIsGameRunning]);

    const countdown = useCountdown(game.gameEndDate, game.isGameRunning, handleTimerExpire);

    const renderView = () => {
        switch (game.view) {
            case 'lobby':
                return (
                    <div className="grid grid-cols-1 gap-6 w-fit h-fit p-4 mt-4 mx-auto">
                        <PlayerContext.Provider
                            value={{
                                playerName: game.playerName,
                                setPlayerName: game.setPlayerName,
                                roomCode: game.roomCode,
                                setRoomCode: game.setRoomCode,
                            }}
                        >
                            <SetupCard
                                onCreateRoom={game.actions.createRoom}
                                onJoinRoom={game.actions.joinRoom}
                            />
                        </PlayerContext.Provider>
                    </div>
                );
            case 'loading':
                return (
                    <div className="grid grid-cols-1 gap-6 w-fit h-fit p-4 mt-4 mx-auto">
                        <LoadingCard message={game.loadingMessage} />
                    </div>
                );
            case 'waiting':
                return (
                    <WaitingView
                        roomCode={game.roomCode}
                        playerName={game.playerName}
                        playerCode={game.playerCode}
                        playerList={game.playerList}
                        roomChat={game.roomChat}
                        locationsArr={game.locationsArr}
                        onLeaveRoom={game.actions.leaveRoom}
                        onStartGame={game.actions.startGame}
                        onSendChatMessage={game.actions.sendChatMessage}
                    />
                );
            case 'in-progress':
                return (
                    <InProgressView
                        roomCode={game.roomCode}
                        playerName={game.playerName}
                        playerCode={game.playerCode}
                        role={game.role}
                        location={game.location}
                        playerList={game.playerList}
                        roomChat={game.roomChat}
                        locationsArr={game.locationsArr}
                        isGameRunning={game.isGameRunning}
                        countdown={countdown}
                        modalRevealRole={game.modalRevealRole}
                        setModalRevealRole={game.setModalRevealRole}
                        modalSpyGuess={game.modalSpyGuess}
                        setModalSpyGuess={game.setModalSpyGuess}
                        isSpyGuessPhase={game.isSpyGuessPhase}
                        onLeaveRoom={game.actions.leaveRoom}
                        onCallVote={game.actions.callVote}
                        onEndGame={game.actions.endGame}
                        onSpyGuessLocation={game.actions.spyGuessLocation}
                        onSendChatMessage={game.actions.sendChatMessage}
                    />
                );
            case 'vote':
                return (
                    <VoteView
                        roomCode={game.roomCode}
                        playerName={game.playerName}
                        playerCode={game.playerCode}
                        role={game.role}
                        location={game.location}
                        playerList={game.playerList}
                        roomChat={game.roomChat}
                        locationsArr={game.locationsArr}
                        voteEndDate={game.voteEndDate}
                        modalSpyGuess={game.modalSpyGuess}
                        setModalSpyGuess={game.setModalSpyGuess}
                        onVote={game.actions.vote}
                        onSpyGuessLocation={game.actions.spyGuessLocation}
                        onSendChatMessage={game.actions.sendChatMessage}
                    />
                );
            default:
                return (
                    <div>
                        <h1>Unknown View</h1>
                    </div>
                );
        }
    };

    return (
        <div className="min-h-screen bg-[var(--light)] dark:bg-[var(--dark)] text-black dark:text-white font-sans flex flex-col items-center justify-center pt-4 px-4 transition duration-500">
            <Navbar theme={theme} onToggleTheme={toggleTheme} />
            <style>{`
                ::-webkit-scrollbar { width: 8px; }
                ::-webkit-scrollbar-track { background: #1f2937; }
                ::-webkit-scrollbar-thumb { background: #374151; border-radius: 4px; }
                ::-webkit-scrollbar-thumb:hover { background: #4b5563; }
            `}</style>

            <main className="w-full h-full flex flex-col">
                {renderView()}
            </main>

            {game.gameOutcomeModal && createPortal(
                <ModalCard
                    title={game.gameOutcomeModal.title}
                    header={game.gameOutcomeModal.header}
                    text={game.gameOutcomeModal.text}
                    buttonText="Continue"
                    onAction={() => game.setGameOutcomeModal(null)}
                />,
                document.body
            )}

            <div className="fixed bottom-20 right-8 z-50">
                {toasts.map((toast, index) => (
                    <Toast
                        key={toast.id}
                        message={toast.message}
                        variant={toast.variant}
                        onClose={() => closeToast(toast.id)}
                        style={{ bottom: `${(index + 1) * 5}rem` }}
                    />
                ))}
            </div>
        </div>
    );
};

export default App;
