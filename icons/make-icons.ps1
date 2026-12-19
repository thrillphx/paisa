Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path

function New-PaisaIcon {
  param([int]$Size, [string]$Path, [double]$GlyphRatio = 0.54)
  $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $rect = New-Object System.Drawing.Rectangle(0, 0, $Size, $Size)
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(255, 23, 118, 83), [System.Drawing.Color]::FromArgb(255, 8, 59, 43), 60.0)
  $g.FillRectangle($brush, $rect)
  $glow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(20, 255, 255, 255))
  $g.FillEllipse($glow, [int]($Size * 0.55), [int](-$Size * 0.22), [int]($Size * 0.8), [int]($Size * 0.8))
  $fontSize = [single]($Size * $GlyphRatio)
  $font = New-Object System.Drawing.Font('Segoe UI', $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $fmt = New-Object System.Drawing.StringFormat
  $fmt.Alignment = [System.Drawing.StringAlignment]::Center
  $fmt.LineAlignment = [System.Drawing.StringAlignment]::Center
  $textRect = New-Object System.Drawing.RectangleF(0, [single](-$Size * 0.015), $Size, $Size)
  $cream = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 245, 241, 228))
  $g.DrawString([string][char]0x20B9, $font, $cream, $textRect, $fmt)
  $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $font.Dispose(); $fmt.Dispose(); $brush.Dispose(); $cream.Dispose(); $glow.Dispose()
}

New-PaisaIcon -Size 512 -Path (Join-Path $dir 'icon-512.png')
New-PaisaIcon -Size 192 -Path (Join-Path $dir 'icon-192.png')
New-PaisaIcon -Size 180 -Path (Join-Path $dir 'apple-touch-icon.png')
New-PaisaIcon -Size 512 -Path (Join-Path $dir 'maskable-512.png') -GlyphRatio 0.42
Write-Output "icons done"
