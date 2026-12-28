import { useState, useEffect } from 'react';

export function useCountdown(endDate, isRunning, onExpire) {
    const [countdown, setCountdown] = useState('');

    useEffect(() => {
        if (!endDate || !isRunning) return;

        const update = () => {
            const distance = endDate.getTime() - Date.now();
            if (distance < 0) {
                setCountdown('00:00');
                if (onExpire) onExpire();
                return false;
            }
            const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((distance % (1000 * 60)) / 1000);
            setCountdown(`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
            return true;
        };

        update();
        const timer = setInterval(() => {
            if (!update()) clearInterval(timer);
        }, 1000);

        return () => clearInterval(timer);
    }, [endDate, isRunning, onExpire]);

    return countdown;
}
