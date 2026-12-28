# HimaDrift Rally

[Play in your browser](https://spryzen101.github.io/himadrift-rally/) · [Open game settings](tuning.js)

Race three rivals, set a time to chase your own ghost or try to beat the checkpoint clock. Choose Pinefall Pass, Aurora Bay or Redrock Canyon. The game runs in a WebGL 2 browser and saves control profiles and personal bests on the current device.

## Controls

Select **PC** or **Mobile** at the starting grid, then choose **Customize**. On touchscreens you can switch between a joystick and arrows, move buttons and adjust size, opacity and steering sensitivity.

| Drive | Keyboard defaults |
| --- | --- |
| Accelerate, brake and steer | WASD or arrow keys |
| Drift and nitro | Space and Shift |
| Camera and auto drive | C and F |
| Route map and effects | G and E |
| Compare effects and toggle sound | B and M |
| Pause and restart | P and R |

## Edit the live game

1. Sign in to GitHub with write access and open [tuning.js](tuning.js). Click the pencil icon to edit.
2. Try changing `startNitro` from `70` to `100` for a full tank at the starting line.
3. Choose **Commit changes**, save to **main** and watch the Pages deployment under **Actions**. Reload the game after the deployment succeeds.

For a private test on your computer, download the repository ZIP, extract the folder and open `index.html` in a browser. Keep all the files together. No build tools or external asset downloads are needed.

| File | What to change |
| --- | --- |
| [tuning.js](tuning.js) | Speed, acceleration, nitro, paint, control defaults, course bends, zones and ice sections |
| [game.js](game.js) | Driving physics, rivals, scenery, rendering, event rules, menus and touch controls. Search the section headings. |
| [index.html](index.html) | Title, buttons and menu text |
| [style.css](style.css) | Screen layout, colors and responsive controls |
| [icon.svg](icon.svg) | Browser tab icon |
| [three.min.js](three.min.js) | Bundled Three.js r170 rendering library with its MIT license |

Changing input defaults leaves saved player profiles intact. Use the reset option in **Customize** to load new defaults. For a new fourth stage, add its course data, stage selector and preview canvas, then extend the scenery and selector logic in `game.js`.
