param([int]$RootProcess,[string]$Phase,[string]$Variant)
$ErrorActionPreference='Stop'
$root=Get-Process -Id $RootProcess
if($root.ProcessName -notin @('bipovo-evening-lab','bipovo-mini-lab','Bipovo-Reactions-Review','Bipovo-Memory-Review')){throw 'Not a lab process'}
$ids=@($RootProcess)
if ($root.ProcessName -in @('bipovo-mini-lab','Bipovo-Reactions-Review','Bipovo-Memory-Review') -and $Phase -ne 'cabin') {
 Add-Type @'
using System;
using System.Runtime.InteropServices;
public class MiniCheck {
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string cls,IntPtr title);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
}
'@
 $class=if($Variant -eq 'memory'){'BipovoMemoryReviewWidget'}elseif($Variant -eq 'reactions'){'BipovoReactionsReviewWidget'}elseif($Variant -eq 'cpu'){'BipovoNativeMiniCpu'}else{'BipovoNativeMiniLab'}
 $handle=[MiniCheck]::FindWindow($class,[IntPtr]::Zero)
 [uint32]$owner=0
 [void][MiniCheck]::GetWindowThreadProcessId($handle,[ref]$owner)
 if ($owner -ne $RootProcess -or [MiniCheck]::IsWindowVisible($handle) -ne ($Phase -ne 'tray')) {throw "Unexpected native widget visibility $([MiniCheck]::IsWindowVisible($handle)) or owner $owner of $RootProcess handle $handle"}
}
$children=Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'"
do {
  $added=@($children | Where-Object {($_.ParentProcessId -in $ids) -and ($_.ProcessId -notin $ids)} | Select-Object -ExpandProperty ProcessId)
  $ids+=$added
} while ($added.Count)
if($ids.Count -lt 3){throw "Missing WebView2 processes"}
$before=@{}
Get-Process -Id $ids | ForEach-Object {$before[$_.Id]=$_.CPU}
$timer=[Diagnostics.Stopwatch]::StartNew()
$sample=& "$PSScriptRoot\edge-sample.ps1" ($ids -join ',') | ConvertFrom-Json
$elapsed=$timer.Elapsed.TotalSeconds
$cpu=0
$parts=@{}
foreach($p in (Get-Process -Id $ids -ErrorAction SilentlyContinue)){
 $delta=[math]::Max(0.0,($p.CPU-$before[$p.Id]))
 $cpu+=$delta
 $kind='rust'
 if($p.Id -ne $RootProcess){
   $kind='browser'
   if(($children | Where-Object ProcessId -eq $p.Id).CommandLine -match '--type=([a-z-]+)'){$kind=$Matches[1]}
 }
 $parts[$kind]+=$delta
}
foreach($k in @($parts.Keys)){$parts[$k]=[math]::Round(100*$parts[$k]/$elapsed/[Environment]::ProcessorCount,3)}
$sample | Add-Member cpuParts $parts
$sample | Add-Member seconds ([math]::Round($elapsed,2))
$sample | Add-Member cpuPercent ([math]::Round(100*$cpu/$elapsed/[Environment]::ProcessorCount,3))
$pattern='^pid_('+($ids -join '|')+')_'
$gpu=@((Get-Counter '\GPU Process Memory(*)\Total Committed' -ErrorAction SilentlyContinue).CounterSamples | Where-Object InstanceName -Match $pattern)
if($gpu.Count){$sample | Add-Member gpuCommittedMiB ([math]::Round(($gpu|Measure-Object CookedValue -Sum).Sum/1MB,1))}
$sample | ConvertTo-Json -Compress
