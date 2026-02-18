# weathertui

Terminal weather dashboard CLI built with [Ink](https://github.com/vadimdemedes/ink).
Shows today + next days forecast in a compact panel layout.

## Global install

```bash
npm i -g weathertui
# or
bun add -g weathertui
# or
yarn global add weathertui
```

## Usage

```bash
weathertui sofia
```

If location is omitted, default is `New York`.

## Local development

```bash
npm install
npm start -- "San Francisco"
```

## Controls

- `j` / `k` or arrow keys: move selected day
- `l`: edit location inline
- `r`: refresh forecast
- `q` or `Esc`: quit
- While editing location: `Enter` to submit, `Esc` to cancel

## Notes

- Uses Open-Meteo APIs (no API key required).
- Requires Node 20+.
