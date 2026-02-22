
  # Web Extension Candidate Tool

  This is a code bundle for Web Extension Candidate Tool. The original project is available at https://www.figma.com/design/450E3ViWNF0vZ44TOpLWoW/Web-Extension-Candidate-Tool.

  ## Running the code

  Run `npm i` to install the dependencies.

  Run `npm run dev` to start the development server.

  ## Building + loading as an unpacked Chrome extension

  This repo also contains a minimal MV3 extension build (content-script overlay + Chrome side panel).

  - Build:
    - `npm run build`
    - Output folder: `dist/` (contains `manifest.json`, `content.js`, `sw.js`, `panel.html`)

  - Load unpacked in Chrome:
    - Open `chrome://extensions`
    - Enable **Developer mode**
    - Click **Load unpacked**
    - Select the `dist/` folder

  - Connect the extension (local):
    - Start the Next.js app at `http://localhost:3000`
    - Visit `http://localhost:3000/extension/connect`
    - Copy the token and paste it into the extension side panel’s **Connect** field

  - Use:
    - Open a candidate page in Lever/Greenhouse that contains a GitHub link
    - The DevPulse overlay should appear in the bottom-right
    - Click **View details** to open the side panel
  