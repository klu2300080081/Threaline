@echo off
set "THREADLINE_DATA=%~dp0.threadline-data"
if not exist "%THREADLINE_DATA%" mkdir "%THREADLINE_DATA%"
echo Starting Threadline MongoDB on port 27018. Keep this window open.
"C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe" --dbpath "%THREADLINE_DATA%" --port 27018 --bind_ip 127.0.0.1 --replSet rs0 --logpath "%THREADLINE_DATA%\mongod.log" --logappend
if errorlevel 1 (
    echo MongoDB could not start. See "%THREADLINE_DATA%\mongod.log".
    pause
)