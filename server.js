const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs').promises;

const app = express();
const PORT = 3000;
const CACHE_FILE = 'nifty50_cache.json';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Nifty 50 Symbols
const NIFTY_50_SYMBOLS = [
    "RELIANCE.NS", "HDFCBANK.NS", "ICICIBANK.NS", "INFY.NS", "TCS.NS",
    "ITC.NS", "L&T.NS", "AXISBANK.NS", "KOTAKBANK.NS", "SBIN.NS",
    "BHARTIARTL.NS", "BAJFINANCE.NS", "ASIANPAINT.NS", "MARUTI.NS", "HCLTECH.NS",
    "TITAN.NS", "SUNPHARMA.NS", "ULTRACEMCO.NS", "BAJAJFINSV.NS", "NESTLEIND.NS",
    "WIPRO.NS", "M&M.NS", "TATASTEEL.NS", "POWERGRID.NS", "JSWSTEEL.NS",
    "NTPC.NS", "HINDUNILVR.NS", "GRASIM.NS", "COALINDIA.NS", "ADANIENT.NS",
    "ADANIPORTS.NS", "TATAMOTORS.NS", "DIVISLAB.NS", "DRREDDY.NS", "EICHERMOT.NS",
    "CIPLA.NS", "ONGC.NS", "BPCL.NS", "HEROMOTOCO.NS", "BRITANNIA.NS",
    "TECHM.NS", "HINDALCO.NS", "INDUSINDBK.NS", "APOLLOHOSP.NS", "SBILIFE.NS",
    "TATACONSUM.NS", "UPL.NS", "BAJAJ-AUTO.NS"
];

// Helper to get market status
function getMarketStatus() {
    const now = new Date();
    const istTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
    const day = istTime.getDay();
    const hours = istTime.getHours();
    const minutes = istTime.getMinutes();
    const timeInMinutes = hours * 60 + minutes;

    const marketOpen = 9 * 60 + 15;
    const marketClose = 15 * 60 + 30;

    if (day === 0 || day === 6) return { isOpen: false, session: 'CLOSED' };
    if (timeInMinutes >= marketOpen && timeInMinutes <= marketClose) return { isOpen: true, session: 'OPEN' };
    return { isOpen: false, session: 'CLOSED' };
}

app.get('/api/market-status', (req, res) => {
    res.json(getMarketStatus());
});

// --- EOD Data Strategy ---

let dataCache = {};

async function prefetchAndCacheData() {
    console.log("Starting EOD Data Prefetch...");
    const { default: YahooFinance } = await import('yahoo-finance2');
    const yahooFinance = new YahooFinance();

    const cache = {};

    // Process in chunks to be nice to the API
    const chunkSize = 5;
    for (let i = 0; i < NIFTY_50_SYMBOLS.length; i += chunkSize) {
        const chunk = NIFTY_50_SYMBOLS.slice(i, i + chunkSize);
        await Promise.all(chunk.map(async (symbol) => {
            try {
                // Fetch 1 year of daily data
                const queryOptions = { period1: '2023-01-01', interval: '1d' };
                const startDate = new Date();
                startDate.setFullYear(startDate.getFullYear() - 1);
                queryOptions.period1 = startDate.toISOString().split('T')[0];

                const result = await yahooFinance.chart(symbol, queryOptions);

                if (result && result.quotes && result.quotes.length > 0) {
                    const cleanSymbol = symbol.replace('.NS', '');
                    const lastQuote = result.quotes[result.quotes.length - 1];
                    const prevQuote = result.quotes[result.quotes.length - 2] || lastQuote;

                    cache[cleanSymbol] = {
                        info: {
                            symbol: cleanSymbol,
                            name: result.meta.symbol, // Ideally fetch longName separately, but this works for now
                            price: lastQuote.close,
                            change: lastQuote.close - prevQuote.close,
                            changePercent: ((lastQuote.close - prevQuote.close) / prevQuote.close) * 100,
                            volume: lastQuote.volume
                        },
                        history: result.quotes.map(q => ({
                            time: q.date.toISOString().split('T')[0],
                            open: q.open,
                            high: q.high,
                            low: q.low,
                            close: q.close,
                            volume: q.volume
                        }))
                    };
                    console.log(`Fetched ${cleanSymbol}`);
                }
            } catch (err) {
                console.error(`Failed to fetch ${symbol}:`, err.message);
            }
        }));
        // Small delay between chunks
        await new Promise(r => setTimeout(r, 1000));
    }

    dataCache = cache;
    await fs.writeFile(CACHE_FILE, JSON.stringify(cache, null, 2));
    console.log("EOD Data Prefetch Complete. Cache saved.");
}

// Load cache on startup
async function loadCache() {
    try {
        const data = await fs.readFile(CACHE_FILE, 'utf8');
        dataCache = JSON.parse(data);
        console.log("Loaded data from local cache.");
    } catch (err) {
        console.log("No local cache found, starting prefetch...");
        await prefetchAndCacheData();
    }
}

app.get('/api/stocks', (req, res) => {
    const stocks = Object.values(dataCache).map(d => d.info);
    if (stocks.length === 0) {
        // Fallback if cache is empty (e.g. first run failing)
        return res.status(503).json({ error: 'Data is loading...' });
    }
    res.json(stocks);
});

app.get('/api/history/:symbol', (req, res) => {
    const { symbol } = req.params;
    const data = dataCache[symbol];
    if (data) {
        res.json(data.history);
    } else {
        res.status(404).json({ error: 'Symbol not found in cache' });
    }
});

const { predictTrend } = require('./ml-model');

app.get('/api/predict/:symbol', async (req, res) => {
    const { symbol } = req.params;
    const data = dataCache[symbol];

    if (data && data.history) {
        try {
            const historicalPrices = data.history.map(h => h.close);
            const prediction = await predictTrend(symbol, historicalPrices);
            res.json(prediction);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: 'Prediction failed' });
        }
    } else {
        res.status(404).json({ error: 'Symbol not found in cache' });
    }
});

app.listen(PORT, async () => {
    console.log(`Server running on http://localhost:${PORT}`);
    await loadCache();
});
