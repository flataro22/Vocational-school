(() => {
    const themeButton = document.querySelector('[data-theme-toggle]');
    const themeIcons = document.querySelectorAll('[data-theme-icon]');
    const themeLabel = document.querySelector('[data-theme-label]');
    const helpButton = document.querySelector('[data-help-toggle]');
    const helpPanel = document.getElementById('portal-help-panel');
    const helpClose = document.querySelector('[data-help-close]');
    const notificationLink = document.querySelector('[data-notification-link]');

    const updateThemeButton = () => {
        const isDark = document.documentElement.dataset.theme === 'dark';
        const targetTheme = isDark ? 'light' : 'dark';
        if (themeButton) {
            themeButton.setAttribute('aria-label', `Switch to ${targetTheme} theme`);
            themeButton.title = `Switch to ${targetTheme} theme`;
        }
        if (themeLabel) {
            themeLabel.textContent = `${targetTheme[0].toUpperCase()}${targetTheme.slice(1)} theme`;
        }
        themeIcons.forEach((icon) => {
            icon.hidden = icon.dataset.themeIcon !== targetTheme;
        });
    };

    if (themeButton) {
        updateThemeButton();
        themeButton.addEventListener('click', () => {
            const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
            document.documentElement.dataset.theme = nextTheme;
            updateThemeButton();
            try {
                localStorage.setItem('vocational-portal-theme', nextTheme);
            } catch (error) {
                console.warn('Theme preference could not be saved.', error);
            }
        });
    }

    if (!helpButton || !helpPanel) {
        return;
    }

    const closeHelp = (returnFocus = false) => {
        helpPanel.hidden = true;
        helpButton.setAttribute('aria-expanded', 'false');
        helpButton.setAttribute('aria-label', 'Open help panel');
        if (returnFocus) {
            helpButton.focus();
        }
    };

    helpButton.addEventListener('click', () => {
        const isOpening = helpPanel.hidden;
        helpPanel.hidden = !isOpening;
        helpButton.setAttribute('aria-expanded', String(isOpening));
        helpButton.setAttribute('aria-label', isOpening ? 'Close help panel' : 'Open help panel');
        if (isOpening) {
            const firstLink = helpPanel.querySelector('a');
            if (firstLink) {
                firstLink.focus();
            }
        }
    });

    if (helpClose) {
        helpClose.addEventListener('click', () => closeHelp(true));
    }

    if (notificationLink) {
        const updateNotificationCount = async () => {
            try {
                const response = await fetch(notificationLink.dataset.countUrl, {
                    cache: 'no-store',
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' }
                });
                if (!response.ok) {
                    throw new Error(`Notification request failed with status ${response.status}.`);
                }
                const result = await response.json();
                const count = Number(result.unread_count);
                if (!Number.isInteger(count) || count < 0) {
                    throw new Error('Notification response contained an invalid unread count.');
                }

                notificationLink.classList.toggle('has-unread', count > 0);
                notificationLink.setAttribute(
                    'aria-label',
                    count > 0 ? `Notifications, ${count} unread` : 'Notifications'
                );
                let badge = notificationLink.querySelector('[data-notification-count]');
                if (count > 0) {
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'notification-count';
                        badge.dataset.notificationCount = '';
                        notificationLink.append(badge);
                    }
                    badge.textContent = count > 99 ? '99+' : String(count);
                } else if (badge) {
                    badge.remove();
                }
            } catch (error) {
                console.warn('Unread notifications could not be refreshed.', error);
            }
        };

        window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                updateNotificationCount();
            }
        }, 60000);
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !helpPanel.hidden) {
            closeHelp(true);
        }
    });
})();
