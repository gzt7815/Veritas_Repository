@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo NBA Trade Lab - Groq startup
echo.
set /p GROQ_API_KEY=Paste your Groq API Key and press Enter: 
set PORT=4174
echo.
node server.mjs
echo.
pause
