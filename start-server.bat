@echo off
cd /d "%~dp0server"
node --env-file=.env index.js
pause
