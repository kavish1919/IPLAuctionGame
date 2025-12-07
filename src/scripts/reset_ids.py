import json

file_path = r'c:\Users\Pyramid\.gemini\antigravity\scratch\ipl-auction\src\data\players.json'

try:
    with open(file_path, 'r') as f:
        players = json.load(f)

    print(f"Read {len(players)} players.")

    # Re-index
    for index, player in enumerate(players):
        player['id'] = index + 1

    with open(file_path, 'w') as f:
        json.dump(players, f, indent=4)

    print("Successfully re-indexed player IDs.")

except Exception as e:
    print(f"Error: {e}")
