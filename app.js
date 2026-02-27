/**
 * German Flashcards App - Main Application
 * Handles data persistence, UI updates, and app coordination
 */

class GermanFlashcardApp {
    constructor() {
        this.cards = [];
        this.activityLog = [];
        this.flashcard = null;
        this.currentFilter = 'all';
        this.currentSearch = '';

        this.init();
    }

    init() {
        this.loadData();
        this.initFlashcard();
        this.initEventListeners();
        this.initTabs();
        this.updateUI();

        // Load voices for TTS
        if ('speechSynthesis' in window) {
            window.speechSynthesis.getVoices();
        }
    }

    /**
     * Load data from localStorage or initialize with vocabulary
     */
    loadData() {
        // Try to load saved cards
        const savedCards = localStorage.getItem('germanFlashcards_cards');
        if (savedCards) {
            this.cards = JSON.parse(savedCards);
        } else {
            // Initialize with full vocabulary (4500+ words if extended file is loaded)
            const vocabularySource = typeof FULL_VOCABULARY !== 'undefined' ? FULL_VOCABULARY : STARTER_VOCABULARY;
            this.cards = vocabularySource.map(card => ({
                ...card,
                ...spacedRepetition.initializeCard()
            }));
            this.saveCards();
        }

        // Load activity log
        const savedActivity = localStorage.getItem('germanFlashcards_activity');
        if (savedActivity) {
            this.activityLog = JSON.parse(savedActivity);
        }
    }

    /**
     * Save cards to localStorage
     */
    saveCards() {
        localStorage.setItem('germanFlashcards_cards', JSON.stringify(this.cards));
    }

    /**
     * Save activity to localStorage
     */
    saveActivity() {
        localStorage.setItem('germanFlashcards_activity', JSON.stringify(this.activityLog));
    }

    /**
     * Initialize flashcard component
     */
    initFlashcard() {
        this.flashcard = new Flashcard('study-session', (cardId, rating) => {
            this.handleCardRating(cardId, rating);
        });
        this.flashcard.enableSwipeGestures();
        this.startStudySession();
    }

    /**
     * Initialize event listeners
     */
    initEventListeners() {
        // Add word button
        document.getElementById('addWordBtn').addEventListener('click', () => {
            document.getElementById('addWordModal').style.display = 'flex';
        });

        // Close modal button
        document.getElementById('closeModalBtn').addEventListener('click', () => {
            document.getElementById('addWordModal').style.display = 'none';
        });

        // Add word form
        document.getElementById('addWordForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addNewWord();
        });

        // Search vocabulary
        document.getElementById('searchVocabulary').addEventListener('input', (e) => {
            this.currentSearch = e.target.value.toLowerCase();
            this.renderVocabularyList();
        });

        // Filter level buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentFilter = btn.dataset.level;
                this.renderVocabularyList();
            });
        });

        // New session button
        document.getElementById('newSessionBtn').addEventListener('click', () => {
            this.startStudySession();
        });

        // Study new words button
        document.getElementById('studyNewBtn').addEventListener('click', () => {
            this.startStudySession(true);
        });

        // Close modal on outside click
        document.getElementById('addWordModal').addEventListener('click', (e) => {
            if (e.target === document.getElementById('addWordModal')) {
                document.getElementById('addWordModal').style.display = 'none';
            }
        });
    }

    /**
     * Initialize tab navigation
     */
    initTabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                // Remove active class from all tabs
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

                // Add active class to clicked tab
                btn.classList.add('active');
                const tabId = btn.dataset.tab + '-tab';
                document.getElementById(tabId).classList.add('active');

                // Update UI when switching tabs
                if (btn.dataset.tab === 'vocabulary') {
                    this.renderVocabularyList();
                } else if (btn.dataset.tab === 'stats') {
                    this.renderStats();
                } else if (btn.dataset.tab === 'study') {
                    this.startStudySession();
                }
            });
        });
    }

    /**
     * Start a study session
     */
    startStudySession(onlyNew = false) {
        let dueCards;

        if (onlyNew) {
            // Get cards that haven't been studied
            dueCards = spacedRepetition.getNewCards(this.cards);
        } else {
            // Get cards due for review
            dueCards = spacedRepetition.getDueCards(this.cards);

            // If no cards due, check if there are new cards
            if (dueCards.length === 0) {
                const newCards = spacedRepetition.getNewCards(this.cards);
                if (newCards.length > 0) {
                    dueCards = newCards.slice(0, 10); // Limit to 10 new cards per session
                }
            }
        }

        if (dueCards.length === 0) {
            const hasNewCards = spacedRepetition.getNewCards(this.cards).length > 0;
            this.flashcard.showNoCardsDue(hasNewCards);
        } else {
            this.flashcard.startSession(dueCards);
        }

        this.updateStatsSummary();
    }

    /**
     * Handle card rating from study session
     */
    handleCardRating(cardId, rating) {
        const cardIndex = this.cards.findIndex(c => c.id === cardId);
        if (cardIndex === -1) return;

        // Calculate next review
        const updatedCard = spacedRepetition.calculateNextReview(this.cards[cardIndex], rating);
        this.cards[cardIndex] = { ...this.cards[cardIndex], ...updatedCard };

        // Log activity
        this.activityLog.push(Date.now());

        // Save data
        this.saveCards();
        this.saveActivity();

        // Remove from session queue
        if (rating < 2) {
            // Card rated "Again" goes back to the end of the queue
            const cardData = this.cards[cardIndex];
            this.flashcard.sessionQueue.push(cardData);
        } else {
            // Remove from queue
            this.flashcard.sessionQueue.shift();
        }

        this.updateStatsSummary();
    }

    /**
     * Add a new word
     */
    addNewWord() {
        const german = document.getElementById('newGerman').value.trim();
        const english = document.getElementById('newTranslation').value.trim();
        const level = document.getElementById('newLevel').value;
        const example_de = document.getElementById('newExample').value.trim();
        const example_en = document.getElementById('newExampleEn').value.trim();

        if (!german || !english) return;

        const newCard = {
            id: Date.now(),
            german,
            english,
            level,
            example_de: example_de || null,
            example_en: example_en || null,
            ...spacedRepetition.initializeCard()
        };

        this.cards.push(newCard);
        this.saveCards();

        // Reset form and close modal
        document.getElementById('addWordForm').reset();
        document.getElementById('addWordModal').style.display = 'none';

        // Show notification
        this.showNotification('Word added successfully!');
        this.renderVocabularyList();
        this.updateStatsSummary();
    }

    /**
     * Delete a card
     */
    deleteCard(cardId) {
        if (!confirm('Are you sure you want to delete this card?')) return;

        this.cards = this.cards.filter(c => c.id !== cardId);
        this.saveCards();
        this.renderVocabularyList();
        this.updateStatsSummary();
        this.showNotification('Card deleted');
    }

    /**
     * Render vocabulary list
     */
    renderVocabularyList() {
        const container = document.getElementById('vocabularyList');
        let filteredCards = this.cards;

        // Apply filter
        if (this.currentFilter !== 'all') {
            filteredCards = filteredCards.filter(c => c.level === this.currentFilter);
        }

        // Apply search
        if (this.currentSearch) {
            filteredCards = filteredCards.filter(c =>
                c.german.toLowerCase().includes(this.currentSearch) ||
                c.english.toLowerCase().includes(this.currentSearch)
            );
        }

        // Sort by level and then by German word
        filteredCards.sort((a, b) => {
            if (a.level !== b.level) {
                return a.level.localeCompare(b.level);
            }
            return a.german.localeCompare(b.german);
        });

        if (filteredCards.length === 0) {
            container.innerHTML = '<div class="no-vocabulary">No vocabulary found</div>';
            return;
        }

        container.innerHTML = filteredCards.map(card => `
            <div class="vocabulary-item" data-level="${card.level}">
                <div class="vocab-main">
                    <span class="vocab-level">${card.level}</span>
                    <span class="vocab-german">${this.escapeHtml(card.german)}</span>
                    <span class="vocab-english">${this.escapeHtml(card.english)}</span>
                </div>
                <div class="vocab-meta">
                    <span class="vocab-next-review">${spacedRepetition.getNextReviewTime(card)}</span>
                    <button class="delete-btn" data-id="${card.id}" aria-label="Delete card">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');

        // Add delete button listeners
        container.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.deleteCard(parseInt(btn.dataset.id));
            });
        });
    }

    /**
     * Render statistics
     */
    renderStats() {
        const totalCards = this.cards.length;
        const dueCards = spacedRepetition.getDueCards(this.cards).length;
        const learnedCards = this.cards.filter(c => c.repetitions > 0).length;
        const streak = spacedRepetition.calculateStreak(this.activityLog);
        const progressPercent = spacedRepetition.getLearnedPercentage(this.cards);

        // Update stat cards
        document.getElementById('totalCards').textContent = totalCards;
        document.getElementById('cardsDueStat').textContent = dueCards;
        document.getElementById('cardsLearned').textContent = learnedCards;
        document.getElementById('streakStat').textContent = streak;

        // Update progress bar
        document.getElementById('progressFill').style.width = `${progressPercent}%`;
        document.getElementById('progressText').textContent = `${progressPercent}% mastered`;

        // Level stats
        const levels = ['A1', 'A2', 'B1', 'B2'];
        const levelStatsContainer = document.getElementById('levelStats');
        levelStatsContainer.innerHTML = levels.map(level => {
            const count = this.cards.filter(c => c.level === level).length;
            return `
                <div class="level-stat-item">
                    <span class="level-label">${level}</span>
                    <span class="level-count">${count}</span>
                </div>
            `;
        }).join('');

        // Activity chart (last 7 days)
        const activityData = spacedRepetition.getActivityData(this.activityLog, 7);
        const maxActivity = Math.max(...activityData.map(d => d.count), 1);
        const activityBarsContainer = document.getElementById('activityBars');
        activityBarsContainer.innerHTML = activityData.map(day => {
            const heightPercent = (day.count / maxActivity) * 100;
            return `
                <div class="activity-bar-wrapper">
                    <div class="activity-bar" style="height: ${heightPercent}%">
                        <span class="activity-count">${day.count || ''}</span>
                    </div>
                    <span class="activity-label">${day.date.split(' ')[0]}</span>
                </div>
            `;
        }).join('');
    }

    /**
     * Update stats summary in header
     */
    updateStatsSummary() {
        const dueCards = spacedRepetition.getDueCards(this.cards).length;
        const streak = spacedRepetition.calculateStreak(this.activityLog);

        document.getElementById('cardsDue').textContent = `${dueCards} due`;
        document.getElementById('streak').textContent = `${streak} day streak`;
    }

    /**
     * Update all UI elements
     */
    updateUI() {
        this.updateStatsSummary();
        this.renderVocabularyList();
        this.renderStats();
    }

    /**
     * Show notification
     */
    showNotification(message) {
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.classList.add('show');
        }, 10);

        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    /**
     * Escape HTML to prevent XSS
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new GermanFlashcardApp();

    // Register service worker for PWA functionality
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then((registration) => {
                console.log('Service Worker registered successfully:', registration.scope);
            })
            .catch((error) => {
                console.log('Service Worker registration failed:', error);
            });
    }
});
