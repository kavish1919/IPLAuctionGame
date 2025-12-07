import React, { useState, useEffect } from 'react';
import styles from '../app/room/[id]/room.module.css';

const PlayerCard = ({ player, currentBid }) => {
    const [imgSrc, setImgSrc] = useState(player?.image);

    useEffect(() => {
        setImgSrc(player?.image);
    }, [player]);

    if (!player) return <div className="glass-panel" style={{ padding: '2rem' }}>Auction Completed!</div>;

    const handleImgError = () => {
        setImgSrc(`https://ui-avatars.com/api/?name=${encodeURIComponent(player.name)}&background=random&size=400&font-size=0.33`);
    };

    return (
        <div className={`glass-panel ${styles.playerCard}`} style={{ padding: '2rem', textAlign: 'center' }}>
            <div style={{
                width: '200px',
                height: '200px',
                margin: '0 auto 1.5rem',
                borderRadius: '50%',
                overflow: 'hidden',
                border: '4px solid var(--secondary)',
                background: '#fff'
            }}>
                <img
                    src={imgSrc}
                    alt={player.name}
                    onError={handleImgError}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
            </div>

            <h2 style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>{player.name}</h2>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
                <span className="badge" style={{ background: 'rgba(255,255,255,0.1)', padding: '4px 12px', borderRadius: '12px' }}>
                    {player.role}
                </span>
                <span className="badge" style={{ background: 'rgba(255,255,255,0.1)', padding: '4px 12px', borderRadius: '12px' }}>
                    Base: ₹{player.basePrice / 10000000} Cr
                </span>
            </div>

            <div style={{ background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Current Bid</div>
                <div style={{ fontSize: '3rem', color: 'var(--success)', fontWeight: 'bold' }}>
                    ₹{(currentBid / 10000000).toFixed(2)} Cr
                </div>
            </div>
        </div>
    );
};

export default PlayerCard;
