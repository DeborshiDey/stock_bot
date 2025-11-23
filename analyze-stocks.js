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

// Technical Analysis Functions
function calculateEMA(prices, period) {
    const k = 2 / (period + 1);
    let emaArray = [prices[0]];
    for (let i = 1; i < prices.length; i++) {
        emaArray.push(prices[i] * k + emaArray[i - 1] * (1 - k));
    }
    return emaArray;
}

function calculateRSI(prices, period = 14) {
    let gains = 0;
    let losses = 0;

    // First RSI calculation
    for (let i = 1; i <= period; i++) {
        const change = prices[i] - prices[i - 1];
        if (change > 0) gains += change;
        else losses += Math.abs(change);
    }

    let avgGain = gains / period;
    let avgLoss = losses / period;
    let rsiArray = [];

    // Fill initial empty values
    for (let i = 0; i < period; i++) rsiArray.push(null);

    let rs = avgGain / avgLoss;
    rsiArray.push(100 - (100 / (1 + rs)));

    // Subsequent calculations
    for (let i = period + 1; i < prices.length; i++) {
        const change = prices[i] - prices[i - 1];
        let gain = change > 0 ? change : 0;
        let loss = change < 0 ? Math.abs(change) : 0;

        avgGain = (avgGain * (period - 1) + gain) / period;
        avgLoss = (avgLoss * (period - 1) + loss) / period;

        rs = avgGain / avgLoss;
        rsiArray.push(100 - (100 / (1 + rs)));
    }
    return rsiArray;
}

async function analyzeStocks() {
    const fs = require('fs');
    // Clear previous log
    fs.writeFileSync('debug_trace.log', '');
    const log = (msg) => fs.appendFileSync('debug_trace.log', msg + '\n');

    log('Script started');

    const { default: YahooFinance } = await import('yahoo-finance2');
    log(`Class keys: ${Object.keys(YahooFinance).join(', ')}`);
    const yahooFinance = new YahooFinance();
    log('YahooFinance instantiated');

    console.log(`Starting analysis for ${NIFTY_50_SYMBOLS.length} stocks...`);

    const results = [];
    const BATCH_SIZE = 5;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 500);
    const queryOptions = { period1: startDate.toISOString().split('T')[0], interval: '1d' };

    // Process ALL symbols
    for (let i = 0; i < NIFTY_50_SYMBOLS.length; i += BATCH_SIZE) {
        const batch = NIFTY_50_SYMBOLS.slice(i, i + BATCH_SIZE);
        log(`Processing batch: ${batch.join(', ')}`);

        const promises = batch.map(async (symbol) => {
            log(`Inside map for ${symbol}`);
            try {
                log(`Fetching chart for ${symbol}`);
                const result = await yahooFinance.chart(symbol, queryOptions);
                const historical = result.quotes;
                log(`Fetched chart for ${symbol}: ${historical ? historical.length : 'null'}`);

                if (!historical || historical.length < 200) {
                    log(`Skipping ${symbol}: Insufficient history`);
                    return null;
                }

                const closes = historical.map(h => h.close);
                const currentPrice = closes[closes.length - 1];

                const ema200Array = calculateEMA(closes, 200);
                const ema200 = ema200Array[ema200Array.length - 1];

                const rsiArray = calculateRSI(closes, 14);
                const rsi = rsiArray[rsiArray.length - 1];

                let signal = 'NEUTRAL';
                if (currentPrice > ema200 && rsi < 40) signal = 'BUY';
                else if (currentPrice < ema200 && rsi > 70) signal = 'SELL';

                log(`${symbol}: Price=${currentPrice.toFixed(2)}, EMA=${ema200.toFixed(2)}, RSI=${rsi.toFixed(2)}, Signal=${signal}`);

                return {
                    symbol,
                    price: currentPrice.toFixed(2),
                    ema200: ema200.toFixed(2),
                    rsi: rsi.toFixed(2),
                    signal
                };
            } catch (err) {
                log(`Error analyzing ${symbol}: ${err.message}`);
                return null;
            }
        });

        const batchResults = await Promise.all(promises);
        results.push(...batchResults.filter(r => r !== null));
        console.log(`Processed ${Math.min(i + BATCH_SIZE, NIFTY_50_SYMBOLS.length)}/${NIFTY_50_SYMBOLS.length}`);
    }
    log('Finished loop');

    const opportunities = results.filter(r => r.signal !== 'NEUTRAL');

    console.log("\n--- TRADING OPPORTUNITIES ---");
    if (opportunities.length > 0) {
        console.table(opportunities);
    } else {
        console.log("No stocks matched the criteria.");
    }

    fs.writeFileSync('analysis_results.json', JSON.stringify(results, null, 2));
    console.log('\nFull analysis saved to analysis_results.json');
}

analyzeStocks();
