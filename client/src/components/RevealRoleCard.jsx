import ModalCard from './ModalCard';
import { createSection, createSections } from '../utils/modalSections';

const REVEAL_ROLE_SECONDS = 10;

const RevealRoleCard = ({ role, location, onContinue }) => {
    const isSpy = role === 'Spy';

    const sections = createSections(
        createSection({
            header: 'Your Role is',
            value: role,
            text: isSpy
                ? 'Blend in, avoid detection, and figure out the secret location.'
                : 'Work with others to identify the Spy before they uncover the location.',
            isDanger: isSpy,
        }),
        createSection({
            header: 'The Location is',
            value: isSpy ? '???' : location,
            text: isSpy
                ? 'Listen carefully to the other players to guess the location.'
                : 'Be careful not to reveal the location to the Spy!',
            isDanger: isSpy,
        })
    );

    return (
        <ModalCard
            title="The game is about to begin!"
            sections={sections}
            buttonText="Continue"
            autoCloseSeconds={REVEAL_ROLE_SECONDS}
            onAction={onContinue}
        />
    );
};

export default RevealRoleCard;
