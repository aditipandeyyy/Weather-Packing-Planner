/* ========================================
   WEATHER & PACKING PLANNER - MAIN SCRIPT
   ======================================== */

// Configuration
const CONFIG = {
    API_KEY: '03245bd4b6d037b12768bbf9ad778fce', // User needs to replace with their own OpenWeatherMap API key
    API_BASE: 'https://api.openweathermap.org/data/2.5',
    DEBOUNCE_DELAY: 500,
    LOCAL_STORAGE_KEY: 'weatherSearchHistory'
};

// State
const state = {
    currentWeather: null,
    forecastData: null,
    currentCity: null,
    isCelsius: true,
    isLoading: false
};

// DOM Elements
const elements = {
    cityInput: document.getElementById('cityInput'),
    searchBtn: document.getElementById('searchBtn'),
    geoBtn: document.getElementById('geoBtn'),
    unitToggleCelsius: document.getElementById('unitToggle'),
    unitToggleFahrenheit: document.getElementById('unitToggleFah'),
    errorMessage: document.getElementById('errorMessage'),
    loadingState: document.getElementById('loadingState'),
    weatherContent: document.getElementById('weatherContent'),
    emptyState: document.getElementById('emptyState'),
    cityName: document.getElementById('cityName'),
    weatherDate: document.getElementById('weatherDate'),
    weatherIcon: document.getElementById('weatherIcon'),
    temperature: document.getElementById('temperature'),
    tempUnit: document.getElementById('tempUnit'),
    weatherCondition: document.getElementById('weatherCondition'),
    feelsLike: document.getElementById('feelsLike'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('windSpeed'),
    pressure: document.getElementById('pressure'),
    packingList: document.getElementById('packingList'),
    forecastCards: document.getElementById('forecastCards')
};

/* ========================================
   UTILITY FUNCTIONS
   ======================================== */

/**
 * Debounce function to prevent excessive API calls
 */
function debounce(func, delay) {
    let timeoutId;
    return function debounced(...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => func.apply(this, args), delay);
    };
}

/**
 * Format date to readable string
 */
function formatDate(timestamp) {
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
    });
}

/**
 * Convert Celsius to Fahrenheit
 */
function celsiusToFahrenheit(celsius) {
    return (celsius * 9/5) + 32;
}

/**
 * Get appropriate weather icon emoji
 */
function getWeatherIcon(weatherMain, weatherDescription) {
    const main = weatherMain.toLowerCase();
    const desc = weatherDescription.toLowerCase();
    
    const iconMap = {
        'clear': '☀️',
        'sunny': '☀️',
        'clouds': '☁️',
        'cloudy': '☁️',
        'rain': '🌧️',
        'drizzle': '🌦️',
        'thunderstorm': '⛈️',
        'snow': '❄️',
        'mist': '🌫️',
        'fog': '🌫️',
        'haze': '🌫️',
        'wind': '💨',
        'overcast': '☁️'
    };
    
    for (const [key, icon] of Object.entries(iconMap)) {
        if (main.includes(key) || desc.includes(key)) {
            return icon;
        }
    }
    
    return '🌤️'; // Default icon
}

/**
 * Update dynamic theme colors based on weather conditions
 */
function updateTheme(weatherMain, temperature) {
    const root = document.documentElement;
    
    // Determine theme based on weather condition
    let gradientStart, gradientEnd, accentColor;
    
    const main = weatherMain.toLowerCase();
    
    if (main.includes('rain') || main.includes('drizzle')) {
        // Cool blue for rain
        gradientStart = '#3b82f6';
        gradientEnd = '#1e40af';
        accentColor = '#0284c7';
    } else if (main.includes('thunderstorm')) {
        // Dark purple for storms
        gradientStart = '#6b21a8';
        gradientEnd = '#2d1b4e';
        accentColor = '#9d174d';
    } else if (main.includes('snow')) {
        // Light blue/white for snow
        gradientStart = '#e0f2fe';
        gradientEnd = '#bae6fd';
        accentColor = '#0284c7';
    } else if (main.includes('cloud')) {
        // Gray for cloudy
        gradientStart = '#9ca3af';
        gradientEnd = '#6b7280';
        accentColor = '#4b5563';
    } else if (main.includes('clear') || main.includes('sunny')) {
        // Warm gradient for clear/sunny
        if (temperature > 30) {
            // Hot and sunny - warm orange/yellow
            gradientStart = '#f97316';
            gradientEnd = '#ea580c';
            accentColor = '#d97706';
        } else {
            // Mild sunny - blue sky
            gradientStart = '#06b6d4';
            gradientEnd = '#0891b2';
            accentColor = '#0284c7';
        }
    } else {
        // Default teal
        gradientStart = '#0d9488';
        gradientEnd = '#115e59';
        accentColor = '#059669';
    }
    
    root.style.setProperty('--bg-gradient-start', gradientStart);
    root.style.setProperty('--bg-gradient-end', gradientEnd);
    root.style.setProperty('--accent-color', accentColor);
    
    // Update light accent color based on main accent
    const accentLightMap = {
        '#0284c7': '#e0f2fe',
        '#d97706': '#fef3c7',
        '#059669': '#dcfce7',
        '#9d174d': '#fce7f3',
        '#0891b2': '#cffafe'
    };
    
    const accentLight = accentLightMap[accentColor] || '#f0f4ff';
    root.style.setProperty('--accent-light', accentLight);
}

/* ========================================
   ERROR HANDLING
   ======================================== */

/**
 * Show error message to user
 */
function showError(message) {
    elements.errorMessage.textContent = message;
    elements.errorMessage.style.display = 'block';
    elements.weatherContent.style.display = 'none';
    elements.emptyState.style.display = 'none';
    elements.loadingState.style.display = 'none';
}

/**
 * Clear error message
 */
function clearError() {
    elements.errorMessage.style.display = 'none';
    elements.errorMessage.textContent = '';
}

/**
 * Show loading state
 */
function setLoading(isLoading) {
    state.isLoading = isLoading;
    elements.loadingState.style.display = isLoading ? 'flex' : 'none';
    elements.searchBtn.disabled = isLoading;
    elements.geoBtn.disabled = isLoading;
}

/* ========================================
   API FUNCTIONS
   ======================================== */

/**
 * Fetch weather data from OpenWeatherMap API
 */
async function fetchWeatherData(lat, lon) {
    try {
        setLoading(true);
        clearError();
        
        if (CONFIG.API_KEY === 'demo') {
            showError(
                '⚠️ Demo mode: Replace API_KEY in script.js with your OpenWeatherMap API key. ' +
                'Get one free at https://openweathermap.org/api (takes ~2 minutes)'
            );
            setLoading(false);
            return null;
        }
        
        // Fetch current weather
        const currentResponse = await fetch(
            `${CONFIG.API_BASE}/weather?lat=${lat}&lon=${lon}&appid=${CONFIG.API_KEY}&units=metric`
        );
        
        if (!currentResponse.ok) {
            if (currentResponse.status === 404) {
                throw new Error('City not found. Please check the spelling and try again.');
            } else if (currentResponse.status === 401) {
                throw new Error('Invalid API key. Please check your OpenWeatherMap API key.');
            } else {
                throw new Error(`Weather API error: ${currentResponse.status}`);
            }
        }
        
        const currentData = await currentResponse.json();
        
        // Fetch forecast data
        const forecastResponse = await fetch(
            `${CONFIG.API_BASE}/forecast?lat=${lat}&lon=${lon}&appid=${CONFIG.API_KEY}&units=metric`
        );
        
        if (!forecastResponse.ok) {
            throw new Error('Failed to fetch forecast data');
        }
        
        const forecastData = await forecastResponse.json();
        
        state.currentWeather = currentData;
        state.forecastData = forecastData;
        state.currentCity = currentData.name;
        
        return { currentData, forecastData };
    } catch (error) {
        showError(`Error: ${error.message}`);
        return null;
    } finally {
        setLoading(false);
    }
}

/**
 * Fetch weather by city name
 */
async function fetchWeatherByCity(cityName) {
    try {
        setLoading(true);
        clearError();
        
        if (CONFIG.API_KEY === 'demo') {
            showError(
                '⚠️ Demo mode: Replace API_KEY in script.js with your OpenWeatherMap API key. ' +
                'Get one free at https://openweathermap.org/api (takes ~2 minutes)'
            );
            setLoading(false);
            return null;
        }
        
        // Geocoding API to convert city name to coordinates
        const geoResponse = await fetch(
            `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(cityName)}&limit=1&appid=${CONFIG.API_KEY}`
        );
        
        if (!geoResponse.ok) {
            throw new Error('Failed to fetch city coordinates');
        }
        
        const geoData = await geoResponse.json();
        
        if (!geoData || geoData.length === 0) {
            throw new Error(`City "${cityName}" not found. Please check the spelling.`);
        }
        
        const { lat, lon } = geoData[0];
        return fetchWeatherData(lat, lon);
    } catch (error) {
        showError(`Error: ${error.message}`);
        return null;
    } finally {
        setLoading(false);
    }
}

/* ========================================
   PACKING SUGGESTIONS ENGINE
   ======================================== */

/**
 * Rules-based engine for packing suggestions
 */
function getPackingSuggestions(weatherData, temperature, humidity) {
    const suggestions = [];
    
    // Define packing rules
    const rules = [
        // Weather-based rules
        {
            condition: (w, t, h) => w.toLowerCase().includes('rain') || w.toLowerCase().includes('drizzle'),
            suggestions: [
                { icon: '☔', text: 'Waterproof umbrella' },
                { icon: '🧥', text: 'Water-resistant jacket' },
                { icon: '🥾', text: 'Waterproof shoes or boots' }
            ]
        },
        {
            condition: (w, t, h) => w.toLowerCase().includes('thunderstorm'),
            suggestions: [
                { icon: '⛈️', text: 'Heavy-duty rain jacket' },
                { icon: '☔', text: 'Sturdy umbrella' },
                { icon: '🥾', text: 'Waterproof boots' },
                { icon: '⚠️', text: 'Check weather alerts' }
            ]
        },
        {
            condition: (w, t, h) => w.toLowerCase().includes('snow'),
            suggestions: [
                { icon: '❄️', text: 'Winter coat or parka' },
                { icon: '🧤', text: 'Insulated gloves' },
                { icon: '🧣', text: 'Warm scarf or neck warmer' },
                { icon: '🥾', text: 'Waterproof, insulated boots' },
                { icon: '🎿', text: 'Snow pants' }
            ]
        },
        // Temperature-based rules
        {
            condition: (w, t, h) => t < 0,
            suggestions: [
                { icon: '🧥', text: 'Heavy winter coat' },
                { icon: '🧤', text: 'Insulated gloves' },
                { icon: '🧣', text: 'Scarf and neck warmer' },
                { icon: '🎩', text: 'Winter hat' },
                { icon: '🧦', text: 'Thermal socks' }
            ]
        },
        {
            condition: (w, t, h) => t >= 0 && t < 10,
            suggestions: [
                { icon: '🧥', text: 'Warm jacket or cardigan' },
                { icon: '🧤', text: 'Gloves' },
                { icon: '🧣', text: 'Light scarf' },
                { icon: '🧦', text: 'Warm socks' }
            ]
        },
        {
            condition: (w, t, h) => t >= 10 && t < 20,
            suggestions: [
                { icon: '🧥', text: 'Light jacket or sweater' },
                { icon: '👖', text: 'Long pants recommended' }
            ]
        },
        {
            condition: (w, t, h) => t >= 20 && t < 30,
            suggestions: [
                { icon: '👕', text: 'Light, breathable clothing' },
                { icon: '🕶️', text: 'Sunglasses' }
            ]
        },
        {
            condition: (w, t, h) => t >= 30,
            suggestions: [
                { icon: '👕', text: 'Very light, loose clothing' },
                { icon: '🩳', text: 'Shorts' },
                { icon: '🧴', text: 'High SPF sunscreen' },
                { icon: '🕶️', text: 'Sunglasses' },
                { icon: '🧢', text: 'Hat or cap' },
                { icon: '💧', text: 'Reusable water bottle' }
            ]
        },
        // Humidity-based rules
        {
            condition: (w, t, h) => h > 70,
            suggestions: [
                { icon: '👕', text: 'Breathable, moisture-wicking fabrics' }
            ]
        },
        // Wind-based rules
        {
            condition: (w, t, h) => w.toLowerCase().includes('wind'),
            suggestions: [
                { icon: '💨', text: 'Wind-resistant jacket' },
                { icon: '🧣', text: 'Scarf to protect from wind' }
            ]
        }
    ];
    
    // Apply rules and collect unique suggestions
    const suggestionsSet = new Set();
    
    rules.forEach(rule => {
        if (rule.condition(weatherData, temperature, humidity)) {
            rule.suggestions.forEach(sugg => {
                // Use text as unique key to avoid duplicates
                suggestionsSet.add(JSON.stringify(sugg));
            });
        }
    });
    
    // Convert back from Set to array
    return Array.from(suggestionsSet).map(item => JSON.parse(item));
}

/* ========================================
   RENDERING FUNCTIONS
   ======================================== */

/**
 * Render current weather information
 */
function renderCurrentWeather(currentData) {
    const temp = state.isCelsius 
        ? currentData.main.temp 
        : celsiusToFahrenheit(currentData.main.temp);
    
    const feelsLike = state.isCelsius
        ? currentData.main.feels_like
        : celsiusToFahrenheit(currentData.main.feels_like);
    
    const unit = state.isCelsius ? '°C' : '°F';
    const windUnit = state.isCelsius ? 'm/s' : 'mph';
    const windSpeed = state.isCelsius 
        ? currentData.wind.speed 
        : currentData.wind.speed * 2.237; // Convert m/s to mph
    
    const weatherIcon = getWeatherIcon(
        currentData.weather[0].main,
        currentData.weather[0].description
    );
    
    // Update theme
    updateTheme(currentData.weather[0].main, currentData.main.temp);
    
    // Update DOM
    elements.cityName.textContent = currentData.name + (currentData.sys.country ? `, ${currentData.sys.country}` : '');
    elements.weatherDate.textContent = formatDate(currentData.dt);
    elements.weatherIcon.textContent = weatherIcon;
    elements.temperature.textContent = Math.round(temp);
    elements.tempUnit.textContent = unit;
    elements.weatherCondition.textContent = currentData.weather[0].description
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    
    elements.feelsLike.textContent = `${Math.round(feelsLike)}${unit}`;
    elements.humidity.textContent = `${currentData.main.humidity}%`;
    elements.windSpeed.textContent = `${windSpeed.toFixed(1)} ${windUnit}`;
    elements.pressure.textContent = `${currentData.main.pressure} hPa`;
}

/**
 * Render packing suggestions
 */
function renderPackingSuggestions(weatherData, temperature, humidity) {
    const suggestions = getPackingSuggestions(weatherData.weather[0].main, temperature, humidity);
    
    if (suggestions.length === 0) {
        elements.packingList.innerHTML = '<p class="empty-state">All packed! No special items needed.</p>';
        return;
    }
    
    elements.packingList.innerHTML = suggestions.map((sugg, index) => `
        <label class="packing-item" data-index="${index}">
            <input type="checkbox" class="packing-checkbox">
            <span class="packing-icon">${sugg.icon}</span>
            <span class="packing-text">${sugg.text}</span>
        </label>
    `).join('');
    
    // Add event listeners for checkboxes
    document.querySelectorAll('.packing-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            e.target.closest('.packing-item').classList.toggle('checked', e.target.checked);
        });
    });
}

/**
 * Render 3-day forecast
 */
function renderForecast(forecastData) {
    // Get forecast for next 3 days (1 entry per day at similar time)
    const dailyForecasts = {};
    
    forecastData.list.forEach(item => {
        const date = new Date(item.dt * 1000);
        const dayKey = date.toDateString();
        
        // Keep one entry per day (preferring midday)
        if (!dailyForecasts[dayKey] || new Date(item.dt * 1000).getHours() === 12) {
            dailyForecasts[dayKey] = item;
        }
    });
    
    const days = Object.values(dailyForecasts).slice(0, 3);
    
    elements.forecastCards.innerHTML = days.map((day, index) => {
        const date = new Date(day.dt * 1000);
        const dayName = index === 0 ? 'Tomorrow' : date.toLocaleDateString('en-US', { weekday: 'short' });
        
        const minTemp = state.isCelsius 
            ? Math.round(day.main.temp_min)
            : Math.round(celsiusToFahrenheit(day.main.temp_min));
        
        const maxTemp = state.isCelsius
            ? Math.round(day.main.temp_max)
            : Math.round(celsiusToFahrenheit(day.main.temp_max));
        
        const unit = state.isCelsius ? '°C' : '°F';
        const icon = getWeatherIcon(day.weather[0].main, day.weather[0].description);
        const condition = day.weather[0].main;
        
        return `
            <div class="forecast-card">
                <div class="forecast-day">${dayName}</div>
                <div class="forecast-icon">${icon}</div>
                <div class="forecast-temp">${minTemp}${unit} - ${maxTemp}${unit}</div>
                <div class="forecast-condition">${condition}</div>
            </div>
        `;
    }).join('');
}

/**
 * Display all weather data
 */
function displayWeatherData() {
    if (!state.currentWeather) return;
    
    const temp = state.isCelsius 
        ? state.currentWeather.main.temp
        : celsiusToFahrenheit(state.currentWeather.main.temp);
    
    renderCurrentWeather(state.currentWeather);
    renderPackingSuggestions(state.currentWeather, temp, state.currentWeather.main.humidity);
    renderForecast(state.forecastData);
    
    // Show content, hide empty state and error
    elements.weatherContent.style.display = 'block';
    elements.emptyState.style.display = 'none';
    clearError();
}

/* ========================================
   USER INTERACTIONS
   ======================================== */

/**
 * Handle search button click
 */
async function handleSearch() {
    const city = elements.cityInput.value.trim();
    
    if (!city) {
        showError('Please enter a city name');
        return;
    }
    
    const data = await fetchWeatherByCity(city);
    if (data) {
        displayWeatherData();
        saveSearchHistory(city);
    }
}

/**
 * Handle geolocation
 */
async function handleGeolocation() {
    if (!navigator.geolocation) {
        showError('Geolocation is not supported by your browser');
        return;
    }
    
    setLoading(true);
    
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude, longitude } = position.coords;
            const data = await fetchWeatherData(latitude, longitude);
            if (data) {
                elements.cityInput.value = state.currentCity;
                displayWeatherData();
                saveSearchHistory(state.currentCity);
            }
        },
        (error) => {
            setLoading(false);
            showError(`Geolocation error: ${error.message}`);
        }
    );
}

/**
 * Handle temperature unit toggle
 */
function handleUnitToggle(isCelsius) {
    state.isCelsius = isCelsius;
    
    // Update button states
    elements.unitToggleCelsius.classList.toggle('active', isCelsius);
    elements.unitToggleFahrenheit.classList.toggle('active', !isCelsius);
    
    // Update display if weather data exists
    if (state.currentWeather) {
        displayWeatherData();
    }
}

/**
 * Save search history to localStorage
 */
function saveSearchHistory(city) {
    let history = JSON.parse(localStorage.getItem(CONFIG.LOCAL_STORAGE_KEY) || '[]');
    
    // Remove duplicate if it exists
    history = history.filter(c => c !== city);
    
    // Add to beginning
    history.unshift(city);
    
    // Keep only last 10
    history = history.slice(0, 10);
    
    localStorage.setItem(CONFIG.LOCAL_STORAGE_KEY, JSON.stringify(history));
}

/* ========================================
   EVENT LISTENERS
   ======================================== */

// Search functionality
elements.searchBtn.addEventListener('click', handleSearch);
elements.cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleSearch();
    }
});

// Debounced input (optional live search preview)
const debouncedSearch = debounce(handleSearch, CONFIG.DEBOUNCE_DELAY);

// Geolocation
elements.geoBtn.addEventListener('click', handleGeolocation);

// Unit toggle
elements.unitToggleCelsius.addEventListener('click', () => handleUnitToggle(true));
elements.unitToggleFahrenheit.addEventListener('click', () => handleUnitToggle(false));

/* ========================================
   INITIALIZATION
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {
    // Check if API key is configured
    if (CONFIG.API_KEY === 'demo') {
        console.warn('⚠️ API_KEY not configured. Please add your OpenWeatherMap API key to the CONFIG object.');
    }
    
    // Show empty state on load
    elements.emptyState.style.display = 'flex';
});

/* ========================================
   EXPORT FOR TESTING
   ======================================== */

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        getPackingSuggestions,
        celsiusToFahrenheit,
        getWeatherIcon
    };
}
