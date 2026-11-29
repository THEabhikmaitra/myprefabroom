Option Explicit
Dim args, i, psArgs, wshShell, fso, repoRoot, psScript
Set args = WScript.Arguments
If args.Count = 0 Then
    WScript.Quit 1
End If

Set fso = CreateObject("Scripting.FileSystemObject")
repoRoot = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))

psScript = args(0)
psArgs = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & psScript & """"

For i = 1 To args.Count - 1
    psArgs = psArgs & " """ & Replace(args(i), """", """""") & """"
Next

Set wshShell = CreateObject("WScript.Shell")
wshShell.CurrentDirectory = repoRoot
wshShell.Run "powershell.exe " & psArgs, 0, True
