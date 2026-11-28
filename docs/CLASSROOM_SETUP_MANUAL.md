# DineFlow — Simple Classroom Setup Manual

Use this guide to run **DineFlow** in a classroom as a pretend restaurant, using **benches as tables** and your **laptop or USB webcam as the CCTV camera**.

---

## What You Need

1. A laptop (with Node.js installed) and a built-in or USB webcam.
2. **2 to 6 classroom benches** (each bench will act as one restaurant table, e.g., `T1`, `T2`, `T3`).
3. A browser (Google Chrome or Microsoft Edge recommended).

---

## Step 1: Position Your Webcam

1. Place your laptop or USB webcam on a high spot (like the teacher's desk, a tripod, or a shelf) facing the classroom benches.
2. Make sure the benches you want to track are clearly visible in the camera frame and not blocked.

---

## Step 2: Start the Website

1. Open a terminal (PowerShell / Command Prompt) in the `dineflow-web` folder:
   ```powershell
   cd c:\Users\wren1\Desktop\dineflow\dineflow-web
   npm run dev
   ```
2. Open your browser and go to:
   **`http://localhost:5173`**

---

## Step 3: Sign In

1. On the **Sign in** page, leave the role as **Manager** (or pick **Admin** to jump straight to camera setup).
2. Click **Sign in**.

---

## Step 4: Connect Your Webcam as a CCTV Camera

1. Click **Table setup** in the top menu bar.
2. Click the **Add camera** button (top right).
3. Keep **PC / USB Camera** selected.
4. Click **Scan PC cameras** and click **Allow** when your browser asks for camera permission.
5. Pick your webcam or USB camera from the dropdown list.
6. Give it a simple name (for example: `Classroom Cam 1`) and click **Use this camera**.
7. You will now see your **live classroom webcam feed** on the screen.

---

## Step 5: Mark Your Benches as Tables

1. Look at the dashed boxes on your live webcam video (`T1`, `T2`, etc.).
2. Click a box to select it, then on the right panel:
   - Set **Table label** (e.g., `T1` for Bench 1, `T2` for Bench 2).
   - Set **Seats** (how many students can sit on that bench, e.g., `2` or `4`).
   - Click **Save zone**.
3. Need more benches? Click **Add new table** to create another table box.

---

## Step 6: Run Your Classroom Restaurant Demo

Now switch between the screens in the top menu to demo the full restaurant workflow:

1. **Floor map (`/main`)**:
   - Click **Live cameras** (top right of the floor plan) and select `Classroom Cam 1` to show your live webcam feed with the table boxes overlaid.
   - Click any table (`T1`–`T12`) on the floor map to test changing its status (`Available`, `Seated`, `Eating`, `Guests left`, `Needs cleaning`) or click **Clear table**.
2. **Waitlist (`/waitlist`)**:
   - Click **+ Add party** to add a group of students waiting for a bench.
   - Click **Notify by SMS** → **Seat** or match them to a free table.
3. **Staff app (`/staff`)**:
   - Open this on a phone or a narrow browser window to show how floor staff receive **Clean** and **Greet** tasks and tap **Mark done**.
4. **Mobile Manager (`/mobile`)**:
   - Open `http://localhost:5173/mobile` to show the phone version of the manager dashboard.

---

## Quick Troubleshooting

- **Camera list is empty?** Click **Scan PC cameras** again and make sure you clicked **Allow** on the browser's camera permission popup.
- **Black video or "in use" error?** Close Zoom, Teams, Camera app, or any other tab using the webcam, then refresh the page.
- **Want to reset to default sample cameras?** Open browser DevTools (`F12`) → Console → run `localStorage.removeItem('dineflow_cameras_v1')` and refresh.
