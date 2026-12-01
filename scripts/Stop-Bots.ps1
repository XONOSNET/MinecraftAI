$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
# A durable intent marker stops the watchdog from undoing an operator pause.
'Training bots intentionally disconnected; persistent pilot is independent.' | Set-Content -LiteralPath data/bots-stopped
$headers=@{'X-Lab-Token'=(Get-Content data/api-token -Raw).Trim()}
$null=Invoke-RestMethod http://localhost:8000/world-learning/stop -Method Post -Headers $headers -ContentType 'application/json' -Body '{}' -TimeoutSec 30
$deadline=(Get-Date).AddSeconds(120)
do {
    $state=Invoke-RestMethod 'http://127.0.0.1:8000/status?compact=true' -TimeoutSec 12
    if(!$state.world_learning.enabled -and !$state.world_learning.restore_pending -and $state.world_learning.phase -ne 'stopping'){break}
    if((Get-Date) -ge $deadline){throw 'Learning rollback is still pending; preserving the controller until it finishes.'}
    Start-Sleep -Seconds 1
}while($true)
if(Test-Path -LiteralPath data/bots.pid){
    $taskBotPid=[int](Get-Content -LiteralPath data/bots.pid)
    $taskBotProcess=Get-CimInstance Win32_Process -Filter "ProcessId=$taskBotPid"
    if($taskBotProcess){
        if($taskBotProcess.Name -ne 'node.exe' -or $taskBotProcess.CommandLine -notmatch 'controller[/\\]index\.js'){
            throw 'Saved PID does not identify the training controller; nothing was disconnected.'
        }
        Stop-Process -Id $taskBotPid
        Wait-Process -Id $taskBotPid -Timeout 15 -ErrorAction SilentlyContinue
    }
    Remove-Item -LiteralPath data/bots.pid
}
Write-Host 'Training stopped and bots disconnected. Minecraft, dashboard and persistent pilot remain running.'
