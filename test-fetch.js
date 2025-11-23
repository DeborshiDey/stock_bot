const yahooFinance = require('yahoo-finance2').default;

async function testFetch() {
    try {
        console.log("Attempting to fetch NIFTY 50 (RELIANCE.NS)...");
        const quote = await yahooFinance.quote('RELIANCE.NS');
        console.log("Success!");
        console.log(quote);
    } catch (error) {
        console.error("Fetch failed:", error.message);
        if (error.errors) {
            console.error("Detailed errors:", JSON.stringify(error.errors, null, 2));
        }
    }
}

testFetch();
