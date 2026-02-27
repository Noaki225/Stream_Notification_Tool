document.addEventListener('DOMContentLoaded', () => {
    renderStreams();

    document.getElementById('settingsBtn').addEventListener('click', () => {
        if (chrome.runtime.openOptionsPage) {
            chrome.runtime.openOptionsPage();
        } else {
            window.open(chrome.runtime.getURL('options/options.html'));
        }
    });
});

async function renderStreams() {
    const list = document.getElementById('streamList');
    const footerUpdate = document.getElementById('lastUpdated');

    try {
        const data = await chrome.storage.local.get(['liveStreams', 'lastUpdated']);
        const streams = data.liveStreams || [];

        if (data.lastUpdated) {
            const date = new Date(data.lastUpdated);
            footerUpdate.textContent = `Updated: ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
        }

        if (streams.length === 0) {
            list.innerHTML = '<div class="empty-state">現在配信中のチャンネルはありません。</div>';
            return;
        }

        list.innerHTML = '';

        streams.forEach(stream => {
            const a = document.createElement('a');
            a.className = `stream-item ${stream.platform}`; // Add platform class
            a.href = stream.url;
            a.target = '_blank';
            a.title = stream.title;

            // Platform name for display if needed? Or just cleaner UI.
            // We use color strip to denote platform.

            const gameText = stream.game_name ? `<div class="game-name">${escapeHtml(stream.game_name)}</div>` : '';
            const iconUrl = stream.icon_url || '../icons/icon48.png'; // Fallback to extension icon

            a.innerHTML = `
        <div class="platform-indicator"></div>
        <img src="${iconUrl}" class="channel-icon" alt="icon">
        <div class="stream-info">
          <div class="streamer-name">
            ${escapeHtml(stream.user_name)}
            <span class="viewer-count">${formatViewers(stream.viewer_count)}</span>
          </div>
          <div class="stream-title">${escapeHtml(stream.title)}</div>
          ${gameText}
        </div>
      `;

            a.addEventListener('click', (e) => {
                e.preventDefault(); // Prevent default link behavior if needed inside popup? 
                // Actually standard link with target=_blank works in popups usually, 
                // but chrome.tabs.create is safer.
                chrome.tabs.create({ url: stream.url });
            });

            list.appendChild(a);
        });

    } catch (e) {
        console.error(e);
        list.innerHTML = '<div class="empty-state">読み込みエラーが発生しました。</div>';
    }
}

function formatViewers(count) {
    if (!count) return '';
    // Try to parse if string (e.g. from youtube scrape "1.2K")
    // If it's pure number from Twitch:
    if (typeof count === 'number') {
        return count.toLocaleString();
    }
    return count;
}

function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
