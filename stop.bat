@echo off
echo Stopping Vite development server on port 5173...

for /f "tokens=5" %%a in ('netstat -aon ^| findstr 5173 ^| findstr LISTENING') do (
    taskkill /f /pid %%a
)

echo Server stopped.
pause
