import React from 'react';

const PlayerPoolModal = ({ isOpen, onClose, players }) => {
    if (!isOpen) return null;

    // Sort alphabetically to hide auction order
    const sortedPlayers = [...players].sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.8)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
        }}>
            <div className="glass-panel" style={{
                width: '90%',
                maxWidth: '800px',
                maxHeight: '80vh',
                display: 'flex',
                flexDirection: 'column',
                padding: '2rem'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.5rem' }}>Unsold Players Pool ({players.length})</h2>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-muted)',
                            fontSize: '1.5rem',
                            cursor: 'pointer'
                        }}
                    >
                        ✕
                    </button>
                </div>

                <div style={{
                    flex: 1,
                    overflowY: 'auto',
                    paddingRight: '0.5rem'
                }}>
                    {['Batsman', 'Wicketkeeper', 'All-Rounder', 'Pacer', 'Spinner'].map(role => {
                        const rolePlayers = players.filter(p => p.role === role);
                        if (rolePlayers.length === 0) return null;

                        const roleTitle = {
                            'Batsman': 'Batters',
                            'Wicketkeeper': 'Keepers',
                            'All-Rounder': 'All Rounders',
                            'Pacer': 'Pacers',
                            'Spinner': 'Spinners'
                        }[role];

                        return (
                            <div key={role} style={{ marginBottom: '2rem' }}>
                                <h3 style={{
                                    color: 'var(--secondary)',
                                    borderBottom: '1px solid var(--border)',
                                    paddingBottom: '0.5rem',
                                    marginBottom: '1rem',
                                    fontSize: '1.2rem'
                                }}>
                                    {roleTitle} ({rolePlayers.length})
                                </h3>
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                                    gap: '1rem'
                                }}>
                                    {rolePlayers.map(player => (
                                        <div key={player.id} style={{
                                            background: 'rgba(255,255,255,0.05)',
                                            padding: '1rem',
                                            borderRadius: '8px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '1rem'
                                        }}>
                                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden', background: '#fff', flexShrink: 0 }}>
                                                <img
                                                    src={player.image}
                                                    alt=""
                                                    onError={(e) => e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(player.name)}&background=random`}
                                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                />
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: '600' }}>{player.name}</div>
                                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{player.role}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default PlayerPoolModal;
