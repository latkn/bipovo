; Keep the legacy Run value name so Windows retains the user's disabled state.
!macro NSIS_HOOK_POSTINSTALL
  Push $0
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "EFIR"
  ${If} $0 == '"$INSTDIR\efir.exe" --tray'
  ${OrIf} $0 == '$INSTDIR\efir.exe --tray'
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "EFIR" '"$INSTDIR\Bipovo.exe" --tray'
  ${EndIf}
  Pop $0
!macroend
