import { useCallback, useEffect, useRef, useState } from "react";
import "./Weather.css";

import clearIcon from "../assets/clear.png";
import cloudsIcon from "../assets/clouds.png";
import drizzleIcon from "../assets/drizzle.png";
import humidityIcon from "../assets/humidity.png";
import rainIcon from "../assets/rain.png";
import searchIcon from "../assets/search.png";
import snowIcon from "../assets/snow.png";
import windIcon from "../assets/wind.png";

const API_KEY = import.meta.env.VITE_APP_ID;

const ICONS = {
  "01d": clearIcon,
  "01n": clearIcon,
  "02d": cloudsIcon,
  "02n": cloudsIcon,
  "03d": cloudsIcon,
  "03n": cloudsIcon,
  "04d": drizzleIcon,
  "04n": drizzleIcon,
  "09d": rainIcon,
  "09n": rainIcon,
  "10d": rainIcon,
  "10n": rainIcon,
  "13d": snowIcon,
  "13n": snowIcon,
};

const SCENES = {
  Clear: "clear",
  Clouds: "clouds",
  Rain: "rain",
  Drizzle: "rain",
  Snow: "snow",
  Thunderstorm: "storm",
  Mist: "mist",
  Haze: "mist",
  Fog: "mist",
};

const getIcon = (code) => ICONS[code] || clearIcon;

const getUnitLabels = (unit) => ({
  temp: unit === "metric" ? "C" : "F",
  speed: unit === "metric" ? "km/h" : "mph",
  visibility: unit === "metric" ? "km" : "mi",
});

const formatTime = (timestamp, timezoneOffset = 0) =>
  new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }).format(new Date((timestamp + timezoneOffset) * 1000));

const formatDay = (timestamp, timezoneOffset = 0) =>
  new Intl.DateTimeFormat("en", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date((timestamp + timezoneOffset) * 1000));

const getWeatherBrief = (condition, temp, unit) => {
  const hot = unit === "metric" ? temp >= 30 : temp >= 86;
  const cold = unit === "metric" ? temp <= 10 : temp <= 50;

  if (condition === "Rain" || condition === "Drizzle") {
    return "Carry an umbrella and expect slower commutes.";
  }
  if (condition === "Thunderstorm") {
    return "Storms are possible, so keep outdoor plans flexible.";
  }
  if (condition === "Snow") {
    return "Layer up and watch for slick paths.";
  }
  if (hot) {
    return "Hydrate often and avoid long direct-sun exposure.";
  }
  if (cold) {
    return "A warm outer layer will make the day easier.";
  }
  return "Comfortable conditions for errands, walks, and outdoor time.";
};

const getComfortScore = ({ temperature, humidity, windSpeed }, unit) => {
  const idealTemp = unit === "metric" ? 22 : 72;
  const tempPenalty = Math.abs(temperature - idealTemp) * 1.8;
  const humidityPenalty = Math.abs(humidity - 50) * 0.35;
  const windPenalty = Math.max(windSpeed - 18, 0) * 0.5;
  return Math.max(0, Math.min(100, Math.round(100 - tempPenalty - humidityPenalty - windPenalty)));
};

const groupDailyForecast = (items, timezoneOffset) => {
  const days = new Map();

  items.forEach((item) => {
    const key = new Intl.DateTimeFormat("en-CA", {
      dateStyle: "short",
      timeZone: "UTC",
    }).format(new Date((item.dt + timezoneOffset) * 1000));

    if (!days.has(key)) {
      days.set(key, []);
    }
    days.get(key).push(item);
  });

  return Array.from(days.values())
    .slice(0, 4)
    .map((dayItems) => {
      const representative =
        dayItems.find((item) => item.dt_txt.includes("12:00:00")) || dayItems[0];
      return {
        day: formatDay(representative.dt, timezoneOffset),
        icon: getIcon(representative.weather[0].icon),
        condition: representative.weather[0].main,
        high: Math.round(Math.max(...dayItems.map((item) => item.main.temp_max))),
        low: Math.round(Math.min(...dayItems.map((item) => item.main.temp_min))),
      };
    });
};

const Weather = () => {
  const inputRef = useRef(null);

  const [weatherData, setWeatherData] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [dailyForecast, setDailyForecast] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [unit, setUnit] = useState("metric");
  const [lastQuery, setLastQuery] = useState("London");
  const [recentSearches, setRecentSearches] = useState([]);

  const fetchWeather = useCallback(async ({ city, coords, activeUnit = "metric" }) => {
    if (!city && !coords) return;

    try {
      setLoading(true);
      setError(null);

      const query = coords
        ? `lat=${coords.lat}&lon=${coords.lon}`
        : `q=${encodeURIComponent(city)}`;
      const currentUrl = `https://api.openweathermap.org/data/2.5/weather?${query}&units=${activeUnit}&appid=${API_KEY}`;
      const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?${query}&units=${activeUnit}&appid=${API_KEY}`;

      const [currentResponse, forecastResponse] = await Promise.all([
        fetch(currentUrl),
        fetch(forecastUrl),
      ]);
      const [currentData, forecastData] = await Promise.all([
        currentResponse.json(),
        forecastResponse.json(),
      ]);

      if (!currentResponse.ok) {
        throw new Error(currentData.message || "Unable to find that location.");
      }
      if (!forecastResponse.ok) {
        throw new Error(forecastData.message || "Unable to load forecast.");
      }

      const labels = getUnitLabels(activeUnit);
      const timezoneOffset = currentData.timezone || 0;
      const windSpeed = Math.round(
        activeUnit === "metric" ? currentData.wind.speed * 3.6 : currentData.wind.speed
      );
      const visibility =
        activeUnit === "metric"
          ? `${(currentData.visibility / 1000).toFixed(1)} ${labels.visibility}`
          : `${(currentData.visibility / 1609.34).toFixed(1)} ${labels.visibility}`;
      const currentWeather = currentData.weather[0];
      const parsedWeather = {
        condition: currentWeather.main,
        description: currentWeather.description,
        feelsLike: Math.round(currentData.main.feels_like),
        humidity: currentData.main.humidity,
        icon: getIcon(currentWeather.icon),
        location: `${currentData.name}, ${currentData.sys.country}`,
        pressure: currentData.main.pressure,
        sunrise: formatTime(currentData.sys.sunrise, timezoneOffset),
        sunset: formatTime(currentData.sys.sunset, timezoneOffset),
        temperature: Math.round(currentData.main.temp),
        timezoneOffset,
        visibility,
        windSpeed,
      };

      setWeatherData({
        ...parsedWeather,
        brief: getWeatherBrief(
          parsedWeather.condition,
          parsedWeather.temperature,
          activeUnit
        ),
        comfortScore: getComfortScore(parsedWeather, activeUnit),
      });
      setForecast(
        forecastData.list.slice(0, 8).map((item) => ({
          time: formatTime(item.dt, timezoneOffset),
          icon: getIcon(item.weather[0].icon),
          temperature: Math.round(item.main.temp),
          condition: item.weather[0].main,
        }))
      );
      setDailyForecast(groupDailyForecast(forecastData.list, timezoneOffset));
      setLastQuery(currentData.name);
      setRecentSearches((previous) => [
        currentData.name,
        ...previous.filter((savedCity) => savedCity !== currentData.name),
      ].slice(0, 4));
    } catch (fetchError) {
      setError(fetchError.message || "Failed to fetch weather data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!API_KEY) {
      setError("Missing OpenWeather API key. Add VITE_APP_ID to your .env file.");
      return;
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeather({
            coords: {
              lat: position.coords.latitude,
              lon: position.coords.longitude,
            },
          });
        },
        () => fetchWeather({ city: "London" })
      );
    } else {
      fetchWeather({ city: "London" });
    }
  }, [fetchWeather]);

  const handleSearch = (city = inputRef.current.value.trim()) => {
    if (city) {
      fetchWeather({ city, activeUnit: unit });
      inputRef.current.value = "";
    }
  };

  const handleUnitChange = (newUnit) => {
    if (newUnit === unit) return;
    setUnit(newUnit);
    fetchWeather({ city: lastQuery, activeUnit: newUnit });
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      handleSearch();
    }
  };

  const labels = getUnitLabels(unit);
  const scene = weatherData ? SCENES[weatherData.condition] || "default" : "default";

  return (
    <main className={`weather-dashboard scene-${scene}`}>
      <section className="hero-panel">
        <div className="top-bar">
          <div className="brand-block">
            <span className="eyebrow">Live weather desk</span>
            <h1>Atmos</h1>
          </div>

          <div className="unit-toggle" aria-label="Temperature unit">
            <button
              className={unit === "metric" ? "active" : ""}
              onClick={() => handleUnitChange("metric")}
              type="button"
            >
              C
            </button>
            <button
              className={unit === "imperial" ? "active" : ""}
              onClick={() => handleUnitChange("imperial")}
              type="button"
            >
              F
            </button>
          </div>
        </div>

        <div className="search-bar">
          <input
            ref={inputRef}
            type="text"
            placeholder="Search city"
            onKeyDown={handleKeyDown}
            aria-label="Search city"
          />
          <button type="button" onClick={() => handleSearch()} aria-label="Search weather">
            <img src={searchIcon} alt="" />
          </button>
        </div>

        {recentSearches.length > 0 && (
          <div className="recent-searches" aria-label="Recent searches">
            {recentSearches.map((city) => (
              <button key={city} type="button" onClick={() => handleSearch(city)}>
                {city}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="loading-state">
            <span className="spinner" />
            <p>Updating weather intelligence...</p>
          </div>
        )}

        {error && <p className="error-message">{error}</p>}

        {weatherData && !loading && (
          <div className="current-weather">
            <div className="weather-identity">
              <img src={weatherData.icon} alt={weatherData.condition} />
              <div>
                <p className="condition">{weatherData.description}</p>
                <h2>{weatherData.location}</h2>
                <span>
                  Local time {formatTime(Date.now() / 1000, weatherData.timezoneOffset)}
                </span>
              </div>
            </div>

            <div className="temperature-block">
              <p>
                {weatherData.temperature}
                <span>{labels.temp}</span>
              </p>
              <small>Feels like {weatherData.feelsLike}{labels.temp}</small>
            </div>

            <div className="weather-brief">
              <span>{weatherData.comfortScore}% comfort</span>
              <p>{weatherData.brief}</p>
            </div>
          </div>
        )}
      </section>

      {weatherData && !loading && (
        <section className="detail-grid">
          <div className="metric-card">
            <div>
              <span>Humidity</span>
              <strong>{weatherData.humidity}%</strong>
            </div>
            <img src={humidityIcon} alt="" />
          </div>
          <div className="metric-card">
            <div>
              <span>Wind</span>
              <strong>{weatherData.windSpeed} {labels.speed}</strong>
            </div>
            <img src={windIcon} alt="" />
          </div>
          <div className="metric-card">
            <span>Visibility</span>
            <strong>{weatherData.visibility}</strong>
          </div>
          <div className="metric-card">
            <span>Pressure</span>
            <strong>{weatherData.pressure} hPa</strong>
          </div>
          <div className="metric-card sun-card">
            <span>Sunrise</span>
            <strong>{weatherData.sunrise}</strong>
          </div>
          <div className="metric-card sun-card">
            <span>Sunset</span>
            <strong>{weatherData.sunset}</strong>
          </div>
        </section>
      )}

      {forecast.length > 0 && !loading && (
        <section className="forecast-panel">
          <div className="section-heading">
            <span>Next 24 hours</span>
            <strong>Hourly forecast</strong>
          </div>
          <div className="hourly-strip">
            {forecast.map((item) => (
              <div className="hour-card" key={`${item.time}-${item.condition}`}>
                <span>{item.time}</span>
                <img src={item.icon} alt={item.condition} />
                <strong>{item.temperature}{labels.temp}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {dailyForecast.length > 0 && !loading && (
        <section className="daily-panel">
          <div className="section-heading">
            <span>Planning view</span>
            <strong>4-day outlook</strong>
          </div>
          <div className="daily-list">
            {dailyForecast.map((day) => (
              <div className="daily-row" key={`${day.day}-${day.condition}`}>
                <div>
                  <strong>{day.day}</strong>
                  <span>{day.condition}</span>
                </div>
                <img src={day.icon} alt={day.condition} />
                <p>
                  {day.high}{labels.temp} / {day.low}{labels.temp}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};

export default Weather;
