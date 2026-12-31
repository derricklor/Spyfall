import Card from './Card';

const SpyGuessWaitingCard = ({ countdown }) => {
    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-10">
            <Card title="You Caught the Spy!" className="p-6 mt-6 w-full max-w-md h-fit flex flex-col space-y-4">
                <div className="space-y-5 pt-6 pb-6 border-t border-[var(--secondary)] text-center">
                    <p className="text-lg font-semibold text-[var(--primary-dark)] dark:text-[var(--primary)]">
                        You correctly deduced the Spy!
                    </p>
                    <p className="text-sm text-[var(--secondary-dark)] dark:text-[var(--light)]">
                        Hold tight — the Spy has one chance to guess the location. Wait to see if you fooled them!
                    </p>
                    <div className="flex flex-col items-center justify-center pt-2 space-y-3">
                        <svg
                            className="animate-spin h-10 w-10 text-[var(--warning-dark)] dark:text-[var(--warning)]"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                        >
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                        </svg>
                        {countdown && (
                            <div className="text-2xl font-bold text-[var(--dark)] dark:text-[var(--light)]">
                                Time {countdown}
                            </div>
                        )}
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default SpyGuessWaitingCard;
