<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Xandra Flow CRM

An AI-powered sales engagement platform designed to streamline prospect management, automate outreach, and provide real-time intelligence using Google Gemini models.

## 🚀 Quick Start (Windows)

The easiest way to run the application is using the included launcher script.

1. **Locate the file:** Find `start-app.bat` in the main folder.
2. **Double-click to run:** The script will automatically handle the entire setup process.
   - **Checks for Node.js:** Verifies you have the runtime installed.
   - **Installs Dependencies:** If this is your first run, it will automatically download required libraries (`node_modules`).
   - **Builds the App:** Compiles the application for production optimization.
   - **Launches Server:** Starts the local server and tells you the URL (usually `http://localhost:5173`).

---

## 🛠️ Manual Installation (Mac/Linux)

If you are on Mac/Linux or prefer the command line:

**Prerequisites:** [Node.js](https://nodejs.org/) (Version 18+ recommended)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure AI (Optional):**
   - You can set your API Key in the app's **Settings > AI Provider** menu.
   - Alternatively, create a `.env` file in the root and add:
     ```env
     API_KEY=your_gemini_api_key_here
     ```

3. **Run the app:**
   ```bash
   npm run dev
   ```
4. Open [http://localhost:5173](http://localhost:5173) in your browser.

## ✨ Key Features

- **AI Lead Gen:** Find companies and decision-makers instantly.
- **Smart Campaigns:** Automated email sequences with A/B testing.
- **Live Call Practice:** Roleplay sales calls with an AI persona.
- **Deal Calculator:** Manage products and calculate commissions in real-time.
- **Training Center:** Onboard staff with interactive courses and quizzes.

## 📂 Project Structure

- `/src` - Source code (handled via root in this build)
- `/components` - React UI components
- `/services` - AI and Database logic
- `/data` - Mock data for demo mode

## 🔗 Repository

Hosted at: [https://github.com/Xandra-Flow/xandra-flow-crm](https://github.com/Xandra-Flow/xandra-flow-crm)