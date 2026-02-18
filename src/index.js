#!/usr/bin/env node
const React = require('react');
const {Box, Text, render, useApp, useInput} = require('ink');
const {useEffect, useMemo, useState} = React;

const h = React.createElement;

const WEATHER_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Slight showers',
  81: 'Moderate showers',
  82: 'Violent showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm + hail',
  99: 'Severe thunder + hail'
};

const iconForCode = code => {
  if (code === 0 || code === 1) return 'SUN';
  if (code === 2 || code === 3) return 'CLD';
  if (code === 45 || code === 48) return 'FOG';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'RAIN';
  if (code >= 71 && code <= 77) return 'SNOW';
  if (code === 85 || code === 86) return 'S-SH';
  if (code >= 95 && code <= 99) return 'TSTM';
  return 'MIX';
};

const fromArgs = () => {
  const argText = process.argv.slice(2).join(' ').trim();
  return argText || 'New York';
};

const formatDay = date =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  }).format(new Date(date));

const formatClock = date =>
  new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(date);

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

const pad = (text, width) => {
  const s = String(text);
  if (s.length >= width) return s.slice(0, width);
  return s + ' '.repeat(width - s.length);
};

const sparkline = values => {
  if (!values.length) return '';
  const ticks = '▁▂▃▄▅▆▇█';
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return ticks[3].repeat(values.length);

  return values
    .map(v => {
      const idx = Math.round(((v - min) / (max - min)) * (ticks.length - 1));
      return ticks[clamp(idx, 0, ticks.length - 1)];
    })
    .join('');
};

const meter = (value, max, width) => {
  const safeMax = max <= 0 ? 1 : max;
  const n = clamp(Math.round((value / safeMax) * width), 0, width);
  return '█'.repeat(n) + '.'.repeat(width - n);
};

async function geocode(location) {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', location);
  url.searchParams.set('count', '1');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Geocoding failed (${response.status})`);
  }

  const data = await response.json();
  const hit = data?.results?.[0];
  if (!hit) {
    throw new Error(`No location found for "${location}".`);
  }

  return hit;
}

async function fetchForecast(latitude, longitude) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  );
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', '7');

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Forecast request failed (${response.status})`);
  }

  return response.json();
}

const Panel = ({title, children, width, minHeight}) =>
  h(
    Box,
    {
      borderStyle: 'single',
      borderColor: 'cyan',
      flexDirection: 'column',
      width,
      minHeight,
      paddingX: 1
    },
    title ? h(Text, {color: 'cyan'}, ` ${title} `) : null,
    children
  );

const App = ({initialLocation}) => {
  const {exit} = useApp();
  const columns = process.stdout?.columns ?? 100;
  const [locationQuery, setLocationQuery] = useState(initialLocation);
  const [reloadIndex, setReloadIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draftLocation, setDraftLocation] = useState(initialLocation);
  const [selected, setSelected] = useState(0);
  const [now, setNow] = useState(new Date());
  const [state, setState] = useState({loading: true, error: null, place: null, days: []});

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useInput((input, key) => {
    if (editing) {
      if (key.return) {
        const nextLocation = draftLocation.trim();
        if (nextLocation) {
          setLocationQuery(nextLocation);
          setReloadIndex(prev => prev + 1);
          setSelected(0);
        }
        setEditing(false);
        return;
      }

      if (key.escape) {
        setDraftLocation(locationQuery);
        setEditing(false);
        return;
      }

      if (key.backspace || key.delete) {
        setDraftLocation(prev => prev.slice(0, -1));
        return;
      }

      if (!key.ctrl && !key.meta && input) {
        setDraftLocation(prev => prev + input);
      }

      return;
    }

    if (input === 'q' || key.escape) {
      exit();
      return;
    }

    if (input === 'r') {
      setReloadIndex(prev => prev + 1);
      return;
    }

    if (input === 'l') {
      setDraftLocation(locationQuery);
      setEditing(true);
      return;
    }

    if (input === 'j' || key.downArrow) {
      setSelected(prev => clamp(prev + 1, 0, Math.max(0, state.days.length - 1)));
      return;
    }

    if (input === 'k' || key.upArrow) {
      setSelected(prev => clamp(prev - 1, 0, Math.max(0, state.days.length - 1)));
    }
  });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setState(prev => ({...prev, loading: true, error: null}));
      try {
        const place = await geocode(locationQuery);
        const forecast = await fetchForecast(place.latitude, place.longitude);
        const daily = forecast.daily;

        if (!daily?.time?.length) {
          throw new Error('No daily forecast returned by API.');
        }

        const days = daily.time.map((date, idx) => ({
          date,
          code: daily.weather_code[idx],
          min: daily.temperature_2m_min[idx],
          max: daily.temperature_2m_max[idx],
          precip: daily.precipitation_probability_max?.[idx] ?? 0,
          condition: WEATHER_CODES[daily.weather_code[idx]] ?? `Code ${daily.weather_code[idx]}`
        }));

        if (!cancelled) {
          setState({loading: false, error: null, place, days});
          setSelected(prev => clamp(prev, 0, Math.max(0, days.length - 1)));
        }
      } catch (error) {
        if (!cancelled) {
          setState({loading: false, error: error.message, place: null, days: []});
          setSelected(0);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [locationQuery, reloadIndex]);

  const title = useMemo(() => {
    if (state.place) {
      const region = state.place.admin1 ? `${state.place.admin1}, ` : '';
      return `${state.place.name}, ${region}${state.place.country}`;
    }

    return locationQuery;
  }, [state.place, locationQuery]);

  const selectedDay = state.days[selected] ?? state.days[0];
  const maxTemps = state.days.map(d => d.max);
  const rainMax = Math.max(1, ...state.days.map(d => d.precip));
  const leftWidth = Math.max(34, Math.floor(columns * 0.46));
  const rightWidth = Math.max(34, columns - leftWidth - 1);

  if (editing) {
    return h(
      Box,
      {flexDirection: 'column'},
      h(Text, {color: 'cyanBright'}, `weathertui :: ${formatClock(now)} :: ${title}`),
      h(Panel, {
        title: 'LOCATION INPUT',
        width: Math.max(50, columns)
      }, h(Text, {color: 'yellow'}, `> ${draftLocation}`), h(Text, {color: 'gray'}, 'Enter submit, Esc cancel'))
    );
  }

  if (state.loading) {
    return h(
      Box,
      {flexDirection: 'column'},
      h(Text, {color: 'cyanBright'}, `weathertui :: ${formatClock(now)} :: ${title}`),
      h(Panel, {
        title: 'STATUS',
        width: Math.max(50, columns)
      }, h(Text, {color: 'yellow'}, 'Fetching forecast...'), h(Text, {color: 'gray'}, 'l location | r refresh | q quit'))
    );
  }

  if (state.error) {
    return h(
      Box,
      {flexDirection: 'column'},
      h(Text, {color: 'cyanBright'}, `weathertui :: ${formatClock(now)} :: ${title}`),
      h(Panel, {
        title: 'ERROR',
        width: Math.max(50, columns)
      }, h(Text, {color: 'red'}, state.error), h(Text, {color: 'gray'}, 'l change location | r retry | q quit'))
    );
  }

  return h(
    Box,
    {flexDirection: 'column'},
    h(Text, {color: 'cyanBright'}, `weathertui :: ${formatClock(now)} :: ${title}`),
    h(
      Box,
      {flexDirection: 'row', gap: 1},
      h(
        Panel,
        {
          title: '',
          width: leftWidth,
          minHeight: 13
        },
        h(Text, {color: 'cyan'}, '  DAY          TYPE  RANGE (C)       RAIN '),
        h(Text, {color: 'gray'}, '  ------------ ----- --------------- -----'),
        ...state.days.map((day, idx) => {
          const active = idx === selected;
          const pointer = active ? '>' : ' ';
          const line = `${pointer} ${pad(formatDay(day.date), 12)} ${pad(iconForCode(day.code), 5)} ${pad(`${day.min.toFixed(1)}..${day.max.toFixed(1)}C`, 14)} ${pad(`${day.precip}%`, 5)}`;
          return h(Text, {key: day.date, color: active ? 'greenBright' : 'white'}, line);
        }),
        h(Text, {color: 'gray'}, 'j/k or arrows to select day')
      ),
      h(
        Box,
        {flexDirection: 'column', width: rightWidth},
        h(
          Panel,
          {
            title: '',
            width: rightWidth,
            minHeight: 6
          },
          h(Text, {color: 'cyan'}, '  FIELD         VALUE'),
          h(Text, {color: 'gray'}, '  ------------- --------------------------------'),
          h(Text, {color: 'yellow'}, `  Day           ${iconForCode(selectedDay.code)}  ${formatDay(selectedDay.date)} ${selected === 0 ? '(Today)' : ''}`),
          h(Text, null, `  Condition     ${selectedDay.condition}`),
          h(Text, null, `  Temp range    ${selectedDay.min.toFixed(1)}C -> ${selectedDay.max.toFixed(1)}C`),
          h(Text, null, `  Rain chance   ${selectedDay.precip}% ${meter(selectedDay.precip, 100, 16)}`)
        ),
        h(
          Panel,
          {
            title: 'TRENDS',
            width: rightWidth,
            minHeight: 6
          },
          h(Text, null, `High temp: ${sparkline(maxTemps)}  (${maxTemps.map(v => v.toFixed(0)).join(' ')})`),
          ...state.days.map(day =>
            h(Text, {key: `${day.date}-rain`, color: 'blueBright'}, `${pad(formatDay(day.date), 12)} ${meter(day.precip, rainMax, 14)} ${day.precip}%`)
          )
        )
      )
    ),
    h(Text, {color: 'gray'}, 'l edit location | r refresh | q quit')
  );
};

render(h(App, {initialLocation: fromArgs()}));
