async function debug() {
    const fs = require('fs');
    const { default: YahooFinance } = await import('yahoo-finance2');
    const yahooFinance = new YahooFinance();

    const keys = Object.keys(yahooFinance);
    const protoKeys = Object.getOwnPropertyNames(Object.getPrototypeOf(yahooFinance));

    fs.writeFileSync('keys.log', `Instance: ${keys.join(', ')}\nPrototype: ${protoKeys.join(', ')}`);
}
debug();
