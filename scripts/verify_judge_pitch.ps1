param([Parameter(Mandatory=$true)][string]$DeckPath,[Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
$projectRoot=[IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$destination=[IO.Path]::GetFullPath($OutputDirectory)
if(-not $destination.StartsWith($projectRoot+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Evidence must remain inside AEGIS.'}
New-Item -ItemType Directory -Path $destination -Force | Out-Null
$wasOpen=@(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
$ppt=New-Object -ComObject PowerPoint.Application
$deck=$null
function Inspect-Shape($shape,$slideNumber){
 $rows=@()
 if($shape.Type -eq 6){foreach($child in @($shape.GroupItems)){$rows+=Inspect-Shape $child $slideNumber}}
 if($shape.HasTextFrame -eq -1 -and $shape.TextFrame.HasText -eq -1){
  $bound=[double]$shape.TextFrame2.TextRange.BoundHeight
  $available=[double]$shape.Height-[double]$shape.TextFrame.MarginTop-[double]$shape.TextFrame.MarginBottom
  $rows+=@{slide=$slideNumber;name=$shape.Name;text=$shape.TextFrame.TextRange.Text;left=$shape.Left;top=$shape.Top;width=$shape.Width;height=$shape.Height;boundHeight=$bound;availableHeight=$available;overflow=($bound -gt $available+2)}
 }
 return $rows
}
try{
 $deck=$ppt.Presentations.Open([IO.Path]::GetFullPath($DeckPath),-1,0,0)
 if($deck.Slides.Count -ne 8){throw 'Expected official eight-slide structure.'}
 $slides=@();$allText=@()
 for($i=1;$i -le 8;$i++){
  $slide=$deck.Slides.Item($i)
  $slide.Export((Join-Path $destination "slide-$i.png"),'PNG',1440,810)
  $text=@();foreach($shape in @($slide.Shapes)){$text+=Inspect-Shape $shape $i}
  $allText+=$text
  $slides+=@{slide=$i;text=$text;nativeCharts=@($slide.Shapes | Where-Object {$_.HasChart -eq -1}).Count;nativeTables=@($slide.Shapes | Where-Object {$_.HasTable -eq -1}).Count}
 }
 $combined=($allText.text -join "`n")
 foreach($name in @('Desi Ghee','Saishreek Singh','Apoorv Jha','Noel David')){if(-not $combined.Contains($name)){throw "Missing team field: $name"}}
 $deck.SaveAs((Join-Path $destination 'AEGIS_Desi_Ghee_Judge_Ready.pdf'),32)
 $result=@{status='RENDERED_FOR_REVIEW';source=[IO.Path]::GetFullPath($DeckPath);slides=$slides;overflowWarnings=@($allText | Where-Object {$_.overflow});width=$deck.PageSetup.SlideWidth;height=$deck.PageSetup.SlideHeight;method='Installed Microsoft PowerPoint: all slides opened, exported to PNG and PDF; recursive native text inspection.'}
 $result | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath (Join-Path $destination 'powerpoint-readback.json') -Encoding utf8
 Write-Output "Rendered eight slides; $(@($result.overflowWarnings).Count) native text overflow warnings."
}finally{if($deck){$deck.Close()};if(-not $wasOpen){$ppt.Quit()};[void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($ppt)}
