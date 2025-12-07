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
    const userRole = searchParams.get('player'); // 'host' or 'guest'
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
            'auctionState.timerExpiresAt': null
        };

        if (currentBidder) {
            // Sold!
            playSound('sold');
            const winnerRole = currentBidder; // 'host' or 'guest'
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

            const needsMorePlayers = hostCount < 20 || guestCount < 20;

            if (needsMorePlayers) {
                // Find unsold players to add back to the pool
                const soldIds = new Set([
                    ...(room.host.team || []).map(p => p.id),
                    ...(room.guest?.team || []).map(p => p.id),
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
            'auctionState.timerExpiresAt': Timestamp.fromMillis(Date.now() + 150000) // 150s
        });
    };

    const handleBid = async (amount) => {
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
        // If opponent is winning, concede immediately
        if (room.auctionState.currentBidder && room.auctionState.currentBidder !== userRole) {
            // Trigger expiry immediately (Host will handle logic)
            // We can just set timer to now
            await updateDoc(doc(db, "rooms", roomId), {
                'auctionState.timerExpiresAt': Timestamp.fromMillis(Date.now())
            });
        } else {
            // If no one is winning, or I am winning (weird to skip if winning), just do nothing or maybe log it?
            // For now, simple skip = concede if losing.
            alert("You can only skip/concede if the opponent has the bid.");
        }
    };

    const handleJoin = async () => {
        if (userRole === 'guest' && !room.guest) {
            await updateDoc(doc(db, "rooms", roomId), {
                guest: {
                    name: userName,
                    budget: 1000000000,
                    team: []
                },
                status: 'ACTIVE'
            });
        }
    };

    if (!room) return <div className="glass-panel" style={{ padding: '2rem', margin: '2rem' }}>Loading Room...</div>;

    // Auto-join for guest
    if (userRole === 'guest' && !room.guest) {
        return (
            <div className="glass-panel" style={{ padding: '2rem', margin: '2rem', textAlign: 'center' }}>
                <h2>Join as {userName}?</h2>
                <button className="btn-primary" onClick={handleJoin} style={{ marginTop: '1rem' }}>Confirm Join</button>
            </div>
        );
    }

    if (room.status === 'WAITING') {
        return (
            <div className="glass-panel" style={{ padding: '2rem', margin: '2rem', textAlign: 'center' }}>
                <h2>Waiting for opponent...</h2>
                <p>Share Room ID: <strong style={{ color: 'var(--secondary)', fontSize: '1.2rem' }}>{roomId}</strong></p>
            </div>
        );
    }

    const currentActualIndex = room.auctionOrder ? room.auctionOrder[room.auctionState.currentPlayerIndex] : room.auctionState.currentPlayerIndex;
    const currentPlayer = playersData[currentActualIndex];
    const isMyTurn = room.auctionState.currentBidder !== userRole; // Actually anyone can bid if they pay more
    const isHighestBidder = room.auctionState.currentBidder === userRole;

    // Calculate unsold players
    const soldPlayerIds = new Set([
        ...(room.host.team || []).map(p => p.id),
        ...(room.guest?.team || []).map(p => p.id)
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

            {/* Host Sidebar (Left) */}
            <div className={styles.sidebar}>
                <TeamDashboard
                    name={room.host.name}
                    budget={room.host.budget}
                    team={room.host.team}
                    isCurrentUser={userRole === 'host'}
                />
            </div>

            {/* Main Area */}
            <div className={styles.mainArea}>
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
                            />
                        )}
                    </>
                )}
            </div>

            {/* Guest Sidebar (Right) */}
            <div className={styles.sidebar}>
                <TeamDashboard
                    name={room.guest?.name || 'Waiting...'}
                    budget={room.guest?.budget || 0}
                    team={room.guest?.team || []}
                    isCurrentUser={userRole === 'guest'}
                />
            </div>
        </div>
    );
};

export default AuctionRoom;
