 import { useEffect, useRef, useState } from "react";
import "./Weather.css";

import search_icon from "../assets/search.png";
import clear_icon from "../assets/clear.png";
import drizzle_icon from "../assets/drizzle.png";
import rain_icon from "../assets/rain.png";
import snow_icon from "../assets/snow.png";
import wind_icon from "../assets/wind.png";
import clouds_icon from "../assets/clouds.png";
import humidity_icon from "../assets/humidity.png";

const Weather = () => {
  const inputRef = useRef(null);

  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [unit, setUnit] = useState("metric");
  const [currentCity, setCurrentCity] = useState("");
  const [bgStyle, setBgStyle] = useState(
    "linear-gradient(45deg, #2f4680, #500ae4)"
  );

  const allIcons = {
    "01d": clear_icon,
    "01n": clear_icon,
    "02d": clouds_icon,
    "02n": clouds_icon,
    "03d": clouds_icon,
    "03n": clouds_icon,
    "04d": drizzle_icon,
    "04n": drizzle_icon,
    "09d": rain_icon,
    "09n": rain_icon,
    "10d": rain_icon,
    "10n": rain_icon,
    "13d": snow_icon,
    "13n": snow_icon,
  };

  const backgroundByWeather = {
    Clear: "linear-gradient(45deg, #fcd34d, #f97316)", // sunny
    Clouds: "linear-gradient(45deg, #94a3b8, #64748b)", // cloudyn
    Rain: "linear-gradient(45deg, #3b82f6, #1e3a8a)", // rainy
    Drizzle: "linear-gradient(45deg, #60a5fa, #1e40af)",
    Snow: "linear-gradient(45deg, #e0f2fe, #bae6fd)", // snowy
    Thunderstorm: "linear-gradient(45deg, #0f172a, #3b82f6)",
    Mist: "linear-gradient(45deg, #6b7280, #9ca3af)",
  };

  const search = async (city) => {
    if (!city) return;

    try {
      setLoading(true);
      setWeatherData(null);
      setError(null);

      const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&units=${unit}&appid=${
        import.meta.env.VITE_APP_ID
      }`;

      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      const icon = allIcons[data.weather[0].icon] || clear_icon;

      setWeatherData({
        humidity: data.main.humidity,
        windSpeed: Math.round(data.wind.speed * (unit === "metric" ? 3.6 : 1)), 
        temperature: Math.round(data.main.temp),
        location: data.name,
        icon: icon,
      });
      setCurrentCity(data.name);

      // Background change
      const mainWeather = data.weather[0].main;
      setBgStyle(
        backgroundByWeather[mainWeather] ||
          "linear-gradient(45deg, #2f4680, #500ae4)"
      );
    } catch (error) {
      console.error("Failed to fetch weather:", error);
      setError("Failed to fetch weather data.");
    } finally {
      setLoading(false);
    }
  };

  const getWeatherByLocation = async (lat, lon) => {
    try {
      setLoading(true);
      setWeatherData(null);
      setError(null);

      const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${unit}&appid=${
        import.meta.env.VITE_APP_ID
      }`;

      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      const icon = allIcons[data.weather[0].icon] || clear_icon;

      setWeatherData({
        humidity: data.main.humidity,
        windSpeed: Math.round(data.wind.speed * (unit === "metric" ? 3.6 : 1)),
        temperature: Math.round(data.main.temp),
        location: data.name,
        icon: icon,
      });
      setCurrentCity(data.name);

      // Background change
      const mainWeather = data.weather[0].main;
      setBgStyle(
        backgroundByWeather[mainWeather] ||
          "linear-gradient(45deg, #2f4680, #500ae4)"
      );
    } catch (error) {
      setError("Failed to fetch location weather.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          getWeatherByLocation(
            position.coords.latitude,
            position.coords.longitude
          );
        },
        () => {
          search("London");
        }
      );
    } else {
      search("London");
    }
  }, [unit]);

  const handleSearch = () => {
    const city = inputRef.current.value.trim();
    if (city) {
      search(city);
    }
  };

  const handleUnitChange = (newUnit) => {
    setUnit(newUnit);
    if (currentCity) {
      search(currentCity);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <div className="weather" style={{ backgroundImage: bgStyle }}>
      <div className="search-bar">
        <input
          ref={inputRef}
          type="text"
          placeholder="Enter city name"
          onKeyDown={handleKeyDown}
        />
        <img src={search_icon} alt="Search" onClick={handleSearch} />
      </div>

      <div className="unit-toggle">
        <button
          className={unit === "metric" ? "active" : ""}
          onClick={() => handleUnitChange("metric")}
        >
          °C
        </button>
        <button
          className={unit === "imperial" ? "active" : ""}
          onClick={() => handleUnitChange("imperial")}
        >
          °F
        </button>
      </div>

      {loading && <div className="spinner"></div>}

      {error && <p className="error-message">{error}</p>}

      {weatherData && !loading && (
        <>
          <img
            src={weatherData.icon}
            alt="Weather Icon"
            className="weather-icon"
          />

          <p className="temperature">
            {weatherData.temperature} {unit === "metric" ? "°C" : "°F"}
          </p>

          <p className="location">{weatherData.location}</p>

          <div className="weather-data">
            <div className="col">
              <img src={humidity_icon} alt="Humidity" />
              <div>
                <p>{weatherData.humidity} %</p>
                <span>Humidity</span>
              </div>
            </div>

            <div className="col">
              <img src={wind_icon} alt="Wind" />
              <div>
                <p>
                  {weatherData.windSpeed} {unit === "metric" ? "km/h" : "mph"}
                </p>
                <span>Wind Speed</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Weather;
