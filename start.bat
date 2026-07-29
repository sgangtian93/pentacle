@echo off
cd /d "%~dp0"

if not exist package.json (
    for /f "delims=" %%I in ('powershell -NoProfile -Command "Get-ChildItem -Path 'C:\Users\os-27\Game' -Recurse -Filter 'package.json' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty DirectoryName"') do (
        if exist "%%I\package.json" cd /d "%%I"
    )
)

if not exist package.json (
    echo [ERROR] Could not locate package.json.
    echo Current Directory: %CD%
    echo.
    echo Please make sure you are running start.bat inside the project folder,
    echo or use a Shortcut if launching from Desktop.
    echo.
    pause
    exit /b 1
)

echo ==========================================
echo  Starting PENTACLE III Dev Server...
echo ==========================================

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js and try again.
    pause
    exit /b 1
)

if not exist node_modules (
    echo node_modules not found. Installing packages...
    call npm install
) else (
    echo node_modules already exists. Skipping installation.
)

echo Starting development server (accessible via mobile)...
call npm run dev -- --host --open

pause