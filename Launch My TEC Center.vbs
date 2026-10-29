Option Explicit

Dim WshShell, fso, strCurrentDir, strElectronPath

Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Get project directory where this launcher is located
strCurrentDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = strCurrentDir

strElectronPath = strCurrentDir & "\node_modules\electron\dist\electron.exe"

If fso.FileExists(strElectronPath) Then
    ' Launch Electron completely silently with NO console window (0 = hide window, False = don't wait)
    WshShell.Run """" & strElectronPath & """ .", 0, False
Else
    ' Fallback to cmd npm start if electron binary not found
    WshShell.Run "cmd.exe /c npm run electron", 0, False
End If
