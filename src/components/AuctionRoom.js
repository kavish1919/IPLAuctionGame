"use client";
import React, { useEffect, useState, useRef } from 'react';
import { db } from '@/lib/firebase';
import { doc, onSnapshot, updateDoc, arrayUnion, increment, Timestamp } from 'firebase/firestore';
import PlayerCard from './PlayerCard';
import TeamDashboard from './TeamDashboard';
import BidControls from './BidControls';
import PlayerPoolModal from './PlayerPoolModal';
import playersData from '@/data/players.json';
import styles from '../app/room/[id]/room.module.css';
import { useRouter, useSearchParams } from 'next/navigation';

const AuctionRoom = ({ roomId }) => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const userRole = searchParams.get('player'); // 'host' or 'guest' or 'player3'
    const userName = searchParams.get('name');

    const [room, setRoom] = useState(null);
    const [timeLeft, setTimeLeft] = useState(150);
    const [showPool, setShowPool] = useState(false);
    const timerRef = useRef(null);

    // Sound Effects
    const playSound = (type) => {
        const sounds = {
            bid: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3', // Ping
            sold: 'https://assets.mixkit.co/active_storage/sfx/223/223-preview.mp3', // Gavel/Hit
            unsold: 'https://assets.mixkit.co/active_storage/sfx/944/944-preview.mp3', // Fail/Buzzer
        };
        const audio = new Audio(sounds[type]);
        audio.play().catch(e => console.log("Audio play failed:", e));
    };

    useEffect(() => {
        if (!roomId) return;
        const unsub = onSnapshot(doc(db, "rooms", roomId), (doc) => {
            if (doc.exists()) {
                setRoom({ id: doc.id, ...doc.data() });
            }
        });
        return () => unsub();
    }, [roomId]);

    // Timer Logic
    useEffect(() => {
        if (!room?.auctionState?.timerExpiresAt || room?.auctionState?.isPaused) {
            setTimeLeft(150);
            return;
        }

        const interval = setInterval(() => {
            const now = Date.now();
            // Ensure we have the data needed
            if (!room?.auctionState?.timerExpiresAt) return;

            const expires = room.auctionState.timerExpiresAt.toMillis();
            const diff = Math.ceil((expires - now) / 1000);

            if (diff <= 0) {
                setTimeLeft(0);
                handleTimerExpiry();
            } else {
                setTimeLeft(diff);
            }
        }, 1000);

        return () => clearInterval(interval);
    }, [room?.auctionState?.timerExpiresAt, room?.auctionState?.isPaused]);

    const handleTimerExpiry = () => {
        // Only Host handles state transitions to avoid race conditions
        if (userRole !== 'host') return;

        // If already processing, skip
        if (room.auctionState.isPaused) return;

        completeAuctionForPlayer();
    };

    const completeAuctionForPlayer = async () => {
        const { currentBidder, currentBid, currentPlayerIndex } = room.auctionState;
        const currentActualIndex = room.auctionOrder ? room.auctionOrder[currentPlayerIndex] : currentPlayerIndex;
        const currentPlayer = playersData[currentActualIndex];

        const updates = {
            'auctionState.isPaused': true,
            'auctionState.currentBid': 0,
            'auctionState.currentBidder': null,
            'auctionState.timerExpiresAt': null,
            'auctionState.passedPlayers': [] // Reset passed players on completion
        };

        if (currentBidder) {
            // Sold!
            playSound('sold');
            const winnerRole = currentBidder; // 'host' or 'guest' or 'player3'
            updates[`${winnerRole}.budget`] = increment(-currentBid);
            updates[`${winnerRole}.team`] = arrayUnion({
                ...currentPlayer,
                soldPrice: currentBid
            });
        } else {
            playSound('unsold');
        }

        // Check if we need to move to next player or finish
        const totalPlayers = room.auctionOrder ? room.auctionOrder.length : playersData.length;

        if (currentPlayerIndex < totalPlayers - 1) {
            updates['auctionState.currentPlayerIndex'] = increment(1);
        } else {
            // We reached the end of the list.
            // Check if teams are full (20 players)
            const hostCount = (room.host.team?.length || 0) + (currentBidder === 'host' ? 1 : 0);
            const guestCount = (room.guest?.team?.length || 0) + (currentBidder === 'guest' ? 1 : 0);
            const player3Count = (room.player3?.team?.length || 0) + (currentBidder === 'player3' ? 1 : 0);

            // Assuming max 20 players per team
            // If any team is < 20, we need more players
            const needsMorePlayers = hostCount < 20 || guestCount < 20 || (room.player3 && player3Count < 20);

            if (needsMorePlayers) {
                // Find unsold players to add back to the pool
                const soldIds = new Set([
                    ...(room.host.team || []).map(p => p.id),
                    ...(room.guest?.team || []).map(p => p.id),
                    ...(room.player3?.team || []).map(p => p.id),
                    ...(currentBidder ? [currentPlayer.id] : []) // Include just sold player
                ]);

                // Unsold players are those in playersData NOT in soldIds
                const unsoldIndices = playersData
                    .map((p, idx) => ({ id: p.id, originalIndex: idx }))
                    .filter(item => !soldIds.has(item.id))
                    .map(item => item.originalIndex);

                if (unsoldIndices.length > 0) {
                    // Shuffle them
                    for (let i = unsoldIndices.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [unsoldIndices[i], unsoldIndices[j]] = [unsoldIndices[j], unsoldIndices[i]];
                    }

                    // Append to auctionOrder
                    updates['auctionOrder'] = arrayUnion(...unsoldIndices);
                    updates['auctionState.currentPlayerIndex'] = increment(1);
                } else {
                    updates['status'] = 'COMPLETED';
                }
            } else {
                updates['status'] = 'COMPLETED';
            }
        }

        await updateDoc(doc(db, "rooms", roomId), updates);
    };

    const startNextRound = async () => {
        if (userRole !== 'host') return;
        const currentActualIndex = room.auctionOrder ? room.auctionOrder[room.auctionState.currentPlayerIndex] : room.auctionState.currentPlayerIndex;
        const currentPlayer = playersData[currentActualIndex];

        await updateDoc(doc(db, "rooms", roomId), {
            'auctionState.isPaused': false,
            'auctionState.currentBid': currentPlayer.basePrice,
            'auctionState.currentBidder': null,
            'auctionState.timerExpiresAt': Timestamp.fromMillis(Date.now() + 150000), // 150s
            'auctionState.passedPlayers': [] // Reset passed players
        });
    };

    const handleBid = async (amount) => {
        // Validation: Cannot bid if passed
        if (room.auctionState.passedPlayers?.includes(userRole)) {
            alert("You have withdrawn from this player!");
            return;
        }

        playSound('bid');
        const newBid = room.auctionState.currentBid + amount;
        const myBudget = room[userRole].budget;
        const mySquadSize = room[userRole].team?.length || 0;

        if (mySquadSize >= 20) {
            alert("Squad limit reached! You cannot buy more than 20 players.");
            return;
        }

        if (newBid > myBudget) {
            alert("Insufficient budget!");
            return;
        }

        await updateDoc(doc(db, "rooms", roomId), {
            'auctionState.currentBid': newBid,
            'auctionState.currentBidder': userRole,
            'auctionState.timerExpiresAt': Timestamp.fromMillis(Date.now() + 150000) // Reset timer
        });
    };

    const handleSkip = async () => {
        // "Skip" now means "Withdraw" / "Pass"
        if (room.auctionState.passedPlayers?.includes(userRole)) return;

        // Add to passed list
        await updateDoc(doc(db, "rooms", roomId), {
            'auctionState.passedPlayers': arrayUnion(userRole)
        });
    };

    // Effect to check for "Instant Win/End" when passedPlayers changes
    useEffect(() => {
        if (!room?.auctionState || room.auctionState.isPaused) return;

        // Logic handled by HOST to avoid race conditions
        if (userRole !== 'host') return;

        const { passedPlayers, currentBidder } = room.auctionState;
        const activePlayers = ['host', 'guest'];
        if (room.player3) activePlayers.push('player3');

        // Simple V1: If everyone active (except current bidder) passed, end it.
        const everyoneElsePassed = activePlayers.filter(p => p !== currentBidder).every(p => passedPlayers?.includes(p));
        const allPassed = activePlayers.every(p => passedPlayers?.includes(p));

        if (currentBidder && everyoneElsePassed) {
            // End immediately -> Sold to currentBidder
            updateDoc(doc(db, "rooms", roomId), {
                'auctionState.timerExpiresAt': Timestamp.fromMillis(Date.now())
            });
        } else if (!currentBidder && allPassed) {
            // End immediately -> Unsold
            updateDoc(doc(db, "rooms", roomId), {
                'auctionState.timerExpiresAt': Timestamp.fromMillis(Date.now())
            });
        }

    }, [room?.auctionState?.passedPlayers, room?.auctionState?.currentBidder, room?.player3, userRole, roomId]);

    const handleJoin = async () => {
        if (userRole === 'guest' && !room.guest) {
            await updateDoc(doc(db, "rooms", roomId), {
                guest: {
                    name: userName,
                    budget: 1000000000,
                    team: []
                },
                status: room.player3 ? 'ACTIVE' : 'WAITING'
            });
        }
        if (userRole === 'player3' && !room.player3) {
            await updateDoc(doc(db, "rooms", roomId), {
                player3: {
                    name: userName,
                    budget: 1000000000,
                    team: []
                },
                status: room.guest ? 'ACTIVE' : 'WAITING'
            });
        }
    };

    if (!room) return <div className="glass-panel" style={{ padding: '2rem', margin: '2rem' }}>Loading Room...</div>;

    // Auto-join logic
    if ((userRole === 'guest' && !room.guest) || (userRole === 'player3' && !room.player3)) {
        return (
            <div className="glass-panel" style={{ padding: '2rem', margin: '2rem', textAlign: 'center' }}>
                <h2>Join as {userName}?</h2>
                <button className="btn-primary" onClick={handleJoin} style={{ marginTop: '1rem' }}>Confirm Join</button>
            </div>
        );
    }

    if (room.status === 'WAITING' && (!room.guest || !room.player3)) {
        return (
            <div className="glass-panel" style={{ padding: '2rem', margin: '2rem', textAlign: 'center' }}>
                <h2>Waiting for other players...</h2>
                <div style={{ display: 'flex', gap: '2rem', justifyContent: 'center', marginTop: '1rem' }}>
                    <div>Guest: {room.guest ? '✅ Ready' : '❌ Waiting'}</div>
                    <div>Player 3: {room.player3 ? '✅ Ready' : '❌ Waiting'}</div>
                </div>
                <p style={{ marginTop: '1rem' }}>Share Room ID: <strong style={{ color: 'var(--secondary)', fontSize: '1.2rem' }}>{roomId}</strong></p>
                {userRole === 'host' && (
                    <button
                        className="btn-primary"
                        style={{ marginTop: '1rem' }}
                        onClick={() => updateDoc(doc(db, "rooms", roomId), { status: 'ACTIVE' })}
                    >
                        Start Anyway (2 Players)
                    </button>
                )}
            </div>
        );
    }

    const currentActualIndex = room.auctionOrder ? room.auctionOrder[room.auctionState.currentPlayerIndex] : room.auctionState.currentPlayerIndex;
    const currentPlayer = playersData[currentActualIndex];
    const isMyTurn = room.auctionState.currentBidder !== userRole;
    const isHighestBidder = room.auctionState.currentBidder === userRole;

    // Calculate unsold players
    const soldPlayerIds = new Set([
        ...(room.host.team || []).map(p => p.id),
        ...(room.guest?.team || []).map(p => p.id),
        ...(room.player3?.team || []).map(p => p.id)
    ]);

    // Exclude sold players. 
    const unsoldPlayers = playersData.filter(p => !soldPlayerIds.has(p.id) && p.id !== currentPlayer?.id);

    return (
        <div className={styles.roomContainer}>
            <PlayerPoolModal
                isOpen={showPool}
                onClose={() => setShowPool(false)}
                players={unsoldPlayers}
            />

            {/* 1. Main Auction Controls Area */}
            <div className={styles.mainArea}>
                <div style={{ display: 'flex', justifyContent: 'center', width: '100%', alignItems: 'center', flexDirection: 'column', flex: 1 }}>
                    <button
                        className="btn-secondary"
                        style={{ position: 'absolute', top: '20px', right: '20px', zIndex: 10 }}
                        onClick={() => setShowPool(true)}
                    >
                        View Pool ({unsoldPlayers.length})
                    </button>

                    {room.status === 'COMPLETED' ? (
                        <div className="glass-panel" style={{ padding: '2rem' }}>
                            <h2>Auction Completed!</h2>
                        </div>
                    ) : (
                        <>
                            <div className={styles.statusOverlay}>
                                {room.auctionState.isPaused ? 'Waiting for Next Round' : `Time Remaining: ${timeLeft}s`}
                            </div>

                            <PlayerCard
                                player={currentPlayer}
                                currentBid={room.auctionState.currentBid}
                            />

                            <div className={styles.timerBar}>
                                <div
                                    className={styles.timerFill}
                                    style={{ width: `${(timeLeft / 150) * 100}%`, background: timeLeft < 10 ? 'var(--danger)' : 'var(--secondary)' }}
                                />
                            </div>

                            {room.auctionState.isPaused ? (
                                userRole === 'host' && (
                                    <button className="btn-primary" onClick={startNextRound}>
                                        Start Bidding for {currentPlayer?.name}
                                    </button>
                                )
                            ) : (
                                <BidControls
                                    onBid={handleBid}
                                    onSkip={handleSkip}
                                    isHighestBidder={isHighestBidder}
                                    isPaused={room.auctionState.isPaused}
                                    hasPassed={room.auctionState.passedPlayers?.includes(userRole)}
                                />
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* 2. Host Sidebar */}
            <div className={styles.sidebar}>
                <TeamDashboard
                    name={room.host.name}
                    budget={room.host.budget}
                    team={room.host.team}
                    isCurrentUser={userRole === 'host'}
                />
            </div>

            {/* 3. Guest Sidebar */}
            <div className={styles.sidebar}>
                <TeamDashboard
                    name={room.guest?.name || 'Waiting...'}
                    budget={room.guest?.budget || 0}
                    team={room.guest?.team || []}
                    isCurrentUser={userRole === 'guest'}
                />
            </div>

            {/* 4. Player 3 Sidebar */}
            <div className={styles.sidebar}>
                {room.player3 ? (
                    <TeamDashboard
                        name={room.player3.name}
                        budget={room.player3.budget}
                        team={room.player3.team}
                        isCurrentUser={userRole === 'player3'}
                    />
                ) : (
                    <div className="glass-panel" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                        Waiting for Player 3...
                    </div>
                )}
            </div>
        </div>
    );
};

export default AuctionRoom;
