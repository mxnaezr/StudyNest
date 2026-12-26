param([switch]$Online)

Get-Process java -ErrorAction SilentlyContinue | Stop-Process -Force

$root = $PSScriptRoot
$offlineFlag = if ($Online) { @() } else { @("-o") }

$services = @(
  @{ Name = "user-service";     Dir = "user-service" }
  @{ Name = "planner-service";  Dir = "planner-service" }
  @{ Name = "subject-service";  Dir = "subject-service" }
  @{ Name = "session-service";  Dir = "session-service" }
  @{ Name = "task-service";     Dir = "task-service" }
  @{ Name = "feedback-service"; Dir = "feedback-service" }
  @{ Name = "ai-service";       Dir = "ai-service" }
)

foreach ($svc in $services) {
  $dir = Join-Path $root $svc.Dir
  if (-not (Test-Path (Join-Path $dir "mvnw.cmd"))) { continue }

  $cmd = if ($svc.PackageFirst) {
    "cd `"$dir`"; .\mvnw.cmd $($offlineFlag -join ' ') -DskipTests package; .\mvnw.cmd $($offlineFlag -join ' ') spring-boot:run"
  } else {
    "cd `"$dir`"; .\mvnw.cmd $($offlineFlag -join ' ') spring-boot:run"
  }

  Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd
}

$fe = Join-Path $root "frontend"
if (Test-Path (Join-Path $fe "package.json")) {
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$fe`"; npx expo start --web --port 8088 --clear"
}
