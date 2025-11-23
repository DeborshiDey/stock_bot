const tf = require('@tensorflow/tfjs');
require('@tensorflow/tfjs-backend-cpu'); // Use pure JS CPU backend
const { RSI, MACD, BollingerBands, SMA } = require('technicalindicators');

// Simple LSTM model creation
function createModel(inputShape) {
    const model = tf.sequential();
    model.add(tf.layers.lstm({
        units: 50,
        returnSequences: false,
        inputShape: inputShape
    }));
    model.add(tf.layers.dense({ units: 1 }));
    model.compile({ optimizer: 'adam', loss: 'meanSquaredError' });
    return model;
}

// Prepare data for LSTM (sliding window)
function prepareData(data, windowSize) {
    const X = [];
    const y = [];
    for (let i = 0; i < data.length - windowSize; i++) {
        X.push(data.slice(i, i + windowSize));
        y.push(data[i + windowSize]);
    }
    return {
        inputs: tf.tensor3d(X, [X.length, windowSize, 1]),
        labels: tf.tensor2d(y, [y.length, 1])
    };
}

// Mock training and prediction function
// In a real scenario, this would fetch historical data, train, and predict
async function predictTrend(symbol, historicalPrices) {
    // Basic validation
    if (!historicalPrices || historicalPrices.length < 50) {
        return { direction: 'NEUTRAL', confidence: 0.5, predictedPrice: 0 };
    }

    try {
        const prices = historicalPrices;
        const currentPrice = prices[prices.length - 1];

        // 1. RSI (Relative Strength Index)
        const rsiInput = { values: prices, period: 14 };
        const rsiValues = RSI.calculate(rsiInput);
        const currentRSI = rsiValues[rsiValues.length - 1];

        // 2. MACD (Moving Average Convergence Divergence)
        const macdInput = {
            values: prices,
            fastPeriod: 12,
            slowPeriod: 26,
            signalPeriod: 9,
            SimpleMAOscillator: false,
            SimpleMASignal: false
        };
        const macdValues = MACD.calculate(macdInput);
        const currentMACD = macdValues[macdValues.length - 1];

        // 3. Bollinger Bands
        const bbInput = { period: 20, values: prices, stdDev: 2 };
        const bbValues = BollingerBands.calculate(bbInput);
        const currentBB = bbValues[bbValues.length - 1];

        // 4. SMA (Simple Moving Average) - Trend Confirmation
        const sma50Input = { period: 50, values: prices };
        const sma200Input = { period: 200, values: prices };
        const sma50 = SMA.calculate(sma50Input);
        const sma200 = SMA.calculate(sma200Input);
        const currentSMA50 = sma50[sma50.length - 1];
        const currentSMA200 = sma200[sma200.length - 1];

        // --- Scoring Logic ---
        let score = 0;
        let maxScore = 4; // RSI, MACD, BB, SMA

        // RSI Analysis
        if (currentRSI < 30) score += 1; // Oversold -> Bullish
        else if (currentRSI > 70) score -= 1; // Overbought -> Bearish

        // MACD Analysis
        if (currentMACD && currentMACD.MACD > currentMACD.signal) score += 1; // Bullish Crossover
        else score -= 1;

        // Bollinger Bands Analysis
        if (currentBB) {
            if (currentPrice < currentBB.lower) score += 1; // Dip below lower band -> Buy
            else if (currentPrice > currentBB.upper) score -= 1; // Spike above upper band -> Sell
        }

        // SMA Trend Analysis
        if (currentSMA50 && currentSMA200) {
            if (currentSMA50 > currentSMA200) score += 1; // Golden Cross / Uptrend
            else score -= 1;
        }

        // --- Result Calculation ---
        let direction = 'NEUTRAL';
        let confidence = 0.5;

        if (score > 0) {
            direction = 'BULLISH';
            confidence = 0.5 + (score / maxScore) * 0.45; // Base 0.5 + up to 0.45 (max 0.95)
        } else if (score < 0) {
            direction = 'BEARISH';
            confidence = 0.5 + (Math.abs(score) / maxScore) * 0.45;
        } else {
            direction = 'NEUTRAL';
            confidence = 0.5;
        }

        // Calculate Target Price (Simple projection based on volatility/ATR proxy)
        // Using BB width as a proxy for expected move
        const volatility = currentBB ? (currentBB.upper - currentBB.lower) / currentPrice : 0.02;
        const movePercent = volatility * (confidence);
        const predictedPrice = direction === 'BULLISH'
            ? currentPrice * (1 + movePercent)
            : currentPrice * (1 - movePercent);

        return {
            direction,
            confidence: parseFloat(confidence.toFixed(2)),
            predictedPrice: parseFloat(predictedPrice.toFixed(2))
        };

    } catch (error) {
        console.error(`TA Prediction failed for ${symbol}:`, error.message);
        // Fallback to simple trend if TA fails (e.g. not enough data)
        return { direction: 'NEUTRAL', confidence: 0.5, predictedPrice: historicalPrices[historicalPrices.length - 1] };
    }
}

module.exports = { predictTrend };
