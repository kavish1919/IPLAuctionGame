"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, addDoc, doc, getDoc } from 'firebase/firestore';
import styles from './page.module.css';
import playersData from '@/data/players.json';

export default function Home() {
    const router = useRouter();
    const [playerName, setPlayerName] = useState('');
    const [roomId, setRoomId] = useState('');
    const [loading, setLoading] = useState(false);

    const createRoom = async () => {
        if (!playerName) return alert('Please enter your name');
        setLoading(true);
        try {
            // Create shuffled order of indices
            const indices = [...Array(playersData.length).keys()];
            for (let i = indices.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [indices[i], indices[j]] = [indices[j], indices[i]];
            }

            const roomRef = await addDoc(collection(db, "rooms"), {
                createdAt: new Date(),
                status: 'WAITING',
                auctionOrder: indices, // Store the randomized order
                host: {
                    name: playerName,
                    budget: 1000000000, // 100 Cr
                    team: []
                },
                guest: null,
                player3: null,
                auctionState: {
                    currentPlayerIndex: 0,
                    currentBid: 0,
                    currentBidder: null,
                    isPaused: true,
                    passedPlayers: []
                }
            });
            router.push(`/room/${roomRef.id}?player=host&name=${encodeURIComponent(playerName)}`);
        } catch (error) {
            console.error("Error creating room:", error);
            alert("Error creating room. Check console/config.");
        } finally {
            setLoading(false);
        }
    };

    const joinRoom = async () => {
        if (!playerName || !roomId) return alert('Please enter name and room ID');
        setLoading(true);
        try {
            const roomRef = doc(db, "rooms", roomId);
            const roomSnap = await getDoc(roomRef);

            if (roomSnap.exists()) {
                const roomData = roomSnap.data();
                if (!roomData.guest) {
                    router.push(`/room/${roomId}?player=guest&name=${encodeURIComponent(playerName)}`);
                } else if (!roomData.player3) {
                    router.push(`/room/${roomId}?player=player3&name=${encodeURIComponent(playerName)}`);
                } else {
                    alert("Room is full (3 players max)");
                }
            } else {
                alert("Room not found");
            }
        } catch (error) {
            console.error("Error joining room:", error);
            alert("Error joining room.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className={styles.container}>
            <h1 className={styles.title}>IPL Auction 2025</h1>
            <p className={styles.subtitle}>Real-time 1v1 Bidding Arena</p>

            <div className={`${styles.card} glass-panel`}>
                <div className={styles.inputGroup}>
                    <label className={styles.label}>Your Name</label>
                    <input
                        className={styles.input}
                        placeholder="Enter your name"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                    />
                </div>

                <button
                    className="btn-primary"
                    onClick={createRoom}
                    disabled={loading}
                >
                    {loading ? 'Creating...' : 'Create New Room'}
                </button>

                <div className={styles.divider}>
                    <div className={styles.line}></div>
                    <span>OR</span>
                    <div className={styles.line}></div>
                </div>

                <div className={styles.inputGroup}>
                    <label className={styles.label}>Room Code</label>
                    <input
                        className={styles.input}
                        placeholder="Enter Room ID"
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value)}
                    />
                </div>

                <button
                    className="btn-secondary"
                    onClick={joinRoom}
                    disabled={loading}
                >
                    Join Existing Room
                </button>
            </div>
        </main>
    );
}
