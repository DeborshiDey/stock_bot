// const yahooFinance = require('yahoo-finance2'); // Removed for ESM compatibility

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

async function scrapeNifty50() {
    const yahooFinanceModule = await import('yahoo-finance2');
    const YahooFinance = yahooFinanceModule.default;
    const yahooFinance = new YahooFinance();
    console.log(`Starting scrape for ${NIFTY_50_SYMBOLS.length} symbols...`);
    const results = [];

    // Process in batches to be polite to the API
    const BATCH_SIZE = 5;
    for (let i = 0; i < NIFTY_50_SYMBOLS.length; i += BATCH_SIZE) {
        const batch = NIFTY_50_SYMBOLS.slice(i, i + BATCH_SIZE);
        const promises = batch.map(async (symbol) => {
            try {
                const quote = await yahooFinance.quote(symbol);
                return {
                    symbol: symbol,
                    name: quote.longName,
                    price: quote.regularMarketPrice,
                    changePercent: quote.regularMarketChangePercent
                };
            } catch (err) {
                console.error(`Failed to fetch ${symbol}: ${err.message}`);
                return null;
            }
        });

        const batchResults = await Promise.all(promises);
        results.push(...batchResults.filter(r => r !== null));
        console.log(`Processed ${Math.min(i + BATCH_SIZE, NIFTY_50_SYMBOLS.length)}/${NIFTY_50_SYMBOLS.length}`);
    }

    console.log("\n--- Scrape Results ---");
    console.table(results);
    console.log(`Successfully scraped ${results.length} stocks.`);

    const fs = require('fs');
    fs.writeFileSync('nifty50_data.json', JSON.stringify(results, null, 2));
    console.log('Data saved to nifty50_data.json');
}

scrapeNifty50();
