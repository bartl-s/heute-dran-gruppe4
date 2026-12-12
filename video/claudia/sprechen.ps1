# Erzeugt pro Folie eine WAV-Datei mit einer deutschen Windows-Stimme (offline, kostenlos).
# Standard: «Microsoft Stefan». Andere Stimme: -Stimme Katja (oder Hedda, Karsten).
param([string]$Stimme = 'Stefan', [double]$Tempo = 1.1)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Warte($op, $typ) { $t = $asTask.MakeGenericMethod($typ).Invoke($null, @($op)); $t.Wait(); $t.Result }

$s = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like "*$Stimme*" } | Select-Object -First 1
if (-not $v) { throw "Stimme '$Stimme' ist nicht installiert (Windows-Einstellungen > Zeit und Sprache > Sprache > Deutsch > Sprachausgabe)." }
$s.Voice = $v
$s.Options.SpeakingRate = $Tempo

$texte = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'ton\texte.json') | ConvertFrom-Json
for ($i = 0; $i -lt $texte.Count; $i++) {
  $stream = Warte ($s.SynthesizeTextToStreamAsync($texte[$i])) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
  $n = Warte ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
  $bytes = New-Object byte[] $n; $reader.ReadBytes($bytes)
  [IO.File]::WriteAllBytes((Join-Path $PSScriptRoot ('ton\folie-{0:D2}.wav' -f $i)), $bytes)
}
"$($texte.Count) Tonspuren erzeugt mit $($v.DisplayName)"
