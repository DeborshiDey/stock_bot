# NiftyView AI - Trading Bot

A real-time Nifty 50 stock tracking and analysis platform with AI-powered predictions and technical analysis.

## Features

- 📊 Real-time Nifty 50 stock data visualization
- 🤖 AI-powered trend predictions using TensorFlow.js
- 📈 Technical analysis with RSI, MACD, Bollinger Bands, and Moving Averages
- 💹 Interactive TradingView-style charts
- 📱 Responsive, premium UI design
- 🔄 Market status tracking (IST timezone)

## Tech Stack

- **Frontend**: HTML, CSS, JavaScript with Lightweight Charts
- **Backend**: Node.js, Express
- **Data Source**: Yahoo Finance API
- **ML/AI**: TensorFlow.js with technical indicators

## Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/DeborshiDey/stock_bot.git
   cd stock_bot
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the server**
   ```bash
   node server.js
   ```

4. **Access the application**
   Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

## Project Structure

- `server.js` - Express server with API endpoints
- `app.js` - Frontend application logic
- `ml-model.js` - TensorFlow.js AI prediction model
- `analyze-stocks.js` - Technical analysis engine
- `index.html` - Main application interface
- `style.css` - Premium UI styling

## API Endpoints

- `GET /api/stocks` - Fetch all Nifty 50 stocks
- `GET /api/market-status` - Get current market status
- `GET /api/history/:symbol` - Get historical data for a symbol
- `GET /api/predict/:symbol` - Get AI prediction for a symbol

## Usage

The application automatically fetches and caches Nifty 50 stock data on startup. The cache is refreshed periodically to ensure data accuracy.

- Click on any stock in the watchlist to view its chart
- Use timeframe buttons (1D, 1W, 1M, etc.) to adjust the view
- View AI predictions and technical analysis in the right panel

## License

ISC
