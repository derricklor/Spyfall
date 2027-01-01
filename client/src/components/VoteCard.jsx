import Card from './Card';
import { useState, useContext, useEffect } from 'react';
import PlayerContext from '../contexts/PlayerContext';

const VoteCard = ({ playerList, onVote, voteEndDate }) => {
    const playerContextObject = useContext(PlayerContext);

    const [voteForID, setVotedForID] = useState(null); // null represents No Vote
    const [countdown, setCountdown] = useState('');

    useEffect(() => {
        if (!voteEndDate) return;

        const update = () => {
            const distance = voteEndDate.getTime() - Date.now();
            if (distance <= 0) {
                setCountdown('00:00');
                return false;
            }

            const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((distance % (1000 * 60)) / 1000);
            setCountdown(`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
            return true;
        };

        if (!update()) return;
        const timer = setInterval(() => {
            if (!update()) clearInterval(timer);
        }, 1000);

        return () => clearInterval(timer);
    }, [voteEndDate]);

    const handleSelectVote = (selectedID) => {
        setVotedForID(selectedID);
        onVote(playerContextObject.roomCode, playerContextObject.playerCode, selectedID);
    };

    return (
        <Card title="Vote for a Spy" className="p-6 mt-6 h-full flex flex-col space-y-4 transition duration-500">
            <div className="text-2xl font-bold text-center">{countdown}</div>
            <div className="space-y-4 pt-4 pb-8 border-b border-[var(--secondary)]">
                {playerList.map((player) => (
                    <button
                        key={player.playerID}
                        disabled={playerContextObject.playerCode === player.playerID} // disable voting for self
                        onClick={() => handleSelectVote(player.playerID)}
                        className={`w-full py-3 rounded-lg text-lg text-[var(--dark)] dark:text-[var(--light)] transition duration-500 hover:cursor-pointer
                            bg-gray-50 dark:bg-gray-700 border border-[var(--secondary)] dark:border-[var(--secondary-dark)] hover:scale-105 disabled:hidden
                            ${voteForID === player.playerID ? 'ring-4 ring-[var(--primary)]' : ''}`}
                    >
                        <span className="text-xl">{player.name}</span>
                    </button>
                ))}
                <button
                    onClick={() => handleSelectVote(null)}
                    className={`w-full py-3 rounded-lg text-lg text-[var(--dark)] dark:text-[var(--light)] transition duration-500 hover:cursor-pointer
                        bg-gray-50 dark:bg-gray-700 border border-[var(--secondary)] dark:border-[var(--secondary-dark)] hover:scale-105
                        ${voteForID === null ? 'ring-4 ring-[var(--primary)]' : ''}`}
                >
                    <span className="text-xl">No Vote</span>
                </button>
            </div>
        </Card>
    );
};

export default VoteCard;
