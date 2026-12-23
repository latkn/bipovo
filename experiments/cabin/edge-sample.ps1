param([string]$ProcessIds)
$ids = [int[]]$ProcessIds.Split(',')
$pattern = '^pid_(' + ($ids -join '|') + ')_.*engtype_3d$'
$loads = @(Get-Counter '\GPU Engine(*)\Utilization Percentage' -SampleInterval 1 -MaxSamples 7 -ErrorAction SilentlyContinue |
  ForEach-Object {
    $samples = @($_.CounterSamples | Where-Object { $_.InstanceName -match $pattern -and $_.Status -in 0,1 })
    if ($samples.Count) { ($samples | Measure-Object CookedValue -Sum).Sum }
  })
$processes = Get-Process -Id $ids -ErrorAction SilentlyContinue
$resident = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object IDProcess -In $ids
[pscustomobject]@{
  privateMiB=[math]::Round(($processes | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB)
  residentPrivateMiB=$(if($resident){[math]::Round(($resident | Measure-Object WorkingSetPrivate -Sum).Sum / 1MB)})
  gpuSamples=$loads.Count
  gpu3d=$(if($loads.Count){[math]::Round(($loads | Measure-Object -Average).Average,3)})
} | ConvertTo-Json -Compress
