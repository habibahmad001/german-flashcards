/**
 * Flashcard UI Component
 * Handles card display, flip animation, and study sessions
 */

class Flashcard {
    constructor(containerId, onRating) {
        this.container = document.getElementById(containerId);
        this.card = document.getElementById('flashcard');
        this.onRating = onRating;
        this.isFlipped = false;
        this.currentCardData = null;
        this.sessionQueue = [];
        this.sessionStats = {
            reviewed: 0,
            again: 0,
            hard: 0,
            good: 0,
            easy: 0
        };

        this.init();
    }

    init() {
        // Card click to flip
        this.card.addEventListener('click', () => this.flip());

        // Audio button - front (word only)
        const audioBtn = document.getElementById('audioBtn');
        audioBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.playAudio(false);
        });

        // Audio button - back (word + example sentence)
        const audioBtnBack = document.getElementById('audioBtnBack');
        audioBtnBack.addEventListener('click', (e) => {
            e.stopPropagation();
            this.playAudio(true);
        });

        // Rating buttons
        const ratingButtons = document.getElementById('ratingButtons');
        const buttons = ratingButtons.querySelectorAll('.rate-btn');
        buttons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const rating = parseInt(btn.dataset.rating);
                this.rateCard(rating);
            });
        });
    }

    /**
     * Display a card
     */
    display(cardData) {
        this.currentCardData = cardData;
        this.isFlipped = false;
        this.card.classList.remove('flipped');

        // Update card content
        document.getElementById('cardLevel').textContent = cardData.level;
        document.getElementById('cardWord').textContent = cardData.german;
        document.getElementById('cardTranslation').textContent = cardData.english;

        // Example sentence
        const exampleDe = document.getElementById('cardExample').querySelector('.example-de');
        const exampleEn = document.getElementById('cardExample').querySelector('.example-en');

        if (cardData.example_de && cardData.example_en) {
            exampleDe.textContent = cardData.example_de;
            exampleEn.textContent = cardData.example_en;
            document.getElementById('cardExample').style.display = 'flex';
        } else {
            document.getElementById('cardExample').style.display = 'none';
        }

        // Show rating buttons after flip
        document.getElementById('ratingButtons').style.display = 'none';
    }

    /**
     * Flip the card
     */
    flip() {
        if (this.isFlipped) return;

        this.isFlipped = true;
        this.card.classList.add('flipped');

        // Show rating buttons with animation
        setTimeout(() => {
            document.getElementById('ratingButtons').style.display = 'flex';
        }, 300);
    }

    /**
     * Play German pronunciation using Web Speech API
     * @param {boolean} includeExample - If true, also speaks the example sentence
     */
    playAudio(includeExample = false) {
        if (!this.currentCardData) return;

        // Cancel any ongoing speech
        window.speechSynthesis.cancel();

        // Find a German voice
        const voices = window.speechSynthesis.getVoices();
        const germanVoice = voices.find(voice => voice.lang.startsWith('de'));

        // Build the text to speak
        let textToSpeak = this.currentCardData.german;

        if (includeExample && this.currentCardData.example_de) {
            textToSpeak += '. ' + this.currentCardData.example_de;
        }

        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        utterance.lang = 'de-DE';
        utterance.rate = 0.85;
        utterance.pitch = 1;

        if (germanVoice) {
            utterance.voice = germanVoice;
        }

        window.speechSynthesis.speak(utterance);
    }

    /**
     * Rate the current card
     */
    rateCard(rating) {
        if (!this.currentCardData) return;

        // Track statistics
        this.sessionStats.reviewed++;
        if (rating === 1) this.sessionStats.again++;
        else if (rating === 3) this.sessionStats.hard++;
        else if (rating === 4) this.sessionStats.good++;
        else if (rating === 5) this.sessionStats.easy++;

        // Call rating callback
        this.onRating(this.currentCardData.id, rating);

        // Show next card
        this.showNextCard();
    }

    /**
     * Start a study session
     */
    startSession(cards) {
        this.sessionQueue = [...cards];
        this.sessionStats = {
            reviewed: 0,
            again: 0,
            hard: 0,
            good: 0,
            easy: 0
        };

        this.hideMessages();
        this.showNextCard();
    }

    /**
     * Show the next card in the session
     */
    showNextCard() {
        if (this.sessionQueue.length === 0) {
            this.showSessionComplete();
            return;
        }

        const nextCard = this.sessionQueue[0];
        this.display(nextCard);
    }

    /**
     * Show session complete message
     */
    showSessionComplete() {
        document.querySelector('.flashcard-container').style.display = 'none';
        document.getElementById('ratingButtons').style.display = 'none';

        const sessionComplete = document.getElementById('sessionComplete');
        document.getElementById('sessionStats').textContent = this.getSessionStatsText();
        sessionComplete.style.display = 'block';
    }

    /**
     * Get session statistics text
     */
    getSessionStatsText() {
        const stats = this.sessionStats;
        return `You reviewed ${stats.reviewed} card${stats.reviewed !== 1 ? 's' : ''}: ` +
               `${stats.again} Again, ${stats.hard} Hard, ${stats.good} Good, ${stats.easy} Easy`;
    }

    /**
     * Hide all messages
     */
    hideMessages() {
        document.getElementById('sessionComplete').style.display = 'none';
        document.getElementById('noCardsDue').style.display = 'none';
        document.querySelector('.flashcard-container').style.display = 'block';
    }

    /**
     * Show "no cards due" message
     */
    showNoCardsDue(hasNewCards) {
        document.querySelector('.flashcard-container').style.display = 'none';
        document.getElementById('ratingButtons').style.display = 'none';
        document.getElementById('sessionComplete').style.display = 'none';

        const noCardsDue = document.getElementById('noCardsDue');
        const studyNewBtn = document.getElementById('studyNewBtn');

        if (hasNewCards) {
            studyNewBtn.style.display = 'inline-block';
        } else {
            studyNewBtn.style.display = 'none';
        }

        noCardsDue.style.display = 'block';
    }

    /**
     * Reset the card display
     */
    reset() {
        this.currentCardData = null;
        this.isFlipped = false;
        this.card.classList.remove('flipped');
        this.hideMessages();
        document.querySelector('.flashcard-container').style.display = 'block';
    }

    /**
     * Update rating button intervals based on card
     */
    updateRatingIntervals(card) {
        const buttons = document.querySelectorAll('.rate-btn small');

        // Calculate next review for each rating
        const ratings = [1, 3, 4, 5];
        ratings.forEach((rating, index) => {
            const simulatedReview = spacedRepetition.calculateNextReview(card, rating);
            const interval = spacedRepetition.formatInterval(simulatedReview.interval);

            if (rating === 1) {
                buttons[0].textContent = '<1 min';
            } else {
                buttons[index].textContent = interval;
            }
        });
    }

    /**
     * Enable swipe gestures for mobile
     */
    enableSwipeGestures() {
        let startX = 0;
        let startY = 0;
        let startTime = 0;

        this.card.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            startTime = Date.now();
        }, { passive: true });

        this.card.addEventListener('touchend', (e) => {
            if (!this.isFlipped) {
                // Swipe up or tap to flip
                this.flip();
                return;
            }

            const endX = e.changedTouches[0].clientX;
            const endY = e.changedTouches[0].clientY;
            const endTime = Date.now();

            const diffX = endX - startX;
            const diffY = endY - startY;
            const timeDiff = endTime - startTime;

            // Quick swipe detection
            if (timeDiff < 300) {
                if (Math.abs(diffX) > 50) {
                    // Horizontal swipe
                    if (diffX > 0) {
                        // Swipe right - Hard
                        this.rateCard(3);
                    } else {
                        // Swipe left - Again
                        this.rateCard(1);
                    }
                } else if (diffY < -50) {
                    // Swipe up - Good
                    this.rateCard(4);
                }
            }
        }, { passive: true });
    }
}
