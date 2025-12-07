# IPL Auction 2025

A real-time 1v1 IPL Auction application built with Next.js and Firebase.

## Setup Instructions

1.  **Install Dependencies**:
    ```bash
    npm install
    ```

2.  **Firebase Configuration**:
    -   Create a project at [Firebase Console](https://console.firebase.google.com/).
    -   Create a Web App and copy the configuration keys.
    -   Create a Firestore Database (start in **Test Mode** for development).
    -   Create a file named `.env.local` in the root directory.
    -   Add your keys in the following format:

    ```env
    NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
    NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
    NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
    ```

3.  **Run the Application**:
    ```bash
    npm run dev
    ```
    Open [http://localhost:3000](http://localhost:3000).

## How to Play

1.  **Host**: Open the app, enter your name, and click "Create New Room".
2.  **Guest**: Open the app in a separate window/device. Enter your name and the **Room Code** provided by the Host.
3.  **Auction**:
    -   The Host starts the round.
    -   Both players can bid.
    -   Timer resets to 60s on every bid.
    -   If the timer expires, the highest bidder wins the player.
    -   Use "Skip" to concede the player if the opponent has a bid.

## Customization

-   **Players**: Edit `src/data/players.json` to add your own list of players.
-   **Budget**: Default is 100 Cr (set in `src/app/page.js`).
