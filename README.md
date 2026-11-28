# Bombs & Points

A small logic and luck puzzle you can host yourself. You flip tiles on a 5×5 grid, read the row and column clues, multiply your points, and try not to hit a bomb.

## Run it

No build step and no dependencies.

```bash
./start.sh        # serves on http://localhost:8766 and opens your browser (optional port: ./start.sh 9000)
```

Or open `index.html` directly in a browser, or serve the folder yourself:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

Progress (level, banked points, stats) is saved in the browser's `localStorage`.

## Rules

- Tiles hide **1**, **2**, **3**, or a **bomb**.
- Your first safe flip sets the round score, and every flip after that multiplies it.
- Each row and column clue shows the **sum** of its tiles and its **bomb count**.
- Flip every 2 and 3 to clear the board. Your points are banked and you go up a level (max 8).
- Hit a bomb and you lose the round's points and drop one level. **Cash out** at any time to bank what you have.

## Controls

| Action | Input |
|---|---|
| Flip tile | Click / Enter |
| Toggle bomb mark | Right-click |
| Mark mode | `M`, then pick a mark (`B`, `1`, `2`, `3`) and click tiles |
| Next round | `N` |

## Files

- `logic.js`: board generation, clues and scoring (pure functions, also loadable from Node)
- `ui.js`: rendering, round flow, persistence
- `style.css`, `index.html`: presentation
