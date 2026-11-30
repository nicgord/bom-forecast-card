# BOM Forecast Card

A compact Home Assistant dashboard card with daily conditions, maximum temperature and a description. Tap the summary to reveal hourly conditions, temperature and wind. Day buttons switch the forecast without opening or closing it.

Designed for the Bureau of Meteorology custom integration. Forecast data stays in Home Assistant; this card does not contact a weather service directly.

## Install

In the Home Assistant Marketplace (HACS on older versions), add `nicgord/bom-forecast-card` as a custom dashboard-card repository and download it. Reload your browser or reset the Companion app frontend cache.

For a manual install, copy `bom-forecast-card.js` into `/config/www/` and register `/local/bom-forecast-card.js?v=1.0.0` as a JavaScript module under dashboard resources.

Add a **BOM Forecast Card** using the card picker or YAML:

```yaml
type: custom:bom-forecast-card
entity: weather.your_location_hourly
daily_entity: weather.your_location
days: 4
default_day: 0
start_hour: 7
end_hour: 22
description_entities:
  - sensor.your_location_extended_text_0
  - sensor.your_location_extended_text_1
  - sensor.your_location_extended_text_2
  - sensor.your_location_extended_text_3
grid_options:
  columns: full
  rows: auto
```

Replace the example entity IDs with your own. Enable extended-text forecast sensors in the BOM integration to show descriptions. The list must be ordered Today, Tomorrow, and subsequent days.

## Options

| Option | Default | Purpose |
| --- | --- | --- |
| `entity` | required | Weather entity supporting hourly forecasts |
| `daily_entity` | optional | Weather entity supporting daily forecasts |
| `description_entities` | `[]` | Ordered daily description sensors |
| `days` | `4` | Number of day buttons, 1–8 |
| `default_day` | `0` | Initially selected day, 0 means today |
| `start_hour` | `7` | First displayed hour, 0–23 |
| `end_hour` | `22` | Last displayed hour, inclusive |

All options are available in the visual card editor. Temperatures and wind use the integration's units. Dates follow Home Assistant's configured time zone. Today's past hours are hidden. Daily forecasts can extend beyond the provider's hourly horizon; those days show a message when expanded.

## Development

No build step or runtime dependencies. Run `npm test` with Node.js to check forecast rendering, date conversion and interactions. The card uses Home Assistant's forecast subscriptions and unsubscribes when removed.
