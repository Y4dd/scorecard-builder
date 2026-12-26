# Makes the files in this folder with the Excel installed on this PC. Everyone in them is invented.
#   powershell -NoProfile -ExecutionPolicy Bypass -File e2e/excel/make.ps1 -OutDir <a full path>
# It starts an Excel of its own and closes only that one.
param([Parameter(Mandatory)][string]$OutDir)
$ErrorActionPreference = 'Stop'
Add-Type -Namespace Win -Name Api -MemberDefinition '[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint id);'
$excel = New-Object -ComObject Excel.Application
[uint32]$mine = 0
[void][Win.Api]::GetWindowThreadProcessId([IntPtr]$excel.Hwnd, [ref]$mine)
try {
  $excel.DisplayAlerts = $false
  $book = $excel.Workbooks.Add()
  $sheet = $book.Worksheets.Item(1)

  # Letters by number, so that this file reads the same in any encoding.
  $e = [char]0xE9; $u = [char]0xFC; $n = [char]0xF1; $quote = [char]0x2019
  # The last cell of the header and Jos$e's role have a line break in them. Siobhan has no rating.
  $rows = @(
    @('name', 'role', 'bonus_opportunity', 'actual_payout', 'Tickets closed', 'Solved first time', "Customer`nrating"),
    @("Zo$([char]0xEB) M${u}ller", 'Support agent', '1250', '1250', '1130', '0.62', '4.1'),
    @("Jos$e N$([char]0xFA)${n}ez", "Support agent`n(part time)", '500', '0', '100', '0.82', '4.7'),
    @("Siobh$([char]0xE1)n O${quote}Brien", 'Lead, evenings', '1000.5', '', '95', '0.7', ''),
    @("Ren$e ""Ren"" Dub$([char]0xE9)", 'Support agent', '500', '500', '122', '0.58', '3.9')
  )
  $sheet.Range('C2:C5').NumberFormat = '$#,##0.00'
  # What the $ button on the Home tab sets.
  $sheet.Range('D2:D5').NumberFormat = '_($* #,##0.00_);_($* (#,##0.00);_($* "-"??_);_(@_)'
  $sheet.Range('E2:E5').NumberFormat = '#,##0'
  $sheet.Range('F2:F5').NumberFormat = '0%'
  $sheet.Range('G2:G5').NumberFormat = '0.0'
  for ($r = 0; $r -lt $rows.Count; $r++) {
    for ($c = 0; $c -lt 7; $c++) {
      $sheet.Range("$([char](65 + $c))$($r + 1)").Formula = $rows[$r][$c]
    }
  }
  # A formatted but empty cell makes Excel write empty columns and rows, as real sheets often do.
  $sheet.Range('I8').NumberFormat = '0%'

  $book.SaveAs((Join-Path $OutDir 'csv-utf8.csv'), 62)
  $book.SaveAs((Join-Path $OutDir 'csv-plain.csv'), 6)
  $book.SaveAs((Join-Path $OutDir 'unicode-text.txt'), 42)
  $book.Close($false)
} finally {
  $excel.Quit()
  [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($excel)
  Wait-Process -Id $mine -Timeout 10 -ErrorAction SilentlyContinue
  if (Get-Process -Id $mine -ErrorAction SilentlyContinue) { Stop-Process -Id $mine -Force }
}
