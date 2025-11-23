// TradingView-like App Logic

class TradingApp {
    constructor() {
        this.chart = null;
        this.candleSeries = null;
        this.currentSymbol = 'NIFTY 50';
        this.stocks = [];
        this.marketStatus = { isOpen: false };
    }

    async initialize() {
        if (typeof LightweightCharts === 'undefined') {
            console.error('LightweightCharts library not loaded!');
            return;
        }
        this.initChart();
        this.initEventListeners();
        this.renderWatchlist(); // Show loading state immediately
        await this.fetchMarketStatus();
        await this.fetchStocks();
        this.startUpdates();
    }

    initChart() {
        const chartContainer = document.getElementById('tvChartContainer');
        this.chart = LightweightCharts.createChart(chartContainer, {
            width: chartContainer.clientWidth,
            height: chartContainer.clientHeight,
            layout: {
                background: { type: 'solid', color: 'transparent' }, // Transparent for glass effect
                textColor: '#94a3b8',
            },
            grid: {
                vertLines: { color: 'rgba(255, 255, 255, 0.05)' },
                horzLines: { color: 'rgba(255, 255, 255, 0.05)' },
            },
            crosshair: {
                mode: LightweightCharts.CrosshairMode.Normal,
            },
            rightPriceScale: {
                borderColor: 'rgba(255, 255, 255, 0.1)',
            },
            timeScale: {
                borderColor: 'rgba(255, 255, 255, 0.1)',
            },
        });

        this.candleSeries = this.chart.addCandlestickSeries({
            upColor: '#10b981',
            downColor: '#ef4444',
            borderVisible: false,
            wickUpColor: '#10b981',
            wickDownColor: '#ef4444',
        });

        // Resize chart on window resize
        window.addEventListener('resize', () => {
            this.chart.applyOptions({
                width: chartContainer.clientWidth,
                height: chartContainer.clientHeight,
            });
        });
    }

    initEventListeners() {
        // Timeframe Selectors
        document.querySelectorAll('.time-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.handleTimeframe(e.target.textContent);
            });
        });

        // Search Bar
        const searchInput = document.querySelector('.search-bar input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.toLowerCase();
                this.renderWatchlist(query);
            });
        }

        // Sidebar Navigation
        document.querySelectorAll('.sidebar-nav li').forEach(item => {
            item.addEventListener('click', () => {
                // Update active state
                document.querySelectorAll('.sidebar-nav li').forEach(li => li.classList.remove('active'));
                item.classList.add('active');

                // Feedback for non-functional items
                const text = item.querySelector('span').textContent;
                if (text !== 'Dashboard') {
                    alert(`${text} feature is coming soon!`);
                }
            });
        });
    }

    handleTimeframe(period) {
        if (!this.chart || !this.candleSeries || !this.currentDataLength) return;

        const timeScale = this.chart.timeScale();

        let barsToView;
        switch (period) {
            case '1D':
                barsToView = 5; // Context
                break;
            case '1W':
                barsToView = 10; // A bit more than 7 for padding
                break;
            case '1M':
                barsToView = 30;
                break;
            case '1Y':
            default:
                timeScale.fitContent();
                return;
        }

        // Zoom to the last 'barsToView' bars
        // Logical indices: 0 is the first bar, length-1 is the last.
        // We want from: length - barsToView, to: length
        // Adding a small buffer to 'to' (e.g. +1) keeps the last candle away from the edge.

        timeScale.setVisibleLogicalRange({
            from: this.currentDataLength - barsToView,
            to: this.currentDataLength + 1
        });
    }

    async fetchMarketStatus() {
        try {
            const response = await fetch('/api/market-status');
            this.marketStatus = await response.json();
            this.updateMarketStatusUI();
        } catch (error) {
            console.error('Error fetching market status:', error);
        }
    }

    updateMarketStatusUI() {
        const dot = document.getElementById('statusDot');
        const text = document.getElementById('statusText');

        if (this.marketStatus.isOpen) {
            dot.className = 'status-dot open';
            text.textContent = 'Market Open';
        } else {
            dot.className = 'status-dot closed';
            text.textContent = 'Market Closed';
        }
    }

    async fetchStocks() {
        try {
            const response = await fetch('/api/stocks');

            if (response.status === 503) {
                console.log('Server is loading data, retrying in 2s...');
                setTimeout(() => this.fetchStocks(), 2000);
                return;
            }

            if (!response.ok) throw new Error('Network response was not ok');

            this.stocks = await response.json();

            if (!Array.isArray(this.stocks)) {
                console.error('Expected array of stocks, got:', this.stocks);
                return;
            }

            this.renderWatchlist();
            this.renderTicker();

            // Load first stock if not already loaded
            if (this.stocks.length > 0 && this.currentSymbol === 'NIFTY 50') {
                this.loadStock(this.stocks[0].symbol);
            }
        } catch (error) {
            console.error('Error fetching stocks:', error);
            // Retry on error too
            setTimeout(() => this.fetchStocks(), 5000);
        }
    }

    renderWatchlist(query = '') {
        const watchlist = document.getElementById('watchlist');
        watchlist.innerHTML = '';

        if (this.stocks.length === 0) {
            watchlist.innerHTML = `
                <div style="padding: 40px 20px; text-align: center; color: var(--text-secondary);">
                    <div style="margin-bottom: 10px;"><i class="ri-loader-4-line ri-spin" style="font-size: 24px;"></i></div>
                    <div>Loading market data...</div>
                    <div style="font-size: 0.8rem; margin-top: 5px; opacity: 0.7;">This may take a moment</div>
                </div>`;
            return;
        }

        const filteredStocks = this.stocks.filter(stock =>
            stock.symbol.toLowerCase().includes(query) ||
            stock.name.toLowerCase().includes(query)
        );

        if (filteredStocks.length === 0) {
            watchlist.innerHTML = `
                <div style="padding: 20px; text-align: center; color: var(--text-secondary);">
                    No stocks found matching "${query}"
                </div>`;
            return;
        }

        filteredStocks.forEach(stock => {
            const item = document.createElement('div');
            item.className = `watchlist-item ${stock.symbol === this.currentSymbol ? 'active' : ''}`;
            item.onclick = () => this.loadStock(stock.symbol);

            const changeClass = stock.change >= 0 ? 'positive' : 'negative';
            const changeSign = stock.change >= 0 ? '+' : '';
            const changeColor = stock.change >= 0 ? 'var(--up-color)' : 'var(--down-color)';

            item.innerHTML = `
                <div class="item-info">
                    <div class="item-symbol">${stock.symbol}</div>
                    <div class="item-name">${stock.name}</div>
                </div>
                <div class="item-price">
                    <div>${stock.price.toFixed(2)}</div>
                    <div class="item-change" style="color: ${changeColor}">${changeSign}${stock.changePercent.toFixed(2)}%</div>
                </div>
            `;
            watchlist.appendChild(item);
        });
    }

    renderTicker() {
        const ticker = document.getElementById('tickerTape');
        ticker.innerHTML = '';

        // Duplicate list for seamless scrolling
        const tickerStocks = [...this.stocks, ...this.stocks].slice(0, 20);

        tickerStocks.forEach(stock => {
            const item = document.createElement('div');
            item.className = 'ticker-item';
            item.style.cursor = 'pointer'; // Make it look clickable
            item.onclick = () => this.loadStock(stock.symbol); // Add click handler

            const changeClass = stock.change >= 0 ? 'positive' : 'negative';
            const changeSign = stock.change >= 0 ? '+' : '';

            item.innerHTML = `${stock.symbol} <span class="${changeClass}">${changeSign}${stock.changePercent.toFixed(2)}%</span>`;
            ticker.appendChild(item);
        });
    }

    async loadStock(symbol) {
        this.currentSymbol = symbol;

        // Update Header UI
        const titleEl = document.getElementById('chartSymbol');
        const priceEl = document.getElementById('chartPrice');
        const changeEl = document.getElementById('chartChange');

        if (titleEl) titleEl.textContent = symbol;

        const stock = this.stocks.find(s => s.symbol === symbol);
        if (stock) {
            if (priceEl) {
                priceEl.textContent = stock.price.toFixed(2);
                priceEl.style.color = stock.change >= 0 ? 'var(--up-color)' : 'var(--down-color)';
            }
            if (changeEl) {
                changeEl.textContent = `${stock.change >= 0 ? '+' : ''}${stock.change.toFixed(2)} (${stock.changePercent.toFixed(2)}%)`;
                changeEl.className = `price-change ${stock.change >= 0 ? 'positive' : 'negative'}`;
            }
        }

        // Update Watchlist Active State
        document.querySelectorAll('.watchlist-item').forEach(item => {
            item.classList.remove('active');
            if (item.querySelector('.item-symbol').textContent === symbol) {
                item.classList.add('active');
            }
        });

        // Fetch History
        try {
            const response = await fetch(`/api/history/${symbol}`);
            const data = await response.json();
            this.candleSeries.setData(data);
            this.currentDataLength = data.length; // Store length for timeframe logic

            // Default to 1D view (or whatever was selected)
            const activeBtn = document.querySelector('.time-btn.active');
            if (activeBtn) {
                this.handleTimeframe(activeBtn.textContent);
            } else {
                this.handleTimeframe('1D');
            }
        } catch (error) {
            console.error('Error fetching history:', error);
        }

        // Fetch AI Prediction
        this.updateAIPrediction(symbol);
    }

    async updateAIPrediction(symbol) {
        const trendEl = document.getElementById('aiTrend');
        const confEl = document.getElementById('aiConfidence');
        const fillEl = document.getElementById('aiConfidenceFill');
        const targetEl = document.getElementById('aiTargetPrice');

        // Reset UI
        trendEl.textContent = 'ANALYZING...';
        trendEl.style.color = 'var(--text-secondary)';
        fillEl.style.width = '0%';

        try {
            const response = await fetch(`/api/predict/${symbol}`);
            const data = await response.json();

            // Update UI with prediction
            trendEl.textContent = data.direction;
            trendEl.style.color = data.direction === 'BULLISH' ? 'var(--up-color)' : (data.direction === 'BEARISH' ? 'var(--down-color)' : 'var(--text-primary)');

            const confPercent = Math.round(data.confidence * 100);
            confEl.textContent = `${confPercent}%`;
            fillEl.style.width = `${confPercent}%`;

            targetEl.textContent = data.predictedPrice.toFixed(2);

        } catch (error) {
            console.error('Error fetching prediction:', error);
            trendEl.textContent = 'UNAVAILABLE';
        }
    }

    startUpdates() {
        // Update market status every minute
        setInterval(() => this.fetchMarketStatus(), 60000);
    }
}

// Initialize App
const app = new TradingApp();
document.addEventListener('DOMContentLoaded', () => {
    app.initialize();
});