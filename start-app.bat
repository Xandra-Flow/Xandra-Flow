@echo off
title React App Launcher

REM =================================================================
REM 1. Check for Node.js Installation
REM =================================================================
echo.
echo Checking for Node.js...
node -v >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERROR: Node.js is not installed or not in your system's PATH.
    echo.
    echo Please install Node.js from https://nodejs.org/ and run this script again.
    echo.
    pause
    exit /b 1
)

echo Node.js is found.
node -v
echo.

REM =================================================================
REM 2. Navigate to Project Directory
REM =================================================================
PUSHD "%~dp0"
echo Current directory: %CD%
echo.

REM =================================================================
REM 3. Check for and Install Dependencies
REM =================================================================
IF NOT EXIST "node_modules" (
    echo 'node_modules' folder not found. Installing dependencies...
    call npm install
    echo.
    echo Dependencies installed.
) ELSE (
    echo Dependencies are already installed.
)
echo.

REM =================================================================
REM 4. Build the App, then Start the Development Server
REM =================================================================
echo Step 1: Building the application for production...
call npm run build
echo.
echo Step 2: Build complete. Starting the development server...
echo Your app should open at http://localhost:5173 (or similar).
echo Press CTRL+C in this window to stop the server.
echo.
call npm run dev

REM =================================================================
REM 5. Keep Window Open
REM =================================================================
echo.
echo Development server has been stopped.
pause