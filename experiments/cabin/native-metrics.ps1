param([int]$RootProcess, [int]$Seconds=10)
$ErrorActionPreference='Stop'
$ids=@($RootProcess)
$children=Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'"
do {
  $added=@($children | Where-Object {($_.ParentProcessId -in $ids) -and ($_.ProcessId -notin $ids)} | Select-Object -ExpandProperty ProcessId)
  $ids+=$added
} while ($added.Count)
if($ids.Count -lt 3){throw "Missing WebView2 processes"}
$before=@{}
Get-Process -Id $ids -ErrorAction SilentlyContinue | ForEach-Object {$before[$_.Id]=$_.CPU}
$ids=@($before.Keys)
if($RootProcess -notin $ids -or $ids.Count -lt 3){throw "Lab closed"}
$timer=[Diagnostics.Stopwatch]::StartNew()
$pattern='^pid_('+($ids -join '|')+')_.*engtype_3d$'
$loads=Get-Counter '\GPU Engine(*)\Utilization Percentage' -SampleInterval 1 -MaxSamples $Seconds -ErrorAction SilentlyContinue |
  ForEach-Object { ($_.CounterSamples | Where-Object InstanceName -Match $pattern | Measure-Object CookedValue -Sum).Sum }
if($timer.Elapsed.TotalSeconds -lt $Seconds){ Start-Sleep -Milliseconds ([int](1000*($Seconds-$timer.Elapsed.TotalSeconds))) }
$processes=Get-Process -Id $ids -ErrorAction SilentlyContinue
$elapsed=$timer.Elapsed.TotalSeconds
$cpu=0
foreach($p in $processes){$cpu+=[Math]::Max(0.0,($p.CPU-$before[$p.Id]))}
[pscustomobject]@{
  seconds=$elapsed
  processes=$processes.Count
  cpu=100*$cpu/$elapsed
  cores=[Environment]::ProcessorCount
  privateMiB=($processes|Measure-Object -Property PrivateMemorySize64 -Sum).Sum/1MB
  workingMiB=($processes|Measure-Object -Property WorkingSet64 -Sum).Sum/1MB
  gpu3d=($loads | Measure-Object -Average).Average
} | ConvertTo-Json -Compress
