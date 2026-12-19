@echo off
echo EFIR temporary local office on http://127.0.0.1:8787
echo Close this window to stop the server. All local office data is temporary.
"%~dp0efir-server.exe" --memory
if errorlevel 1 pause
