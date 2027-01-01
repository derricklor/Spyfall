import { useState, useEffect, useRef } from 'react';
import Card from './Card';

const ModalSection = ({ header, value, text, isDanger = false }) => (
    <div className="text-center p-4 border border-[var(--secondary)] bg-[var(--light)] dark:bg-[var(--secondary-dark)] rounded-lg shadow-md">
        {header && (
            <h2 className="text-xl font-semibold text-[var(--secondary-dark)] dark:text-[var(--light)]">
                {header}
            </h2>
        )}
        {value && (
            <h1 className={`text-5xl font-bold mt-2 ${isDanger ? 'text-[var(--danger)]' : 'text-[var(--primary-dark)] dark:text-[var(--primary)]'}`}>
                {value}
            </h1>
        )}
        {text && (
            <p className="text-[var(--secondary-dark)] dark:text-[var(--light)] mt-3 text-sm max-w-md mx-auto">
                {text}
            </p>
        )}
    </div>
);

const ModalCard = ({
    title,
    header,
    value,
    text,
    isDanger = false,
    sections,
    children,
    buttonText = 'Continue',
    onAction,
    autoCloseSeconds,
    showArrow = true,
    className = '',
}) => {
    const [secondsLeft, setSecondsLeft] = useState(autoCloseSeconds ?? null);
    const onActionRef = useRef(onAction);

    useEffect(() => {
        onActionRef.current = onAction;
    }, [onAction]);

    useEffect(() => {
        if (!autoCloseSeconds || autoCloseSeconds <= 0) {
            setSecondsLeft(null);
            return;
        }

        setSecondsLeft(autoCloseSeconds);
        const timer = setInterval(() => {
            setSecondsLeft(prev => {
                if (prev === null || prev <= 1) {
                    clearInterval(timer);
                    onActionRef.current?.();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [autoCloseSeconds]);

    const resolvedSections = sections ?? ((header || value || text) ? [{ header, value, text, isDanger }] : []);
    const resolvedButtonText = autoCloseSeconds && secondsLeft !== null ? `${buttonText} (${secondsLeft}s)` : buttonText;

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-10">
            <Card title={title} className={`p-6 mt-6 w-fit h-fit flex flex-col space-y-4 ${className}`}>
                <div className="space-y-6 pt-8 pb-8 border-t border-b border-[var(--secondary)]">
                    {resolvedSections.map((section, index) => (
                        <ModalSection key={index} {...section} />
                    ))}
                    {children}
                </div>
                {onAction && (
                    <button
                        className="flex items-center justify-center lg:mx-auto lg:w-1/2 gap-2 space-x-2 py-2 px-4 rounded-3xl font-medium transition text-[var(--dark)]
                            duration-500 shadow-md bg-[var(--primary)] hover:bg-[var(--primary)] hover:brightness-80 hover:cursor-pointer hover:scale-105"
                        onClick={onAction}
                    >
                        {resolvedButtonText}
                        {showArrow && (
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-6">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                            </svg>
                        )}
                    </button>
                )}
            </Card>
        </div>
    );
};

export default ModalCard;
