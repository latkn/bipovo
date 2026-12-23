@echo off
cd /d "%~dp0..\.."
node experiments/cabin/export-physics.mjs --online && node experiments/cabin/play.mjs
if errorlevel 1 pause
