import { createPortal } from 'react-dom';
import PlayerContext from '../contexts/PlayerContext';
import PlayerCard from './PlayerCard';
import ActionsCard from './ActionsCard';
import RoomChatCard from './RoomChatCard';
import VoteCard from './VoteCard';
import SpyGuessCard from './SpyGuessCard';
import { SERVER_URL } from '../socket';

const VoteView = ({
    roomCode,
    playerName,
    playerCode,
    role,
    location,
    playerList,
    roomChat,
    locationsArr,
    voteEndDate,
    modalSpyGuess,
    setModalSpyGuess,
    onVote,
    onSpyGuessLocation,
    onSendChatMessage,
}) => (
    <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-5 gap-6 p-8 mt-4 lg:mx-auto">
        <PlayerContext.Provider value={{ roomCode, playerName, playerCode, role }}>
            {modalSpyGuess && createPortal(
                <SpyGuessCard
                    locationsArr={locationsArr}
                    serverURL={SERVER_URL}
                    onSpyGuessLocation={onSpyGuessLocation}
                    onClose={() => setModalSpyGuess(false)}
                />,
                document.body
            )}

            <div className="col-span-1 lg:col-start-1 xl:col-start-2 space-y-6 mt-6">
                <PlayerCard location={location} role={role} setModalSpyGuess={setModalSpyGuess} />
                <ActionsCard playerList={playerList} />
            </div>

            <div className="col-span-1 lg:col-start-2 lg:col-span-2 xl:col-start-3 xl:col-span-2 space-y-6">
                <RoomChatCard roomChat={roomChat} sendChatMessage={onSendChatMessage} />
            </div>

            <div className="col-span-1 lg:row-start-2 lg:col-start-1 lg:col-span-3 xl:col-start-3 xl:col-span-2 space-y-6">
                <VoteCard playerList={playerList} onVote={onVote} voteEndDate={voteEndDate} />
            </div>
        </PlayerContext.Provider>
    </div>
);

export default VoteView;
