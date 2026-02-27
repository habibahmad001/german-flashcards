/**
 * SM-2 Spaced Repetition Algorithm
 * Based on the SuperMemo 2 algorithm
 */

class SpacedRepetition {
    constructor() {
        this.MIN_EASE = 1.3;
        this.DEFAULT_EASE = 2.5;
    }

    /**
     * Initialize a new card with default values
     */
    initializeCard() {
        return {
            easeFactor: this.DEFAULT_EASE,
            interval: 0,
            repetitions: 0,
            nextReview: Date.now(),
            lastReview: null,
            timesReviewed: 0
        };
    }

    /**
     * Calculate the next review parameters based on user's rating
     * @param {Object} card - The flashcard object with scheduling data
     * @param {number} rating - User's rating (1=Again, 3=Hard, 4=Good, 5=Easy)
     * @returns {Object} Updated card with new scheduling data
     */
    calculateNextReview(card, rating) {
        let { easeFactor, interval, repetitions, timesReviewed } = card;

        timesReviewed = (timesReviewed || 0) + 1;

        // Rating of 1 means "Again" - reset the card
        if (rating < 2) {
            return {
                easeFactor,
                interval: 0,
                repetitions: 0,
                nextReview: Date.now(), // Due immediately
                lastReview: Date.now(),
                timesReviewed
            };
        }

        // Update ease factor based on rating
        // EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
        const newEaseFactor = Math.max(
            this.MIN_EASE,
            easeFactor + (0.1 - (5 - rating) * (0.08 + (5 - rating) * 0.02))
        );

        // Calculate new interval based on repetitions
        let newInterval;
        if (repetitions === 0) {
            // First successful review
            newInterval = 1; // 1 day
        } else if (repetitions === 1) {
            // Second successful review
            newInterval = 6; // 6 days
        } else {
            // Subsequent reviews use ease factor
            newInterval = Math.round(interval * newEaseFactor);
        }

        // Convert interval to milliseconds and calculate next review time
        const intervalMs = newInterval * 24 * 60 * 60 * 1000;
        const nextReview = Date.now() + intervalMs;

        return {
            easeFactor: newEaseFactor,
            interval: newInterval,
            repetitions: repetitions + 1,
            nextReview,
            lastReview: Date.now(),
            timesReviewed
        };
    }

    /**
     * Check if a card is due for review
     * @param {Object} card - The flashcard object
     * @returns {boolean} True if card is due
     */
    isDue(card) {
        return card.nextReview <= Date.now();
    }

    /**
     * Get cards that are due for review
     * @param {Array} cards - Array of all cards
     * @returns {Array} Cards that are due
     */
    getDueCards(cards) {
        return cards.filter(card => this.isDue(card));
    }

    /**
     * Get cards that are new (never reviewed)
     * @param {Array} cards - Array of all cards
     * @returns {Array} New cards
     */
    getNewCards(cards) {
        return cards.filter(card => card.repetitions === 0 && card.timesReviewed === 0);
    }

    /**
     * Get percentage of cards learned (reviewed at least once successfully)
     * @param {Array} cards - Array of all cards
     * @returns {number} Percentage (0-100)
     */
    getLearnedPercentage(cards) {
        if (cards.length === 0) return 0;
        const learned = cards.filter(card => card.repetitions > 0).length;
        return Math.round((learned / cards.length) * 100);
    }

    /**
     * Calculate study streak (consecutive days with activity)
     * @param {Array} activityLog - Array of activity timestamps
     * @returns {number} Current streak in days
     */
    calculateStreak(activityLog) {
        if (!activityLog || activityLog.length === 0) return 0;

        // Sort logs newest to oldest
        const sortedLogs = [...activityLog].sort((a, b) => b - a);

        // Group activities by day (reset time to midnight)
        const days = new Set();
        sortedLogs.forEach(timestamp => {
            const date = new Date(timestamp);
            const dayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
            days.add(dayKey);
        });

        // Convert to array and sort
        const uniqueDays = Array.from(days).sort().reverse();

        // Calculate consecutive days
        let streak = 0;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let i = 0; i < uniqueDays.length; i++) {
            const checkDate = new Date(today);
            checkDate.setDate(checkDate.getDate() - i);

            const checkKey = `${checkDate.getFullYear()}-${checkDate.getMonth()}-${checkDate.getDate()}`;

            if (uniqueDays[i] === checkKey) {
                streak++;
            } else {
                break;
            }
        }

        return streak;
    }

    /**
     * Format interval in human-readable format
     * @param {number} days - Interval in days
     * @returns {string} Formatted string
     */
    formatInterval(days) {
        if (days === 0) return 'Now';
        if (days === 1) return '1 day';
        if (days < 7) return `${days} days`;
        if (days < 30) return `${Math.round(days / 7)} week${days > 14 ? 's' : ''}`;
        if (days < 365) return `${Math.round(days / 30)} month${days > 60 ? 's' : ''}`;
        return `${Math.round(days / 365)} year${days > 730 ? 's' : ''}`;
    }

    /**
     * Get next review time in human-readable format
     * @param {Object} card - The flashcard object
     * @returns {string} Formatted string
     */
    getNextReviewTime(card) {
        const msUntilReview = card.nextReview - Date.now();

        if (msUntilReview <= 0) {
            return 'Due now';
        }

        const minutes = Math.round(msUntilReview / (60 * 1000));
        const hours = Math.round(msUntilReview / (60 * 60 * 1000));
        const days = Math.round(msUntilReview / (24 * 60 * 60 * 1000));

        if (minutes < 60) {
            return `In ${minutes} minute${minutes !== 1 ? 's' : ''}`;
        } else if (hours < 24) {
            return `In ${hours} hour${hours !== 1 ? 's' : ''}`;
        } else {
            return `In ${days} day${days !== 1 ? 's' : ''}`;
        }
    }

    /**
     * Get activity data for the last N days
     * @param {Array} activityLog - Array of activity timestamps
     * @param {number} days - Number of days to look back
     * @returns {Array} Array of activity counts per day
     */
    getActivityData(activityLog, days = 7) {
        const data = [];
        const today = new Date();

        for (let i = days - 1; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);

            const nextDate = new Date(date);
            nextDate.setDate(nextDate.getDate() + 1);

            // Count activities for this day
            const count = activityLog.filter(timestamp => {
                return timestamp >= date.getTime() && timestamp < nextDate.getTime();
            }).length;

            data.push({
                date: date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
                count
            });
        }

        return data;
    }
}

// Export singleton instance
const spacedRepetition = new SpacedRepetition();
