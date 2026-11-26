@echo off

start "UniShare Backend" cmd /k "cd /d C:\Users\HP\OneDrive\Desktop\unishare2\backend && C:\Users\HP\OneDrive\Desktop\unishare2\backend\venv\Scripts\python.exe app.py"

start "UniShare Frontend" cmd /k "cd /d C:\Users\HP\OneDrive\Desktop\unishare2\frontend && npm run dev"

timeout /t 8 /nobreak >nul

start http://localhost:5173/

exit