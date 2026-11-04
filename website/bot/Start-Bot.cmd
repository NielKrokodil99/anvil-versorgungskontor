@echo off
chcp 65001 >nul
title Anvil Discord-Testbot
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Bitte Node.js 24 oder neuer von https://nodejs.org/ installieren.
 pause
 exit /b 1
)
node --env-file=bot.env bridge.mjs
pause
