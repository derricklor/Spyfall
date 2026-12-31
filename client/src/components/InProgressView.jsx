import { createPortal } from 'react-dom';
import PlayerContext from '../contexts/PlayerContext';
import LeaveRoomButton from './LeaveRoomButton';
import PlayerCard from './PlayerCard';
import ActionsCard from './ActionsCard';
import RoomChatCard from './RoomChatCard';
import LocationsCard from './LocationsCard';
import RevealRoleCard from './RevealRoleCard';
import SpyGuessCard from './SpyGuessCard';
import SpyGuessWaitingCard from './SpyGuessWaitingCard';
import { SERVER_URL } from '../socket';

const InProgressView = ({
    roomCode,
    playerName,
    playerCode,
    role,
    location,
    playerList,
    roomChat,
    locationsArr,
    isGameRunning,
    countdown,
    modalRevealRole,
    setModalRevealRole,
    modalSpyGuess,
    setModalSpyGuess,
    isSpyGuessPhase,
    onLeaveRoom,
    onCallVote,
    onEndGame,
    onSpyGuessLocation,
    onSendChatMessage,
}) => (
    <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-5 gap-6 p-8 mt-4 lg:mx-auto">
        <PlayerContext.Provider value={{ roomCode, playerName, playerCode, role }}>
            {modalRevealRole && createPortal(
                <RevealRoleCard
                    location={location}
                    role={role}
                    onContinue={() => setModalRevealRole(false)}
                />,
                document.body
            )}
            {modalSpyGuess && createPortal(
                <SpyGuessCard
                    locationsArr={locationsArr}
                    serverURL={SERVER_URL}
                    onSpyGuessLocation={onSpyGuessLocation}
                    onClose={() => setModalSpyGuess(false)}
                    isLastChance={isSpyGuessPhase}
                    countdown={countdown}
                />,
                document.body
            )}
            {isSpyGuessPhase && role !== 'Spy' && createPortal(
                <SpyGuessWaitingCard countdown={countdown} />,
                document.body
            )}

            <div className="col-span-1 lg:col-start-1 xl:col-start-2 space-y-6 mt-6">
                <LeaveRoomButton onLeave={() => onLeaveRoom(roomCode, playerCode)} />
                {isGameRunning && <div className="flex justify-center text-2xl font-bold">Time {countdown}</div>}
                <PlayerCard location={location} role={role} setModalSpyGuess={setModalSpyGuess} />
                <ActionsCard playerList={playerList} view={isSpyGuessPhase ? 'spy-guess' : 'in-progress'} onCallVote={onCallVote} onEndGame={onEndGame} />
            </div>

            <div className="col-span-1 lg:col-start-2 lg:col-span-2 xl:col-start-3 xl:col-span-2 space-y-6">
                <RoomChatCard roomChat={roomChat} sendChatMessage={onSendChatMessage} />
            </div>

            <div className="col-span-1 lg:row-start-2 lg:col-start-1 lg:col-span-3 xl:col-start-3 xl:col-span-2 space-y-6">
                <LocationsCard locationsArr={locationsArr} serverURL={SERVER_URL} />
            </div>
        </PlayerContext.Provider>
    </div>
);

export default InProgressView;
