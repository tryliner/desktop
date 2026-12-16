#ifndef AppSource
  #error AppSource must point to the staged Liner files
#endif
#ifndef AppVersion
  #error AppVersion must be the Liner package version
#endif

[Setup]
; keep the preview separate from the Electron install, including its shortcut
AppId=LinerGPUI
AppName=Liner GPUI
AppVersion={#AppVersion}
AppPublisher=Liner
DefaultDirName={localappdata}\Programs\Liner GPUI
UninstallDisplayIcon={app}\liner.exe
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
DisableDirPage=yes
UsePreviousAppDir=no
SetupMutex=LinerGPUISetup
CloseApplications=no
RestartApplications=no
Compression=lzma2
SolidCompression=yes
OutputBaseFilename=LinerPayload

[Files]
Source: "{#AppSource}\liner.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#AppSource}\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#AppSource}\Montserrat-OFL.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#AppSource}\Inter-OFL.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\Liner GPUI"; Filename: "{app}\liner.exe"; WorkingDir: "{app}"

[Code]
var
  LastPercent: Integer;

procedure CurInstallProgressChanged(CurProgress, MaxProgress: Integer);
var
  Percent: Integer;
begin
  if MaxProgress <= 0 then Exit;
  { the launcher owns 100% after setup exits successfully }
  Percent := (Int64(CurProgress) * 99) div MaxProgress;
  if Percent > LastPercent then begin
    if SaveStringToFile(ExpandConstant('{src}\progress.txt'),
        AnsiString(IntToStr(Percent) + #13#10), True) then
      LastPercent := Percent;
  end;
end;
