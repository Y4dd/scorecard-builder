/** Gives the person a file. The browser makes it here, and nothing is sent. */
// shortcut: the file stays in memory until the page is closed, let go of it if files ever get large
export function download(name: string, text: string, type = 'application/json') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
}
