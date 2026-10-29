Option Explicit
Dim WshShell, fso, scriptDir, strElectronPath

Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = scriptDir

strElectronPath = scriptDir & "\node_modules\electron\dist\electron.exe"

If fso.FileExists(strElectronPath) Then
    ' Launch Electron completely silently with NO terminal window
    WshShell.Run """" & strElectronPath & """ .", 0, False
Else
    WshShell.Run "cmd.exe /c npm run electron", 0, False
End If

Set WshShell = Nothing
Set fso = Nothing
