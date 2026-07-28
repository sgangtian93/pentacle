@echo off
chcp 65001 > nul
echo 開発サーバー(ポート5173)を停止しています...

for /f "tokens=5" %%a in ('netstat -aon ^| findstr 5173') do (
    taskkill /f /pid %%a
)

echo サーバーを停止しました。
pause
