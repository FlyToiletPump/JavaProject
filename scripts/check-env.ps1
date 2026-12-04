$ErrorActionPreference = 'Stop'

function Assert-Command([string]$name, [string]$hint) {
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
        throw "缺少命令 $name。$hint"
    }
}

Assert-Command 'java' '请安装 JDK 17 或更高版本并加入 PATH。'
Assert-Command 'javac' '请安装 JDK 17 或更高版本并加入 PATH。'
Assert-Command 'mvn' '请安装 Maven 3.6+ 并加入 PATH。'

$javaVersionText = (cmd /c "java -version 2>&1") -join "`n"
$javaVersionMatch = [regex]::Match($javaVersionText, '"(\d+)(?:\.(\d+))?')
if (-not $javaVersionMatch.Success) {
    throw "无法识别 JDK 版本：$javaVersionText"
}
$javaMajor = [int]$javaVersionMatch.Groups[1].Value
if ($javaMajor -lt 17) {
    throw "当前 JDK 版本不满足要求：$javaVersionText"
}

$mvnVersionText = (cmd /c "mvn -v 2>&1") -join "`n"
$mvnVersionMatch = [regex]::Match($mvnVersionText, 'Apache Maven (\d+)\.(\d+)')
if (-not $mvnVersionMatch.Success) {
    throw "无法识别 Maven 版本：$mvnVersionText"
}
$mvnMajor = [int]$mvnVersionMatch.Groups[1].Value
$mvnMinor = [int]$mvnVersionMatch.Groups[2].Value
if ($mvnMajor -lt 3 -or ($mvnMajor -eq 3 -and $mvnMinor -lt 6)) {
    throw "当前 Maven 版本不满足要求：$mvnVersionText"
}

Write-Host "JDK: $($javaVersionText.Split("`n")[0].Trim())"
Write-Host "Maven: $($mvnVersionText.Split("`n")[0].Trim())"
Write-Host "环境检查通过：JDK 17+、Maven 3.6+ 已就绪。"
