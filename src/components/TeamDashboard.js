
import React, { useState } from 'react';

const TeamDashboard = ({ name, budget, team, isCurrentUser }) => {
    return (
        <div className="glass-panel" style={{ padding: '1.5rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '1rem' }}>
                <h3 style={{ color: isCurrentUser ? 'var(--primary-light)' : 'var(--text)' }}>{name}</h3>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Purse Remaining</div>
                <div style={{ fontSize: '2rem', color: 'var(--secondary)', fontWeight: 'bold' }}>
                    ₹{(budget / 10000000).toFixed(2)} Cr
                </div>
            </div>

            <h4 style={{ marginBottom: '1rem' }}>Squad ({team?.length || 0})</h4>
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {team && team.map((p, idx) => (
                    <TeamPlayerRow key={idx} player={p} />
                ))}
            </div>
        </div>
    );
};

const TeamPlayerRow = ({ player }) => {
    const [imgSrc, setImgSrc] = useState(player.image);

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.8rem',
            padding: '0.8rem',
            background: 'rgba(255,255,255,0.05)',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.05)'
        }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden', background: '#fff', flexShrink: 0 }}>
                <img
                    src={imgSrc}
                    alt=""
                    onError={() => setImgSrc(`https://ui-avatars.com/api/?name=${encodeURIComponent(player.name)}&background=random`)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.95rem', fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {player.name}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '4px' }}>
                    <span style={{
                        fontSize: '0.7rem',
                        color: 'var(--text-muted)',
                        background: 'rgba(255,255,255,0.1)',
                        padding: '2px 6px',
                        borderRadius: '4px'
                    }}>
                        {player.role}
                    </span>
                </div>
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--success)', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                ₹{(player.soldPrice / 10000000).toFixed(2)} Cr
            </div>
        </div>
    );
};

export default TeamDashboard;
