import { themeCopy } from '../copy/theme.ts'

/** Switches between the theme candidates in src/themes/, for the user to compare (P0-T7). */
// shortcut: the choice lasts until the page is reloaded, delete the menu once a theme is picked
export function ThemeMenu() {
  return (
    <div class="screen-only">
      <label for="theme">{themeCopy.label}</label>
      <select
        id="theme"
        // Firefox would otherwise bring the last choice back on a reload, without its theme.
        autocomplete="off"
        onChange={(event) => {
          document.documentElement.dataset.theme = event.currentTarget.value
        }}
      >
        {Object.entries(themeCopy.names).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </div>
  )
}
