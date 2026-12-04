; Windows firewall rules of the server, so that the other devices of the local network (the web
; client from another computer, the HTPC, the phone) can reach it without depending on the
; prompt Windows shows on its first start, which is easy to dismiss.
;
; - Private and domain networks: any address, as the Windows prompt would allow.
; - Public networks: only the local subnet. Home networks are often classified as public, and
;   this keeps the server unreachable from outside them.
;
; Removed first, so updates (which run the installer again) do not pile them up. netsh needs the
; installer to run elevated (per machine install); otherwise it fails silently and Windows asks
; on the first start, as before.

!macro customInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Seerial Media Server (network)"'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Seerial Media Server (local subnet)"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="Seerial Media Server (network)" dir=in action=allow enable=yes profile=private,domain program="$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="Seerial Media Server (local subnet)" dir=in action=allow enable=yes profile=public remoteip=localsubnet program="$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
!macroend

!macro customUnInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Seerial Media Server (network)"'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Seerial Media Server (local subnet)"'
!macroend
