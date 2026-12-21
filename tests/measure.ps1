param([int]$RootProcess)
$ErrorActionPreference='Stop'
function Get-EfirProcesses {
 $ids=@($RootProcess)
 $all=Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'"
 do {
  $added=@($all | Where-Object {($_.ParentProcessId -in $ids) -and ($_.ProcessId -notin $ids)} | Select-Object -ExpandProperty ProcessId)
  $ids+=$added
 }while($added.Count -gt 0)
 Get-Process -Id $ids -ErrorAction SilentlyContinue
}
$initial=@(Get-EfirProcesses)
$cpuStart=@{}
foreach ($part in $initial) { $cpuStart[$part.Id]=$part.CPU }
$timer=[Diagnostics.Stopwatch]::StartNew()
Start-Sleep -Seconds 5
$final=@(Get-EfirProcesses)
$cpu=0
foreach ($part in $final) { if($cpuStart.ContainsKey($part.Id)) { $cpu+=[Math]::Max(0.0,($part.CPU-$cpuStart[$part.Id])) } }
[pscustomobject]@{count=$final.Count;workingMiB=[Math]::Round(($final|Measure-Object -Property WorkingSet64 -Sum).Sum/1MB,1);privateMiB=[Math]::Round(($final|Measure-Object -Property PrivateMemorySize64 -Sum).Sum/1MB,1);cpuPercent=[Math]::Round(100*$cpu/$timer.Elapsed.TotalSeconds/[Environment]::ProcessorCount,3)} | ConvertTo-Json -Compress
