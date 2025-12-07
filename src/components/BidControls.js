import React from 'react';
import styles from '../app/room/[id]/room.module.css';

const BidControls = ({ onBid, onSkip, isHighestBidder, isPaused }) => {
    const bidIncrements = [
        { label: '+20L', value: 2000000 },
        { label: '+50L', value: 5000000 },
        { label: '+1Cr', value: 10000000 },
        { label: '+2Cr', value: 20000000 },
    ];

    return (
        <div className={styles.controls}>
            {bidIncrements.map((inc) => (
                <button
                    key={inc.label}
                    className={styles.bidButton}
                    onClick={() => onBid(inc.value)}
                    disabled={isHighestBidder || isPaused}
                >
                    <span>Bid</span>
                    <span className={styles.bidAmount}>{inc.label}</span>
                </button>
            ))}

            <button
                className={`${styles.bidButton} ${styles.skipButton}`}
                onClick={onSkip}
                disabled={isPaused}
            >
                <span>Skip / Pass</span>
                <span style={{ fontSize: '0.8rem', marginTop: '4px' }}>Concede Player</span>
            </button>
        </div>
    );
};

export default BidControls;
